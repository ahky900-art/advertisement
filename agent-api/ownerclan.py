"""Ownerclan sourcing and explicitly approved Smart Store batch publishing."""
import os, json, math, sqlite3, secrets, html, time
from urllib.parse import urlparse
from pathlib import Path
import requests
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

FIELDS = '''key name model production origin price pricePolicy fixedPrice shippingFee shippingType status
 adultOnly returnable openmarketSellable boxQuantity taxFree guaranteedShippingPeriod
 images(size: large) category { key name fullName } options { price quantity optionAttributes { name value } }'''

def checked(r):
    if not r.ok: raise HTTPException(502, f'Upstream HTTP {r.status_code}')
    return r.json()

def token():
    t=os.getenv('OWNERCLAN_TOKEN')
    if t: return t
    if not os.getenv('OWNERCLAN_ID') or not os.getenv('OWNERCLAN_PASSWORD'):
        raise HTTPException(503,'OWNERCLAN_ID / OWNERCLAN_PASSWORD 미설정')
    r=requests.post('https://auth.ownerclan.com/auth',json={'service':'ownerclan','userType':'seller','username':os.environ['OWNERCLAN_ID'],'password':os.environ['OWNERCLAN_PASSWORD']},timeout=20)
    if not r.ok: raise HTTPException(502,f'오너클랜 인증 HTTP {r.status_code}')
    try: d=r.json()
    except ValueError: d=r.text.strip()
    t=d if isinstance(d,str) else d.get('token') or d.get('accessToken') or d.get('access_token')
    if not isinstance(t,str) or not t: raise HTTPException(502,'JWT 응답 형식 확인 필요')
    return t

def gql(q,t):
    d=checked(requests.post('https://api.ownerclan.com/v1/graphql',json={'query':q},headers={'Authorization':'Bearer '+t},timeout=30))
    if d.get('errors'): raise HTTPException(502,'오너클랜 GraphQL 오류: '+str(d['errors'][0].get('message',''))[:250])
    return d['data']

def eligible(x,lo,hi,margin,fee):
    try:
        opts=x['options']; p=float(x['price']); shipping=float(x['shippingFee']); fixed=float(x.get('fixedPrice') or 0)
        if not (x['status']=='available' and x['openmarketSellable'] is True and x['adultOnly'] is False and x['returnable'] is True and len(opts)==1 and not opts[0].get('optionAttributes') and int(opts[0]['quantity'])>0 and float(opts[0]['price'])==p and lo<=p<=hi and shipping>=0 and x.get('images')): return None
        cost=math.ceil(p+shipping); sale=math.ceil(max(cost/(1-(margin+fee)/100),fixed)/10)*10
        return dict(x,cost=cost,sale=sale,stock=min(int(opts[0]['quantity']),10))
    except (KeyError,TypeError,ValueError,OverflowError): return None

class Search(BaseModel):
    keyword:str=Field(min_length=1,max_length=100)
    minimum:int=Field(ge=0)
    maximum:int=Field(gt=0,le=10000000)
    limit:int=Field(default=10,ge=1,le=100)
    margin:float=Field(default=20,ge=1,le=70)
    fee:float=Field(default=6,ge=0,le=20)

class Publish(BaseModel):
    key:str=Field(min_length=1,max_length=100)
    settings:Search
    approved:bool=False
    expected_cost:int=Field(ge=0)
    expected_sale:int=Field(gt=0)
    # Operator supplies verified category, shipping/returns, disclosure and certification per SKU.
    metadata:dict


def db():
    path=os.getenv('OWNERCLAN_DB_PATH','')
    if not path or not Path(path).is_absolute() or not Path(path).parent.is_dir(): raise HTTPException(503,'영속 DB 절대경로 설정 필요')
    c=sqlite3.connect(path,timeout=15)
    c.execute('CREATE TABLE IF NOT EXISTS registrations (key TEXT PRIMARY KEY, state TEXT NOT NULL, result TEXT)')
    c.commit(); return c

