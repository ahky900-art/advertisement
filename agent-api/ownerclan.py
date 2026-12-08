"""Ownerclan sourcing and explicitly approved Smart Store batch publishing."""
import threading
import os, json, math, sqlite3, secrets, html, time, io, base64, re
from contextlib import contextmanager
from PIL import Image, ImageOps, ImageDraw, ImageFont
import bleach
from urllib.parse import urlparse
from pathlib import Path
import requests
from fastapi import APIRouter, Depends, HTTPException
from ownerclan_auth import require_admin, auth_router
from pydantic import BaseModel, Field

FIELDS = '''key name model production origin price pricePolicy fixedPrice shippingFee shippingType status
 adultOnly returnable openmarketSellable boxQuantity taxFree guaranteedShippingPeriod
 images(size: large) category { key name fullName } options { price quantity optionAttributes { name value } }'''

def checked(r):
    if not r.ok: raise HTTPException(502, f'Upstream HTTP {r.status_code}')
    try: return r.json()
    except ValueError: raise HTTPException(502, '상위 API가 JSON을 반환하지 않았습니다')

def token():
    t=os.getenv('OWNERCLAN_TOKEN')
    if t: return t
    if not os.getenv('OWNERCLAN_ID') or not os.getenv('OWNERCLAN_PASSWORD'):
        raise HTTPException(503,'OWNERCLAN_ID / OWNERCLAN_PASSWORD 미설정')
    try: r=requests.post('https://auth.ownerclan.com/auth',json={'service':'ownerclan','userType':'seller','username':os.environ['OWNERCLAN_ID'],'password':os.environ['OWNERCLAN_PASSWORD']},timeout=(5,20))
    except requests.Timeout: raise HTTPException(504,'오너클랜 인증 시간 초과')
    except requests.RequestException: raise HTTPException(502,'오너클랜 인증 연결 실패')
    if not r.ok: raise HTTPException(502,f'오너클랜 인증 HTTP {r.status_code}')
    try: d=r.json()
    except ValueError: d=r.text.strip()
    t=d if isinstance(d,str) else (d.get('token') or d.get('accessToken') or d.get('access_token')) if isinstance(d,dict) else None
    if not isinstance(t,str) or not t: raise HTTPException(502,'JWT 응답 형식 확인 필요')
    return t

_gql_lock=threading.Lock()
_next_call=0.0

def gql(q,t):
    global _next_call
    with _gql_lock:
        wait=_next_call-time.monotonic()
        if wait>0:
            raise HTTPException(429,f"오너클랜 호출 제한: {math.ceil(wait)}초 후 다시 시도하세요.")
        try:
            return _gql(q,t)
        except HTTPException as e:
            if e.status_code==429: _next_call=time.monotonic()+60
            raise

def _gql(q,t):
    try:
        resp=requests.post('https://api.ownerclan.com/v1/graphql',json={'query':q},headers={'Authorization':'Bearer '+t},timeout=(10,30))
        if resp.status_code==429: raise HTTPException(429,'오너클랜 호출 제한: 60초 후 다시 시도하세요.')
        d=checked(resp)
    except requests.exceptions.Timeout:
        raise HTTPException(504,'오너클랜 응답 시간 초과 (30초). 검색 범위를 좁혀 다시 시도하세요.')
    except requests.exceptions.RequestException:
        raise HTTPException(502,'오너클랜 API 연결 오류')
    except ValueError:
        raise HTTPException(502,'오너클랜 응답 형식 오류')
    if d.get('errors') and 'too many requests' in str(d['errors']).lower(): raise HTTPException(429,'오너클랜 호출 제한: 60초 후 다시 시도하세요.')
    if d.get('errors'): raise HTTPException(502,'오너클랜 GraphQL 오류: '+str(d['errors'][0].get('message',''))[:250])
    if not isinstance(d.get('data'),dict): raise HTTPException(502,'오너클랜 상품 데이터 없음')
    return d['data']

def normalize_images(x):
    x=dict(x)
    images=x.get('images') or []
    if isinstance(images,str): images=[images]
    result=[]
    for url in images:
        if not isinstance(url,str): continue
        if url.startswith('//'): url='https:'+url
        u=urlparse(url)
        if u.scheme=='http' and u.hostname=='cdn.ownerclan.com' and not u.username and not u.password and u.port in (None,80):
            url='https://cdn.ownerclan.com'+u.path+('?' + u.query if u.query else '')
        if urlparse(url).scheme=='https': result.append(url)
    x['images']=result
    return x

def eligible(x,lo,hi,margin,fee):
    try:
        x=normalize_images(x); opts=x['options']; p=float(x['price']); shipping=float(x['shippingFee']); fixed=float(x.get('fixedPrice') or 0)
        if not (str(x['status']).strip().lower()=='available' and x['openmarketSellable'] is True and x['adultOnly'] is False and x['returnable'] is True and len(opts)==1 and not opts[0].get('optionAttributes') and int(opts[0]['quantity'])>=1 and float(opts[0]['price'])==p and lo<=p<=hi and p>0 and shipping>=0 and margin+fee<100 and x.get('images')): return None
        cost=math.ceil(p+shipping); sale=math.ceil(max(cost/(1-(margin+fee)/100),fixed)/10)*10
        if fixed>0 and sale!=fixed: return None
        return dict(x,cost=cost,sale=sale,stock=min(int(opts[0]['quantity']),10))
    except (KeyError,TypeError,ValueError,OverflowError): return None

def recommendation(x,s):
    """Price and relevance shortlist; unknown inventory never authorizes publishing."""
    try:
        if str(x.get('status','')).lower()!='available': return None
        p=float(x['price']); shipping=float(x['shippingFee'])
        if not (s.minimum<=p<=s.maximum and p>0 and shipping>=0): return None
        if x.get('openmarketSellable') is False or x.get('adultOnly') is True: return None
        opts=x.get('options') or []
        quantities=[]
        for o in opts:
            try: quantities.append(int(o['quantity']))
            except (KeyError,TypeError,ValueError): pass
        if opts and len(quantities)==len(opts) and max(quantities)<=0: return None
        cost=math.ceil(p+shipping)
        sale=math.ceil(max(cost/(1-(s.margin+s.fee)/100),float(x.get('fixedPrice') or 0))/10)*10
        return dict(x,cost=cost,sale=sale,stock=None)
    except (KeyError,TypeError,ValueError,OverflowError): return None

class Search(BaseModel):
    keyword:str=Field(min_length=1,max_length=100)
    minimum:int=Field(ge=0)
    maximum:int=Field(gt=0,le=10000000)
    limit:int=Field(default=5,ge=1,le=10)
    scan_limit:int=Field(default=30,ge=30,le=50)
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


@contextmanager
def ledger(write=False):
    dsn=os.getenv('OWNERCLAN_DATABASE_URL','')
    if dsn:
        import psycopg
        with psycopg.connect(dsn,connect_timeout=10) as c:
            c.execute('CREATE TABLE IF NOT EXISTS ownerclan_registrations (key TEXT PRIMARY KEY, state TEXT NOT NULL, result TEXT)')
            if write: c.execute('SELECT pg_advisory_xact_lock(80513291)')
            yield c, '%s', 'ownerclan_registrations'
    else:
        path=os.getenv('OWNERCLAN_DB_PATH','/tmp/ownerclan.db')
        if write and (os.getenv('OWNERCLAN_PERSISTENT_DISK')!='1' or path.startswith('/tmp/') or not Path(path).is_absolute()):
            raise HTTPException(503,'영속 DB 설정 필요: OWNERCLAN_DATABASE_URL 또는 실제 영속 디스크')
        c=sqlite3.connect(path,timeout=15)
        try:
            c.execute('CREATE TABLE IF NOT EXISTS registrations (key TEXT PRIMARY KEY, state TEXT NOT NULL, result TEXT)'); c.commit()
            if write: c.execute('BEGIN IMMEDIATE')
            yield c,'?','registrations'; c.commit()
        except: c.rollback(); raise
        finally: c.close()