def make_router(commerce_token,commerce):
    def auth(authorization:str=Header(default='')):
        expected=os.getenv('OWNERCLAN_OPERATOR_TOKEN','')
        if not expected or not secrets.compare_digest(authorization,'Bearer '+expected): raise HTTPException(401,'관리자 인증 필요')
    r=APIRouter(prefix='/ownerclan',dependencies=[Depends(auth)])
    def naver(method,path,**kwargs):
        return checked(requests.request(method,commerce+path,headers={'Authorization':'Bearer '+commerce_token()},timeout=45,**kwargs))
    @r.post('/search')
    def search(s:Search):
        if s.minimum>s.maximum: raise HTTPException(400,'가격 범위 오류')
        t=token(); cursor=None; found={}; scanned=0; more=False
        for _ in range(5):
            args=f'first: 100, minPrice: {s.minimum}, maxPrice: {s.maximum}, search: {json.dumps(s.keyword,ensure_ascii=False)}'
            if cursor: args+=', after: '+json.dumps(cursor)
            d=gql('query { allItems('+args+') { pageInfo { hasNextPage endCursor } edges { node { '+FIELDS+' } } } }',t)['allItems']
            for e in d['edges']:
                scanned+=1; x=eligible(e['node'],s.minimum,s.maximum,s.margin,s.fee)
                if x: found[x['key']]=x
            more=d['pageInfo']['hasNextPage']; cursor=d['pageInfo']['endCursor']
            if not more or not cursor: break
        with db() as c: used={x[0] for x in c.execute('SELECT key FROM registrations')}
        rows=sorted((x for k,x in found.items() if k not in used),key=lambda x:(x['cost'],x['key']))[:s.limit]
        return {'items':rows,'scanned':scanned,'more':more,'reserved':len(used),'remaining':max(0,100-len(used))}
    @r.post('/publish')
    def publish(p:Publish):
        if not p.approved or os.getenv('OWNERCLAN_ENABLE_WRITES')!='1': raise HTTPException(403,'등록 활성화 및 승인 필요')
        t=token(); x=eligible(gql('query { item(key: '+json.dumps(p.key)+') { '+FIELDS+' content } }',t)['item'],p.settings.minimum,p.settings.maximum,p.settings.margin,p.settings.fee)
        if not x or x['cost']!=p.expected_cost or x['sale']!=p.expected_sale: raise HTTPException(409,'상품 상태/가격 변경: 다시 검색 및 승인')
        m=p.metadata
        if not all(k in m for k in ('leafCategoryId','deliveryInfo','detailAttribute','smartstoreChannelProduct')) or not x.get('content'): raise HTTPException(400,'검증된 필수 상품 정보 및 원본 상세 설명 필요')
        a=m['detailAttribute']
        if not isinstance(a,dict) or not all(k in a for k in ('productInfoProvidedNotice','originAreaInfo','afterServiceInfo')): raise HTTPException(400,'고시/원산지/AS 정보 필요')
        url=x['images'][0]; u=urlparse(url); hosts=os.getenv('OWNERCLAN_IMAGE_HOSTS','').split(',')
        if u.scheme!='https' or u.hostname not in hosts or u.username or u.password or u.port not in (None,443): raise HTTPException(400,'승인된 이미지 호스트 설정 필요')
        # Reserve before any external write. Failed/uncertain attempts also consume a slot until reviewed.
        c=db()
        try:
            c.execute('BEGIN IMMEDIATE')
            if c.execute('SELECT COUNT(*) FROM registrations').fetchone()[0]>=100: raise HTTPException(409,'100개 제한 도달')
            if c.execute('SELECT 1 FROM registrations WHERE key=?',(p.key,)).fetchone(): raise HTTPException(409,'이미 등록/시도한 상품')
            c.execute('INSERT INTO registrations VALUES (?, ?, NULL)',(p.key,'pending')); c.commit()
            with requests.get(url,stream=True,timeout=25,allow_redirects=False) as im:
                kind=im.headers.get('Content-Type','').split(';')[0]
                if im.status_code!=200 or kind not in ('image/jpeg','image/png'): raise HTTPException(400,'JPG/PNG 원본 사진 필요')
                data=bytearray()
                for chunk in im.iter_content(65536):
                    data.extend(chunk)
                    if len(data)>10*1024*1024: raise HTTPException(400,'이미지 10MB 초과')
            uploaded=naver('POST','/v1/product-images/upload',files={'imageFiles':('product.'+('jpg' if kind=='image/jpeg' else 'png'),bytes(data),kind)})
            image=uploaded['images'][0]['url']
            # No generated product claims; operator verifies supplier's original detail HTML and image usage rights.
            a=dict(a); a['sellerCodeInfo']={'sellerManagementCode':'OC_'+p.key}
            payload={'originProduct':{'statusType':'SALE','saleType':'NEW','leafCategoryId':m['leafCategoryId'],'name':x['name'],'detailContent':x['content'],'images':{'representativeImage':{'url':image}},'salePrice':x['sale'],'stockQuantity':x['stock'],'deliveryInfo':m['deliveryInfo'],'detailAttribute':a},'smartstoreChannelProduct':dict(m['smartstoreChannelProduct'],channelProductDisplayStatusType='ON')}
            result=naver('POST','/v2/products',json=payload)
            c.execute('UPDATE registrations SET state=?,result=? WHERE key=?',('registered',json.dumps(result,ensure_ascii=False),p.key)); c.commit(); return result
        finally: c.close()
    return r