def used_keys():
    with ledger() as (c,ph,table): return {x[0] for x in c.execute(f'SELECT key FROM {table}')}

def reserve(key):
    with ledger(True) as (c,ph,table):
        if c.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]>=100: raise HTTPException(409,'누적 100개 제한')
        if c.execute(f'SELECT 1 FROM {table} WHERE key={ph}',(key,)).fetchone(): raise HTTPException(409,'이미 등록 또는 시도한 상품')
        c.execute(f'INSERT INTO {table} (key,state) VALUES ({ph},{ph})',(key,'pending'))

def complete(key,result):
    with ledger(True) as (c,ph,table): c.execute(f'UPDATE {table} SET state={ph},result={ph} WHERE key={ph}',('registered',json.dumps(result,ensure_ascii=False),key))

def photo(url):
    u=urlparse(url); hosts={'cdn.ownerclan.com'} | {h.strip().lower() for h in os.getenv('OWNERCLAN_IMAGE_HOSTS','').split(',') if h.strip()}
    if u.scheme!='https' or u.hostname not in hosts or u.username or u.password or u.port not in (None,443): raise HTTPException(400,'OWNERCLAN_IMAGE_HOSTS에 공급사 사진 도메인 등록 필요')
    try:
        with requests.get(url,stream=True,timeout=(5,15),allow_redirects=False) as im:
            if im.status_code!=200 or im.headers.get('Content-Type','').split(';')[0] not in ('image/jpeg','image/png','image/webp'): raise HTTPException(400,'공급사 사진 조회 실패')
            data=bytearray()
            for chunk in im.iter_content(65536):
                data.extend(chunk)
                if len(data)>10*1024*1024: raise HTTPException(400,'사진 10MB 초과')
        Image.MAX_IMAGE_PIXELS=20000000
        with Image.open(io.BytesIO(data)) as source:
            if source.width*source.height>20000000: raise ValueError('large image')
            original=ImageOps.exif_transpose(source).convert('RGB')
        return original
    except (requests.RequestException,ValueError,OSError,Image.DecompressionBombError): raise HTTPException(502,'공급사 사진 처리 실패')

def jpeg(image):
    b=io.BytesIO(); image.save(b,format='JPEG',quality=91); return b.getvalue()

def banner(image,sale):
    canvas=Image.new('RGB',(1000,1000),'#f4f7fb'); draw=ImageDraw.Draw(canvas)
    draw.rectangle((0,0,1000,132),fill='#183754'); draw.text((48,38),'PRODUCT PICK',font=ImageFont.load_default(size=50),fill='white')
    im=ImageOps.contain(image,(880,680)); canvas.paste(im,((1000-im.width)//2,150+(680-im.height)//2))
    draw.rectangle((0,850,1000,1000),fill='#183754'); draw.text((48,886),f'KRW {sale:,}',font=ImageFont.load_default(size=60),fill='white')
    return canvas

def clean_detail(content):
    return bleach.clean(content,tags=['p','br','div','span','img','table','tbody','tr','td','th','strong','b','ul','ol','li','h2','h3','center'],attributes={'img':['src','alt','width','height'],'td':['colspan','rowspan']},protocols=['https'],strip=True)

def make_router(commerce_token,commerce):
    r=APIRouter(prefix='/ownerclan',dependencies=[Depends(require_admin)])
    def naver(method,path,**kwargs):
        try:
            t=commerce_token()
        except Exception: raise HTTPException(503,'네이버 인증 실패: 기존 커머스 환경변수 및 IP 허용 확인')
        try:
            resp=requests.request(method,commerce+path,headers={'Authorization':'Bearer '+t},timeout=(5,35),**kwargs)
            if not resp.ok:
                try: code=resp.json().get('code','')
                except ValueError: code=''
                raise HTTPException(502,f'네이버 HTTP {resp.status_code} {code}')
            return checked(resp)
        except requests.Timeout: raise HTTPException(504,'네이버 API 응답 시간 초과')
        except requests.RequestException: raise HTTPException(502,'네이버 API 연결 실패')
    @r.post('/search')
    def search(s:Search):
        if s.minimum>s.maximum or s.margin+s.fee>=100: raise HTTPException(400,'가격 범위 오류')
        used=used_keys()
        target=min(s.limit,max(0,100-len(used)))
        if not target: return {'items':[],'scanned':0,'more':False,'reserved':len(used),'remaining':0}
        t=token()
        search_fields='key name price fixedPrice shippingFee status adultOnly returnable openmarketSellable images(size: large) options { price quantity optionAttributes { name value } } category { fullName } production origin'
        args=f'first: {s.scan_limit}, status: available, minPrice: {s.minimum}, maxPrice: {s.maximum}, search: {json.dumps(s.keyword,ensure_ascii=False)}'
        d=gql('query { allItems('+args+') { pageInfo { hasNextPage endCursor } edges { node { '+search_fields+' } } } }',t)['allItems']
        found={}; inspected=[]
        for e in d['edges'][:s.scan_limit]:
            raw=normalize_images(e['node']); x=eligible(raw,s.minimum,s.maximum,s.margin,s.fee)
            reasons=[]
            opts=raw.get('options') or []
            if str(raw.get('status')).strip().lower()!='available': reasons.append({'discontinued':'단종','soldout':'품절'}.get(raw.get('status'),'판매 상태: '+str(raw.get('status'))))
            if raw.get('openmarketSellable') is not True: reasons.append('오픈마켓 판매 불가/미확인')
            if raw.get('adultOnly') is not False: reasons.append('성인 제한/미확인')
            if raw.get('returnable') is not True: reasons.append('반품 불가/미확인')
            if len(opts)!=1 or (opts and opts[0].get('optionAttributes')): reasons.append('옵션 상품')
            if not opts or any(not str(o.get('quantity','')).isdigit() or int(o['quantity'])<1 for o in opts): reasons.append('재고 원본: '+str([o.get('quantity') for o in opts]))
            if not raw.get('images'): reasons.append('사진 없음')
            if raw.get('key') in used: reasons.append('기등록/등록 시도')
            if not x and not reasons: reasons.append('가격·배송비·판매가 정책 또는 데이터 검증 실패')
            rec=recommendation(raw,s)
            if not rec: reasons.append('가격·판매 조건 불일치')
            ready=bool(x and rec and raw['key'] not in used)
            entry=dict(x or rec or raw,eligible=ready,reasons=reasons)
            if rec and raw['key'] not in used: found[raw['key']]=entry
            inspected.append(entry)
        rows=sorted(found.values(),key=lambda x:(not x['eligible'],x['cost'],x['key']))[:target]
        return {'items':rows,'catalog':inspected,'scanned':len(inspected),'more':d['pageInfo']['hasNextPage'],'reserved':len(used),'remaining':max(0,100-len(used)),'warning':'','requested':s.limit,'partial':False,'image_hosts':sorted({urlparse(x['images'][0]).hostname for x in rows if x.get('images') and urlparse(x['images'][0]).hostname})}
    @r.post('/naver/status')
    def naver_status():
        data=naver('POST','/v1/products/search',json={'page':1,'size':1})
        return {'connected':True,'total':data.get('totalElements') if isinstance(data,dict) else None,'writes':os.getenv('OWNERCLAN_ENABLE_WRITES')=='1','persistent':bool(os.getenv('OWNERCLAN_DATABASE_URL') or os.getenv('OWNERCLAN_PERSISTENT_DISK')=='1')}
    @r.post('/naver/categories')
    def categories(body:dict):
        keyword=str(body.get('keyword','')).strip().lower()
        if not keyword: raise HTTPException(400,'카테고리 검색어 필요')
        rows=naver('GET','/v1/categories',params={})
        if not isinstance(rows,list): raise HTTPException(502,'카테고리 응답 형식 확인 필요')
        return {'items':[x for x in rows if x.get('last') and keyword in x.get('wholeCategoryName','').lower()][:50]}
    @r.post('/naver/template')
    def template(body:dict):
        no=str(body.get('originProductNo','')).strip()
        if not no.isdigit(): raise HTTPException(400,'원상품번호를 입력하세요')
        d=naver('GET','/v2/products/origin-products/'+no)
        o=d.get('originProduct') or {}
        a=o.get('detailAttribute') or {}
        # Only return shared fields; never silently copy another product's legal disclosures or origin.
        delivery=dict(o.get('deliveryInfo') or {})
        delivery={k:v for k,v in delivery.items() if k in ('deliveryFee','deliveryAttributeType','deliveryType','deliveryCompany','claimDeliveryInfo')}
        delivery['deliveryFee']={'deliveryFeeType':'FREE'}
        return {'referenceName':o.get('name',''),'template':{'leafCategoryId':'','deliveryInfo':delivery,'detailAttribute':{'afterServiceInfo':a.get('afterServiceInfo') or {},'minorPurchasable':None,'originAreaInfo':{},'productInfoProvidedNotice':{}},'smartstoreChannelProduct':{'naverShoppingRegistration':True}}}
    @r.post('/naver/notice')
    def notice(body:dict):
        kind=str(body.get('type','')).strip()
        if not re.fullmatch(r'[A-Z_]{2,40}',kind): raise HTTPException(400,'고시 유형 입력 필요')
        return naver('GET','/v1/products-for-provided-notice/'+kind)
    @r.post('/history')
    def history():
        with ledger() as (c,ph,table):
            rows=c.execute(f'SELECT key,state,result FROM {table} ORDER BY key').fetchall()
        return {'items':[{'key':k,'state':state,'result':json.loads(res) if res else None} for k,state,res in rows], 'remaining':100-len(rows)}
    @r.post('/preview')
    def preview(p:Publish):
        x=eligible(gql('query { item(key: '+json.dumps(p.key)+') { '+FIELDS+' } }',token())['item'],p.settings.minimum,p.settings.maximum,p.settings.margin,p.settings.fee)
        if not x or x['cost']!=p.expected_cost or x['sale']!=p.expected_sale: raise HTTPException(409,'가격 또는 재고 변경: 재검색 필요')
        return {'image':'data:image/jpeg;base64,'+base64.b64encode(jpeg(banner(photo(x['images'][0]),x['sale']))).decode()}
    @r.post('/publish')
    def publish(p:Publish):
        if not p.approved or os.getenv('OWNERCLAN_ENABLE_WRITES')!='1': raise HTTPException(403,'실제 등록 비활성화 또는 승인 필요')
        # Validate durable storage before any upstream request.
        with ledger(True) as (c,ph,table):
            if c.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]>=100: raise HTTPException(409,'누적 100개 제한')
            if c.execute(f'SELECT 1 FROM {table} WHERE key={ph}',(p.key,)).fetchone(): raise HTTPException(409,'이미 등록 또는 시도한 상품')
        t=token(); x=eligible(gql('query { item(key: '+json.dumps(p.key)+') { '+FIELDS+' content } }',t)['item'],p.settings.minimum,p.settings.maximum,p.settings.margin,p.settings.fee)
        if not x or x['cost']!=p.expected_cost or x['sale']!=p.expected_sale: raise HTTPException(409,'상품 상태/가격 변경: 다시 검색 및 승인')
        if x.get('fixedPrice') and float(x['fixedPrice'])!=x['sale']: raise HTTPException(400,'소비자 준수 가격이 계산 판매가와 다릅니다. 가격 정책 확인 필요')
        m=p.metadata
        if not all(k in m for k in ('leafCategoryId','deliveryInfo','detailAttribute','smartstoreChannelProduct')) or not x.get('content'): raise HTTPException(400,'검증된 필수 상품 정보 및 원본 상세 설명 필요')
        a=m['detailAttribute']; delivery=m['deliveryInfo']
        if not isinstance(m['smartstoreChannelProduct'],dict): raise HTTPException(400,'스마트스토어 채널 정보 오류')
        if not isinstance(a,dict) or not all(k in a for k in ('productInfoProvidedNotice','originAreaInfo','afterServiceInfo','minorPurchasable')): raise HTTPException(400,'고시/원산지/AS/미성년자 구매 정보 필요')
        if not all(isinstance(a.get(k),dict) and a[k] for k in ('productInfoProvidedNotice','originAreaInfo','afterServiceInfo')) or not isinstance(a.get('minorPurchasable'),bool): raise HTTPException(400,'상품별 고시·원산지·AS 및 미성년자 구매 가능 여부를 실제 정보로 작성하세요')
        if not isinstance(delivery,dict) or delivery.get('deliveryFee',{}).get('deliveryFeeType')!='FREE': raise HTTPException(400,'판매가는 공급 배송비 포함 기준: 무료 배송 정책을 확인하세요')
        category=str(m['leafCategoryId'])
        if not category.isdigit(): raise HTTPException(400,'네이버 카테고리 ID 확인 필요')
        cat=naver('GET','/v1/categories/'+category)
        if not cat.get('last'): raise HTTPException(400,'최하위 네이버 카테고리 필요')
        if set(cat.get('exceptionalCategories') or []) & {'ADULT','CHILD_CERTIFICATION','KC_CERTIFICATION','CHEMICAL_CERTIFICATION','SAFE_CRITERION','ALCOHOL','TRADITIONAL_ALCOHOL'}: raise HTTPException(400,'초기 버전은 특별 인증/규제 카테고리를 제외합니다')
        # Prevent unsupported option payloads from being copied into a single-SKU listing.
        if a.get('optionInfo'): raise HTTPException(400,'단일 상품만 지원: 옵션 정보 제거 필요')
        original=photo(x['images'][0]); ad=banner(original,x['sale'])
        # Reserve before external writes, retain ambiguous attempts for manual reconciliation.
        reserve(p.key)
        def upload(filename,picture):
            d=naver('POST','/v1/product-images/upload',files={'imageFiles':(filename,jpeg(picture),'image/jpeg')})
            urls=[im['url'] for im in d.get('images',[])]
            if len(urls)!=1 or not urls[0].startswith('https://'): raise HTTPException(502,'네이버 이미지 업로드 응답 오류: 등록 기록 확인 필요')
            return urls[0]
        image=upload('product.jpg',original); promo=upload('promotion.jpg',ad)
        a=dict(a); a['sellerCodeInfo']={'sellerManagementCode':'OC_'+p.key}
        content='<div><h2>'+html.escape(x['name'])+'</h2><p>상품 정보와 구성은 아래 상세 설명을 확인해 주세요.</p><img src="'+html.escape(promo,quote=True)+'" alt="상품 홍보 이미지"></div>'+clean_detail(x['content'])
        payload={'originProduct':{'statusType':'SALE','saleType':'NEW','leafCategoryId':category,'name':x['name'],'detailContent':content,'images':{'representativeImage':{'url':image}},'salePrice':x['sale'],'stockQuantity':x['stock'],'deliveryInfo':delivery,'detailAttribute':a},'smartstoreChannelProduct':dict(m['smartstoreChannelProduct'],channelProductDisplayStatusType='ON')}
        result=naver('POST','/v2/products',json=payload)
        complete(p.key,result); return result
    combined=APIRouter()
    combined.include_router(auth_router)
    combined.include_router(r)
    return combined
