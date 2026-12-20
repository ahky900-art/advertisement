"""Ownerclan sourcing and explicitly approved Smart Store batch publishing."""
import threading
from datetime import datetime,timedelta,timezone
import os, json, math, sqlite3, secrets, html, time, io, base64, re
from contextlib import contextmanager
from PIL import Image, ImageOps, ImageDraw, ImageFont
from urllib.parse import urlparse
from html.parser import HTMLParser
import ipaddress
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

from email.utils import parsedate_to_datetime

_auth_lock=threading.Lock()
_cached_token=None
_token_until=0.0
_auth_until=0.0

def retry_delay(value):
    try:
        return max(1,math.ceil(float(value)))
    except (ValueError,TypeError,OverflowError):
        try: return max(1,math.ceil(parsedate_to_datetime(value).timestamp()-time.time()))
        except (ValueError,TypeError,OverflowError,AttributeError): return 60

def token_lifetime(t):
    try:
        part=t.split('.')[1]
        exp=float(json.loads(base64.urlsafe_b64decode(part+'='*(-len(part)%4)))['exp'])
        return max(0,exp-time.time()-30)
    except (ValueError,TypeError,KeyError,IndexError,OverflowError): return 300

def token():
    global _cached_token,_token_until,_auth_until
    fixed=os.getenv('OWNERCLAN_TOKEN')
    if fixed: return fixed
    with _auth_lock:
        now=time.monotonic()
        if _cached_token and now<_token_until: return _cached_token
        if now<_auth_until:
            delay=math.ceil(_auth_until-now)
            raise HTTPException(429,f'오너클랜 인증 호출 제한: {delay}초 후 재시도',headers={'Retry-After':str(delay)})
        try: t=_fetch_token()
        except HTTPException as e:
            if e.status_code==429: _auth_until=time.monotonic()+retry_delay((e.headers or {}).get('Retry-After'))
            raise
        _cached_token=t
        _token_until=time.monotonic()+token_lifetime(t)
        return t

def invalidate_token(t):
    global _cached_token,_token_until
    with _auth_lock:
        if _cached_token==t: _cached_token=None; _token_until=0

def _fetch_token():
    t=os.getenv('OWNERCLAN_TOKEN')
    if t: return t
    if not os.getenv('OWNERCLAN_ID') or not os.getenv('OWNERCLAN_PASSWORD'):
        raise HTTPException(503,'OWNERCLAN_ID / OWNERCLAN_PASSWORD 미설정')
    try: r=requests.post('https://auth.ownerclan.com/auth',json={'service':'ownerclan','userType':'seller','username':os.environ['OWNERCLAN_ID'],'password':os.environ['OWNERCLAN_PASSWORD']},timeout=(5,20))
    except requests.Timeout: raise HTTPException(504,'오너클랜 인증 시간 초과')
    except requests.RequestException: raise HTTPException(502,'오너클랜 인증 연결 실패')
    if r.status_code==429:
        delay=retry_delay(r.headers.get('Retry-After'))
        raise HTTPException(429,f'오너클랜 인증 호출 제한: {delay}초 후 재시도',headers={'Retry-After':str(delay)})
    if not r.ok: raise HTTPException(502,f'오너클랜 인증 HTTP {r.status_code}')
    try: d=r.json()
    except ValueError: d=r.text.strip()
    t=d if isinstance(d,str) else (d.get('token') or d.get('accessToken') or d.get('access_token')) if isinstance(d,dict) else None
    if not isinstance(t,str) or not t: raise HTTPException(502,'JWT 응답 형식 확인 필요')
    return t

_gql_lock=threading.Lock()
_next_call=0.0

def gql(q,t,read_timeout=30):
    global _next_call
    with _gql_lock:
        wait=_next_call-time.monotonic()
        if wait>0:
            raise HTTPException(429,f"오너클랜 호출 제한: {math.ceil(wait)}초 후 다시 시도하세요.")
        try:
            return _gql(q,t,read_timeout)
        except HTTPException as e:
            if e.status_code==429: _next_call=time.monotonic()+retry_delay((e.headers or {}).get('Retry-After'))
            if e.status_code==401 and not os.getenv('OWNERCLAN_TOKEN'):
                invalidate_token(t)
                return _gql(q,token(),read_timeout)
            raise

def _gql(q,t,read_timeout=30):
    try:
        resp=requests.post('https://api.ownerclan.com/v1/graphql',json={'query':q},headers={'Authorization':'Bearer '+t},timeout=(5,read_timeout))
        if resp.status_code==401: raise HTTPException(401,'오너클랜 토큰 만료 또는 인증 실패')
        if resp.status_code==429:
            delay=retry_delay(resp.headers.get('Retry-After'))
            raise HTTPException(429,f'오너클랜 호출 제한: {delay}초 후 재시도',headers={'Retry-After':str(delay)})
        d=checked(resp)
    except requests.exceptions.Timeout:
        raise HTTPException(504,f'오너클랜 응답 시간 초과 ({read_timeout}초).')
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

def quote(cost,fixed,margin,fee):
    # No market-price feed: use a modest cost-based estimate or supplier's fixed price.
    sale=math.ceil(cost/(1-(margin+fee)/100)/10)*10 if not fixed else int(fixed)
    if sale<=0 or (fixed and sale!=fixed): raise ValueError('invalid fixed price')
    profit=math.floor(sale*(1-fee/100)-cost)
    return dict(sale=sale,estimated_profit=profit,price_basis='supplier_fixed' if fixed else 'cost_estimate')

def eligible(x,lo,hi,margin,fee):
    try:
        x=normalize_images(x); opts=x['options']; p=float(x['price']); shipping=float(x['shippingFee']); fixed=float(x.get('fixedPrice') or 0)
        if not (str(x['status']).strip().lower()=='available' and x['openmarketSellable'] is True and x['adultOnly'] is False and x['returnable'] is True and len(opts)==1 and not opts[0].get('optionAttributes') and int(opts[0]['quantity'])>=1 and float(opts[0]['price'])==p and lo<=p<=hi and p>0 and shipping>=0 and margin+fee<100 and x.get('images')): return None
        cost=math.ceil(p+shipping); q=quote(cost,fixed,margin,fee)
        if q['estimated_profit']<0: return None
        return dict(x,cost=cost,stock=min(int(opts[0]['quantity']),10),**q)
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
        q=quote(cost,float(x.get('fixedPrice') or 0),s.margin,s.fee)
        return dict(x,cost=cost,stock=None,**q)
    except (KeyError,TypeError,ValueError,OverflowError): return None

# One search run. Authentication, previews and publication are separate actions.
CALL_LIMIT = 15
AUTO_SCAN = 30

# Compare the requested product with the title and the most specific category.
# Keep all exclusions visible in the catalog. Do not infer quantity equivalence.
import unicodedata

def words(text):
    return re.findall(r'[가-힣a-z0-9]+', unicodedata.normalize('NFKC',str(text or '')).casefold())

def compact(text):
    return ''.join(words(text))

RELATED = set("""
소스 양념 양념장 장 초장 초고추장 쌈장 간장 드레싱 쌈채소 쌈야채 채소 야채 모둠채소 야채모듬
육수 시럽 분말 가루 즙 주스 쥬스 잼 페이스트 향 향료 농축액 추출물 껍질 씨앗 모종
케이스 파우치 커버 보호필름 필름 강화유리 거치대 받침대 스탠드 브라켓 홀더 스트랩 끈
충전기 충전선 케이블 어댑터 아답터 배터리 리모컨 파워선 젠더 허브 마우스패드 키스킨
가방 보관함 수납함 보관통 포장지 포장재 쇼핑백 박스 상자 봉투 용기 전용통 트레이
리필 필터 교체품 부품 소모품 옵션 액세서리 악세사리 사은품 부속품 뚜껑 빨대 손잡이
세척솔 세척제 세정제 클리너 브러쉬 브러시 패드 매트 깔개 커넥터 스티커 모형 장난감
도안 설명서 대여 수리 렌탈 case cover holder stand cable charger protector pouch
""".split())
BUNDLE = {'세트','셋트','풀세트','풀셋','풀구성','패키지','선물세트','혼합구성','키트','set','bundle'}
MODIFIERS = set('국산 국내산 수입산 정품 새상품 신제품 특가 무료배송 배송비포함 당일발송 당일배송 산지직송 직송 개별포장 진공포장 냉동 냉장 손질 반손질 완전손질 일반형 기본형 대용량 소형 중형 대형 특대 특대형 단품 본품 단독 단일 블랙 화이트 검정 흰색 남성용 여성용 공용 남녀공용 프리미엄'.split())

def mismatch(raw, keyword):
    tokens=words(keyword)
    key=''.join(tokens)
    name=raw.get('name') or ''
    title=compact(name)
    leaf=compact(re.split(r'[>/›]',(raw.get('category') or {}).get('fullName') or '')[-1])
    if not key or not title:
        return '검색어 또는 상품명 확인 불가'
    # Match both joined words and reordered multi-word queries.
    if key not in title and not all(t in title for t in tokens):
        return '검색어 일부가 상품명에 없음'
    if len(key)==1 and key not in leaf and not any(
            w==key or w.endswith(key) or re.match(re.escape(key)+r'\d',w) for w in words(name)):
        return '한 글자 검색어가 다른 단어에 포함됨'
    if key.isascii() and key.isdigit() and not re.search(r'(?<![0-9])'+key+r'(?![0-9])',title):
        return '모델 번호 불일치'
    if key[-1].isdigit() and re.search(re.escape(key)+r'[0-9]',title):
        return '모델 번호 불일치'
    # Remove the actual query before checking modifiers. A case is a main
    # product when queried explicitly, but not when the query is a phone.
    remainder=title.replace(key,'')
    for t in sorted(tokens,key=len,reverse=True):
        remainder=remainder.replace(t,'')
    for term in sorted(BUNDLE,key=len,reverse=True):
        if term not in key and term in remainder:
            return '세트·묶음 구성'
    if re.search(r'[+＋]',name) and '+' not in keyword and not re.search(r'\d\s*[+＋]\s*\d',name):
        return '추가 구성 포함 가능'
    pieces=words(name)
    for term in sorted(RELATED,key=lambda t:(-len(t),t)):
        if term in ('박스','상자') and re.search(r'\d+'+term,title) and not leaf.endswith(term):
            continue
        if term in key:
            continue
        if (term in pieces or (len(term)>=2 and term in remainder)
                or key+term in title and (len(term)>1 or term!='장')
                or (leaf.endswith(term) and len(term)>=2 and (key not in leaf or leaf.endswith(key+term)))):
            return '관련 상품 또는 부가 구성 · '+term
    if key in title:
        tail=title.split(key,1)[1]
        if re.match(r'(?:전용|호환용?|교체용|용품|용[가-힣])',tail):
            return '전용·호환 상품'
        # An unknown noun after the search term is weak evidence. Accept
        # recognized specifications or a category confirming the requested item.
        if tail and key not in leaf and not tail.startswith(tuple(MODIFIERS)):
            if re.match(r'^[가-힣]{2,}',tail):
                return '상품명 뒷부분의 품목 확인 필요'
    return ''

def cheap(x):
    return (x['cost'],float(x['price']),x['sale'],x['key'])


class Search(BaseModel):
    local_ai:bool=False
    keyword:str=Field(min_length=1,max_length=100)
    minimum:int=Field(default=0,ge=0)
    maximum:int=Field(default=10000000,gt=0,le=10000000)
    limit:int=Field(default=5,ge=1,le=10)
    scan_limit:int=Field(default=30,ge=5,le=50)
    margin:float=Field(default=10,ge=0,le=70)
    fee:float=Field(default=6,ge=0,le=20)

class PageSearch(Search):
    after:str=Field(default='',max_length=4096)
    page_size:int=Field(default=10,ge=1,le=10)
    reduced:bool=False

class ProductKey(BaseModel):
    key:str=Field(min_length=1,max_length=100)

class Candidate(ProductKey):
    settings:Search

class Publish(Candidate):
    approved:bool=False
    expected_cost:int=Field(ge=0)
    expected_sale:int=Field(gt=0)
    # Operator supplies verified category, shipping/returns, disclosure and certification per SKU.
    metadata:dict
    ai_answers:dict=Field(default_factory=dict)


class FoodDraft(ProductKey):
    ocr:str=Field(default='',max_length=30000)

FOOD_REQUIRED={'packDateText':'제조연월일','consumptionDateText':'소비기한 또는 품질유지기한','producer':'생산자','weight':'중량','size':'크기','productComposition':'상품 구성','keep':'보관 방법','adCaution':'소비자 안전 주의사항','customerServicePhoneNumber':'소비자 상담 전화번호'}

class BatchPublish(BaseModel):
    items:list[Publish]=Field(min_length=1,max_length=10)

def assess(raw,s):
    x=eligible(raw,s.minimum,s.maximum,s.margin,s.fee)
    rec=recommendation(raw,s);reasons=[]
    if not x:
        if raw.get('status')!='available': reasons.append('판매 상태: '+str(raw.get('status')))
        if raw.get('openmarketSellable') is not True: reasons.append('오픈마켓 판매 불가/미확인')
        if raw.get('adultOnly') is not False: reasons.append('성인 제한/미확인')
        if raw.get('returnable') is not True: reasons.append('반품 불가/미확인')
        opts=raw.get('options') or []
        if len(opts)!=1 or (opts and opts[0].get('optionAttributes')): reasons.append('옵션 상품')
        if not opts or any(not str(o.get('quantity','')).isdigit() or int(o['quantity'])<1 for o in opts): reasons.append('재고 원본: '+str([o.get('quantity') for o in opts]))
        if not raw.get('images'): reasons.append('사진 없음')
        if rec and rec['estimated_profit']<0: reasons.append('공급사 지정가 기준 예상 손실')
        if not reasons: reasons.append('가격·배송비·판매가 정책 또는 데이터 검증 실패')
    ready=bool(x and rec)
    return x,rec,reasons,ready

def persistent():
    path=os.getenv('OWNERCLAN_DB_PATH','/tmp/ownerclan.db')
    return bool(os.getenv('OWNERCLAN_DATABASE_URL') or (os.getenv('OWNERCLAN_PERSISTENT_DISK')=='1' and Path(path).is_absolute() and not path.startswith('/tmp/')))

def naver_guard():
    return os.getenv('OWNERCLAN_NAVER_GUARD')=='1'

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
        if write and not (persistent() or naver_guard()):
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
    u=urlparse(url); hosts={'cdn.ownerclan.com','iracom.shopon.biz'} | {h.strip().lower() for h in os.getenv('OWNERCLAN_IMAGE_HOSTS','').split(',') if h.strip()}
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

def detail_image_url(value):
    """Use remote HTTPS image sources only; OCR downloads additionally require the trusted photo host allowlist."""
    if not isinstance(value,str): return None
    value=value.strip()
    if chr(92) in value or any(ord(c)<32 for c in value): return None
    if value.startswith('//'): value='https:'+value
    elif value.lower().startswith('http://'): value='https://'+value[7:]
    try:
        u=urlparse(value)
        if u.scheme!='https' or not u.hostname or u.username or u.password or u.port not in (None,443): return None
        host=u.hostname.lower().rstrip('.')
        if '.' not in host or host.endswith(('.local','.localhost','.internal','.lan','.home')): return None
        try:
            ip=ipaddress.ip_address(host)
            if not ip.is_global: return None
        except ValueError:
            if not re.fullmatch(r'[a-z0-9.-]+',host) or not re.match(r'[a-z]',host.rsplit('.',1)[-1]): return None
        return value
    except ValueError: return None

class SupplierDetail(HTMLParser):
    """Preserve supplier text/images in original order without active HTML."""
    tags={'p','br','div','span','img','table','tbody','thead','tfoot','tr','td','th','strong','b','em','i','ul','ol','li','h1','h2','h3','h4','center','figure','figcaption','hr'}
    void={'br','img','hr'}
    blocked={'script','style','iframe','object','embed','noscript','template','svg','math'}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts=[]; self.images=[]; self.omitted=0; self.suppressed=[]
    def handle_starttag(self,tag,attrs):
        if self.suppressed:
            if tag in self.blocked and tag!='embed': self.suppressed.append(tag)
            return
        if tag in self.blocked:
            if tag!='embed': self.suppressed.append(tag)
            return
        if tag not in self.tags: return
        d=dict(attrs)
        if tag=='img':
            src=next((u for k in ('data-src','data-original','data-lazy-src','src') if (u:=detail_image_url(d.get(k)))),None)
            if not src:
                self.omitted+=1; return
            self.images.append(src)
            a=' src="'+html.escape(src,quote=True)+'"'
            if d.get('alt'): a+=' alt="'+html.escape(d['alt'],quote=True)+'"'
            self.parts.append('<img'+a+'>')
            return
        a=''
        for k in ('colspan','rowspan') if tag in ('td','th') else ():
            if re.fullmatch(r'[1-9][0-9]?',d.get(k) or ''): a+=' '+k+'="'+d[k]+'"'
        self.parts.append('<'+tag+a+'>')
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in self.void: self.handle_endtag(tag)
    def handle_endtag(self,tag):
        if self.suppressed:
            if tag==self.suppressed[-1]: self.suppressed.pop()
            return
        if tag in self.tags and tag not in self.void: self.parts.append('</'+tag+'>')
    def handle_data(self,data):
        if not self.suppressed: self.parts.append(html.escape(data))

def supplier_detail(content):
    if not isinstance(content,str): content=''
    if not re.search(r'<[a-zA-Z]',content) and re.search(r'&lt;[a-zA-Z]',content): content=html.unescape(content)
    parser=SupplierDetail(); parser.feed(content); parser.close()
    return {'html':''.join(parser.parts),'images':parser.images,'omitted':parser.omitted}

def clean_detail(content): return supplier_detail(content)['html']


NOTICE_PATHS = {
    'KITCHEN_UTENSILS': r'주방용품|조리기구|주방도구|프라이팬|후라이팬|냄비|도마|식기류',
    'FASHION_ITEMS': r'패션잡화|패션소품|패션장갑',
    'SHOES': r'신발|운동화|구두|슬리퍼|샌들',
    'BAG': r'가방|백팩|숄더백|토트백',
    'WEAR': r'패션의류|티셔츠|청바지',
    'FOOD': r'수산물|농산물|축산물|과메기|신선식품',
    'GENERAL_FOOD': r'가공식품|즉석식품|과자류',
    'COSMETIC': r'화장품|스킨케어',
    'FURNITURE': r'가구|책상|침대프레임',
    'BOOKS': r'도서|서적',
    'CAR_ARTICLES': r'자동차용품',
    'SPORTS_EQUIPMENT': r'스포츠용품|운동기구',
}
def preferred_notice(choices,path):
    if len(choices)==1: return next(iter(choices))
    parts=[compact(t) for t in re.split(r'[>/›]',path) if t.strip()]
    if not parts: return None
    if re.search('아동|유아|어린이|키즈|완구|전기|가전|부품|액세서리|의료', ''.join(parts)):
        return None
    direct={k for k,v in choices.items() if compact(v.get('productInfoProvidedNoticeTypeName'))==parts[-1]}
    if len(direct)==1: return direct.pop()
    hits={k for k,pattern in NOTICE_PATHS.items() if k in choices and any(re.fullmatch(pattern,t) for t in parts)}
    if len(hits)==1: return hits.pop()
    return None

LABEL_KEYS={'품명':'itemName','모델명':'modelName','재질':'material','구성품':'component',
    '크기':'size','제조자':'manufacturer','제조자사':'manufacturer','제조국':'producer',
    '품질보증기준':'warrantyPolicy','as책임자와전화번호':'afterServiceDirector',
    'as담당자및연락처':'afterServiceDirector','제품명':'productName','수입자':'importer',
    '색상':'color','치수':'size','무게':'weight','수입신고':'importDeclaration'}
def notice_fields(schema,kind):
    result={}
    unknown=[]
    for row in schema.get('productInfoProvidedNoticeContents') or []:
        if not isinstance(row,dict): return {},['항목 구조']
        label=str(row.get('fieldName') or '').strip()
        raw=str(row.get('fieldType') or '').strip()
        key=''
        for value in (row.get('fieldKey'),row.get('fieldId'),label,raw):
            part=str(value or '').split('.')[-1].strip()
            if not re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]*',part): continue
            if part.upper() in ('TEXT','STRING','BOOLEAN','NUMBER','DATE','YEARMONTH','INPUT','SELECT','RADIO','CHECKBOX','TEXTAREA','INTEGER','CODE','Y_N','YN','HTML'): continue
            if part.upper().startswith(kind+'_'): part=part[len(kind)+1:]
            if not part or part.lower() in ('text','string','boolean','number','date','input','select','radio','checkbox','textarea','integer','code','yn','html'): continue
            if '_' in part or '-' in part or part.isupper():
                tokens=re.split('[_-]+',part.lower())
                part=tokens[0]+''.join(t.capitalize() for t in tokens[1:])
            key=part[:1].lower()+part[1:]
            if key in ('constructor','prototype','toString','valueOf') or not re.fullmatch('[a-z][A-Za-z0-9]*',key): key=''; continue
            break
        if not key: key=LABEL_KEYS.get(compact(label))
        if key and key.islower() and LABEL_KEYS.get(compact(label),'').lower()==key: key=LABEL_KEYS[compact(label)]
        if not key or key in result:
            unknown.append((raw+' / '+label)[:65])
        else: result[key]=label or key
    return result,unknown


FOOD_LABELS={
    'foodItem':('품목 또는 명칭','품목명','품명','제품명'),
    'weight':('포장 단위별 중량','중량','내용량','무게'),
    'amount':('포장 단위별 수량','수량'),
    'size':('포장 단위별 크기','크기','사이즈'),
    'packDateText':('제조연월일','제조일자','제조일'),
    'consumptionDateText':('소비기한','품질유지기한'),
    'producer':('생산자','생산자명','생산자/수입자'),
    'relevantLawContent':('세부 품목군별 표시사항','관련법상 표시사항'),
    'productComposition':('상품 구성','제품 구성','구성품'),
    'keep':('보관 방법 또는 취급 방법','보관방법','보관 방법','보관법'),
    'adCaution':('소비자 안전을 위한 주의사항','섭취 시 주의사항','주의사항'),
    'customerServicePhoneNumber':('소비자 상담 관련 전화번호','소비자상담실','소비자상담 전화번호')
}

def service_phone(value):
    text=str(value or '').strip()
    if not re.fullmatch(r'[0-9(). +\-]+',text): return ''
    num=re.sub(r'[^0-9]','',text)
    if text.startswith('+82'): num='0'+num[2:].lstrip('0')
    if not re.fullmatch(r'(?:0[1-9]\d{7,9}|1\d{7})',num) or num.endswith('00000000'): return ''
    return num

def store_food_phone(category,products):
    # Only compare published support fields. Never use personal contacts or return addresses.
    numbers=[]
    for product in products:
        if str(product.get('leafCategoryId'))!=str(category): continue
        a=product.get('detailAttribute') or {}
        n=a.get('productInfoProvidedNotice') or {}
        if n.get('productInfoProvidedNoticeType')!='FOOD': continue
        num=service_phone((n.get('food') or {}).get('customerServicePhoneNumber'))
        if num: numbers.append(num)
    return numbers[0] if len(numbers)>=2 and len(set(numbers))==1 else ''

def food_data(x,fields):
    labels=dict(fields)
    for date in ('packDate','consumptionDate'):
        if date+'Text' in labels: labels.pop(date,None)
    for old in ('expirationDate','expirationDateText'): labels.pop(old,None)
    cleaned=supplier_detail(x.get('content'))['html']
    source=html.unescape(re.sub('<[^>]*>','\n',cleaned))
    lines=[' '.join(t.split()) for t in source.splitlines() if t.strip()]
    starts=[i for i,line in enumerate(lines) if '상품정보제공고시' in compact(line)]
    if starts: lines=lines[starts[-1]+1:]
    all_labels={compact(t) for group in FOOD_LABELS.values() for t in group}
    values={}
    for key,names in FOOD_LABELS.items():
        if key not in labels: continue
        labels[key]=names[0]
        hits=set()
        for i,line in enumerate(lines):
            pair=re.split('[:：]',line,maxsplit=1)
            if compact(pair[0]) not in {compact(t) for t in names}: continue
            val=(pair[1].strip() if len(pair)==2 else '') or (lines[i+1] if i+1<len(lines) else '')
            if val and compact(val) not in all_labels and not re.search('[:：]',val) and len(val)<=300:
                hits.add(val)
        if len(hits)==1: values[key]=hits.pop()
    for line in lines:
        k,sep,v=re.sub(r'\s+','',line).replace('：',':').partition(':')
        if not sep: continue
        if k=='포장단위별용량(중량),수량,크기' and v=='상세설명참조':
            for f in ('weight','size'):
                if f in fields: values.setdefault(f,v)
        if k.startswith('제조연월일') and '품질유지기한' in k and v=='별도표기':
            for f in ('packDateText','consumptionDateText'):
                if f in fields: values.setdefault(f,v)
    name=x.get('name') or ''
    if name: values.setdefault('foodItem',name)
    counts=re.findall(r'(?<![\d.])\d+\s*(?:미|마리|개|팩|봉|포|입)(?![가-힣])',name)
    if len(counts)==1 and not re.search(r'[+~×*/]|\d\s*[-xX]\s*\d',name):
        values.setdefault('amount',counts[0])
    if values.get('relevantLawContent') in ('해당 없음','해당없음'):
        labels.pop('relevantLawContent',None)
    return labels,values,'\n'.join(lines)

def validate_food_notice(notice):
    if notice.get('productInfoProvidedNoticeType')!='FOOD': return
    fields=notice.get('food')
    if not isinstance(fields,dict): raise HTTPException(409,'식품 고시 본문 누락')
    missing=[]
    for k,label in {**FOOD_REQUIRED,'foodItem':'품목명','amount':'수량'}.items():
        if k in ('packDateText','consumptionDateText') and fields.get(k[:-4]): continue
        v=fields.get(k)
        if not isinstance(v,str) or not v.strip() or v.strip()=='-': missing.append(label)
    if missing: raise HTTPException(409,'식품 고시 누락 · '+', '.join(missing))
    if not service_phone(fields.get('customerServicePhoneNumber')): raise HTTPException(409,'상담번호 자동 확인 불가')

def fish_unit(name,notice):
    # Count individual fish only when title and notice agree on a single quantity.
    food=notice.get('food') or {}
    count=re.fullmatch(r'([1-9][0-9]{0,3})\s*미',str(food.get('amount') or '').strip())
    if not count or '과메기' not in name or re.search(r'[+~×*/]|\d\s*[-xX]\s*\d',name): return None
    if re.findall(r'(?<![\d.])([0-9]+)\s*(?:미|팩|세트|개|봉|마리)(?![가-힣])',name)!=[count[1]]: return None
    return dict(unitPriceYn=True,totalCapacityValue=int(count[1]),unitCapacity=1,indicationUnit='개')

def labeled_values43(source,fields,aliases):
    groups={'material':['재질','소재'],'manufacturer':['제조자','제조사','제조자(수입자)'],
            'producer':['제조국','제조국 또는 원산지'],'modelName':['모델명'],
            'component':['구성품','제품 구성','상품 구성'],'size':['크기','사이즈','규격'],
            'releaseDateText':['동일모델의 출시년월','동일모델의 출시연월','출시년월','출시연월'],
            'warrantyPolicy':['품질보증기준'],'afterServiceDirector':['A/S 책임자와 전화번호','AS 담당자 및 연락처'],
            'importDeclaration':['수입신고 여부','수입신고']}
    labels={}
    for field,label in fields.items():
        for name in [label,aliases.get(field),*groups.get(field,[])]:
            if name and compact(name): labels[compact(name)]=field
    hits={}
    for line in source.splitlines():
        pair=re.split('[:：]',line,maxsplit=1)
        if len(pair)!=2: continue
        key=compact(pair[0])
        val=pair[1].strip()
        if key in labels and val and len(val)<=200 and val not in ('-','미상'):
            hits.setdefault(labels[key],set()).add(val)
    return {k:next(iter(v)) for k,v in hits.items() if len(v)==1}

def make_router(commerce_token,commerce):
    r=APIRouter(prefix='/ownerclan',dependencies=[Depends(require_admin)])
    snapshots = {}
    snapshot_lock = threading.Lock()
    def remember(raw):
        if not raw.get('content'): return
        with snapshot_lock:
            now=time.monotonic()
            for key, (stamp, _) in list(snapshots.items()):
                if now-stamp>1800: snapshots.pop(key,None)
            snapshots[raw['key']]=(now,raw.copy())
            while len(snapshots)>500: snapshots.pop(next(iter(snapshots)))
    def saved(key):
        with snapshot_lock:
            entry=snapshots.get(key)
            if entry and time.monotonic()-entry[0]<=1800 and str(entry[1].get('content') or '').strip():
                return entry[1].copy()
        # Search may only have fetched the list. A worker restart also clears this cache.
        # Fetch without holding the shared lock; never call the publish route recursively.
        data=gql('query { item(key: '+json.dumps(key)+') { '+FIELDS+' content } }',token())
        raw=data.get('item') if isinstance(data,dict) else None
        if not isinstance(raw,dict) or raw.get('key')!=key:
            raise HTTPException(409,'오너클랜 상세 재조회 실패 · 판매 가능 상품 코드 확인 불가')
        raw=normalize_images(raw)
        if not str(raw.get('content') or '').strip():
            raise HTTPException(409,'오너클랜 재조회 결과 상세 설명 없음')
        remember(raw)
        return raw.copy()

    @r.post('/auto-confirm')
    def auto_confirm(p:ProductKey):
        # Verify only the origin number returned for this registration.
        with ledger() as (c,ph,table):
            row=c.execute(f'SELECT state,result FROM {table} WHERE key={ph}',(p.key,)).fetchone()
        if not row or row[0]!='registered':
            return dict(verified=False,reason='생성 기록 미확정')
        result=json.loads(row[1] or '{}')
        no=str(result.get('originProductNo') or '')
        channel_no=str(result.get('smartstoreChannelProductNo') or '')
        if not all(re.fullmatch('[1-9][0-9]*',v) for v in (no,channel_no)):
            return dict(verified=False,reason='생성 응답의 상품 번호 누락')
        data=naver('GET','/v2/products/origin-products/'+no,_fresh=True)
        origin=data.get('originProduct') or {}
        channel=data.get('smartstoreChannelProduct') or {}
        code=((origin.get('detailAttribute') or {}).get('sellerCodeInfo') or {}).get('sellerManagementCode')
        stock=origin.get('stockQuantity')
        status=origin.get('statusType')
        display=channel.get('channelProductDisplayStatusType')
        linked=channel.get('channelProductNo') or channel.get('smartstoreChannelProductNo')
        ok=(code=='OC_'+p.key and status=='SALE' and display=='ON' and type(stock) is int and stock>0
            and (linked is None or str(linked)==channel_no))
        return dict(verified=ok,key=p.key,originProductNo=no,smartstoreChannelProductNo=channel_no,
                    status=status,display=display,stock=stock,reason='' if ok else '판매·전시·재고·관리코드 확인 필요')


    naver_lock=threading.RLock()
    naver_cache={}
    naver_until=0.0
    naver_last=0.0
    def naver(method,path,**kwargs):
        nonlocal naver_until,naver_last
        fresh=kwargs.pop('_fresh',False)
        cacheable=(method=='GET' and not fresh) or (path=='/v1/products/search' and not kwargs.get('json',{}).get('sellerManagementCode'))
        key=(method,path,json.dumps(kwargs,sort_keys=True,default=str)) if cacheable else None
        with naver_lock:
            now=time.monotonic()
            if key in naver_cache and now-naver_cache[key][0]<1800:
                return naver_cache[key][1]
            if now<naver_until:
                delay=math.ceil(naver_until-now)
                raise HTTPException(429,'네이버 호출 제한 대기 중',headers={'Retry-After':str(delay)})
            time.sleep(max(0,0.6-(now-naver_last)))
            try:
                result=naver_request(method,path,**kwargs)
            except HTTPException as e:
                if e.status_code==429: naver_until=time.monotonic()+retry_delay((e.headers or {}).get('Retry-After'))
                raise
            finally: naver_last=time.monotonic()
            if cacheable: naver_cache[key]=(time.monotonic(),result)
            return result
    def naver_request(method,path,**kwargs):
        try:
            t=commerce_token()
        except Exception as e:
            detail=type(e).__name__
            if isinstance(e,requests.HTTPError) and e.response is not None:
                detail=f"HTTP {e.response.status_code}"
                try:
                    code=str(e.response.json().get("code",""))
                    if re.fullmatch(r"[A-Z0-9_.-]{1,80}",code): detail+=" "+code
                except Exception: pass
            print(f"[NAVER AUTH ERROR] {detail}",flush=True)
            raise HTTPException(503,f"Naver authentication failed: {detail}")
        try:
            resp=requests.request(method,commerce+path,headers={'Authorization':'Bearer '+t},timeout=(5,35),**kwargs)
            if not resp.ok:
                try:
                    err=resp.json(); code=err.get('code',''); message=err.get('message',''); fields=err.get('invalidInputs',[])
                except (ValueError,AttributeError): code=message=''; fields=[]
                detail=f'네이버 {method} {path} HTTP {resp.status_code} {code}: {message} {json.dumps(fields,ensure_ascii=False)}'[:2500]
                print('[NAVER ERROR] '+detail+' trace='+str(resp.headers.get('GNCP-GW-Trace-ID','')),flush=True)
                if resp.status_code==429:
                    raise HTTPException(429,detail,headers={"Retry-After":str(retry_delay(resp.headers.get("Retry-After")))})
                raise HTTPException(502,detail)
            return checked(resp)
        except requests.Timeout: raise HTTPException(504,'네이버 API 응답 시간 초과')
        except requests.RequestException: raise HTTPException(502,'네이버 API 연결 실패')
    @r.post('/search-keys')
    def search_keys(s:PageSearch):
        if not compact(s.keyword): raise HTTPException(400,'검색어 필요')
        used=used_keys()
        auth=token()
        after=', after: '+json.dumps(s.after) if s.after else ''
        sizes=((min(s.page_size,3),45),(1,45)) if s.reduced else ((s.page_size,25),(min(3,s.page_size),45))
        for i,(count,seconds) in enumerate(sizes):
            query=('query { allItems(first: '+str(count)+', status: available, search: '+
                   json.dumps(s.keyword,ensure_ascii=False)+after+
                   ') { pageInfo { hasNextPage endCursor } edges { node { key name } } } }')
            try:
                result=gql(query,auth,read_timeout=seconds)
                break
            except HTTPException as exc:
                if exc.status_code!=504: raise
                if i: raise HTTPException(504,'오너클랜 목록 응답 시간 초과 · 현재 페이지 재조회 실패 · 등록 요청 0건')
                time.sleep(1)
        page=result.get('allItems') or {}
        edges=page.get('edges')
        if not isinstance(edges,list): raise HTTPException(502,'상품 목록 응답 오류')
        info=page.get('pageInfo') or {}
        more=bool(info.get('hasNextPage'))
        end=info.get('endCursor') if more else None
        issue=''
        if more and (not end or end==s.after or not edges):
            issue='오너클랜이 다음 페이지를 표시했으나 유효한 커서가 없습니다.'
            end=None
        elif 'hasNextPage' not in info:
            issue='오너클랜이 다음 페이지 정보를 보내지 않았습니다.'
        rows={}
        skipped=[]
        for edge in edges[:count]:
            x=edge.get('node') or {}
            key=x.get('key')
            if not key or key in used or not x.get('name') or key in rows: continue
            reason=mismatch(x,s.keyword)
            # The leaf category isn't available until recheck. Defer uncertain suffixes.
            if reason and reason!='상품명 뒷부분의 품목 확인 필요':
                skipped.append(dict(key=key,reason=reason))
                continue
            rows[key]=x
        return dict(items=list(rows.values()),reduced=s.reduced or bool(i),found=len(edges),
                    nextCursor=end,excluded=skipped,warning=issue)
    @r.post('/search')
    def search(s:Search):
        supplied = s.model_fields_set if hasattr(s,'model_fields_set') else s.__fields_set__
        auto = not {'minimum','maximum'}.intersection(supplied)
        budget = min(AUTO_SCAN,s.scan_limit) if auto else s.scan_limit
        if not compact(s.keyword): raise HTTPException(400,'검색어를 입력하세요')
        if s.minimum>s.maximum or s.margin+s.fee>=100: raise HTTPException(400,'가격 범위 오류')
        used=used_keys()
        target=s.limit
        t=token()
        deadline=time.monotonic()+45
        warnings=[]; raw_items={}; more=False; partial=False
        basic_fields='key name price fixedPrice shippingFee status images(size: large) category { fullName }'
        detail_fields=FIELDS+' content'
        calls = 0
        def read(q):
            nonlocal calls
            if calls >= CALL_LIMIT: raise HTTPException(429,'이번 검색의 호출 한도에 도달했습니다.')
            remaining=deadline-time.monotonic()
            if remaining<2: raise HTTPException(504,'검색 처리 시간 한도 도달')
            calls += 1
            return gql(q,t,read_timeout=min(25 if 'allItems(' in q else 12,max(1,int(remaining)-1)))
        def listing(n,cursor=None):
            args=f'first: {n}, status: available, minPrice: {s.minimum}, maxPrice: {s.maximum}, search: {json.dumps(s.keyword,ensure_ascii=False)}'
            if cursor: args+=', after: '+json.dumps(cursor)
            return read('query { allItems('+args+') { pageInfo { hasNextPage endCursor } edges { node { '+basic_fields+' } } } }')['allItems']
        cursor=None
        fetched=0
        page_size=min(10,budget)
        # Reserve calls for detail verification. Duplicate rows consume quota too.
        while fetched < budget and calls < min(5,CALL_LIMIT-target):
            n=min(page_size,budget-fetched)
            try:
                d=listing(n,cursor)
            except HTTPException as e:
                if e.status_code==504 and not raw_items and page_size>1 and deadline-time.monotonic()>3:
                    page_size=5 if page_size>5 else 1
                    continue
                if not raw_items: raise HTTPException(e.status_code,"상품 목록 조회 · "+str(e.detail),headers=e.headers) from e
                warnings.append(str(e.detail));partial=True;break
            edges=(d.get('edges') or [])[:n]
            fetched+=len(edges)
            for edge in edges:
                raw=normalize_images(edge['node'])
                if raw.get('key'):
                    raw_items[raw['key']]=raw
                    remember(raw)
            info=d.get('pageInfo') or {}
            more=bool(info.get('hasNextPage'))
            if not more or fetched>=budget: break
            next_cursor=info.get('endCursor')
            if not next_cursor or next_cursor==cursor or not edges:
                partial=True;warnings.append('추가 상품을 불러오지 못했습니다.');break
            cursor=next_cursor
        inspected={}
        queue=[]
        for key,raw in raw_items.items():
            rec=recommendation(raw,s)
            issue=mismatch(raw,s.keyword)
            reasons=[]
            if issue: reasons.append(issue)
            if key in used: reasons.append('기등록/등록 시도')
            if not rec: reasons.append('가격·판매 조건 불일치')
            elif rec['estimated_profit']<0: reasons.append('공급사 지정가 기준 예상 손실')
            if raw.get('content') and 'options' in raw:
                x,rec2,why,ready=assess(raw,s)
                inspected[key]=dict(x or rec2 or raw,eligible=bool(ready and not reasons),reasons=reasons+why,excluded=bool(issue),checked=True)
                continue
            if rec and key not in used and rec['estimated_profit']>=0:
                queue.append(rec)
                reasons.append('상세 정보 미조회')
            inspected[key]=dict(rec or raw,eligible=False,reasons=reasons,excluded=bool(issue))
        verified=[x for x in inspected.values() if x['eligible']]
        checked_count=sum(bool(x.get('checked')) for x in inspected.values())
        goal=min(14,target+3) if s.local_ai else target
        for entry in sorted(queue,key=lambda v:(bool(mismatch(v,s.keyword)),cheap(v))):
            # If details changed cost, keep checking cheaper alternatives.
            if len(verified)>=goal and (mismatch(entry,s.keyword) or entry['cost']>=sorted(x['cost'] for x in verified)[goal-1]):
                break
            if calls>=CALL_LIMIT:
                if len(verified)<target:
                    partial=True;warnings.append('검색 호출 한도 도달')
                break
            key=entry['key']
            try:
                raw=read('query { item(key: '+json.dumps(key)+') { '+detail_fields+' } }')['item']
                if not isinstance(raw,dict) or raw.get('key')!=key: raise HTTPException(502,'상품 상세 응답 불일치')
                raw=normalize_images(raw)
            except HTTPException as e:
                warnings.append(key+' 상세 조회 · '+str(e.detail));partial=True
                if e.status_code==504 and deadline-time.monotonic()>3: continue
                break
            remember(raw)
            checked_count+=1
            issue=mismatch(raw,s.keyword)
            x,rec,reasons,ready=assess(raw,s)
            if not str(raw.get('content') or '').strip():
                reasons.append('상세 설명 없음')
                ready=False
            if issue: reasons.insert(0,issue)
            inspected[key]=dict(x or rec or raw,eligible=ready,reasons=reasons,excluded=False,checked=True)
            if ready and not issue: verified.append(inspected[key])
        # Display all distinct products, independently of publish eligibility.
        remaining=max(0,100-len(used))
        for key,x in inspected.items():
            issue=mismatch(x,s.keyword)
            rec=recommendation(x,s)
            x['blocked']=key in used or not rec
            x['eligible']=bool(x['eligible'] and remaining and not x['blocked'] and not issue)
            x['intent']=0 if not issue else (
                1 if issue in ('세트·묶음 구성','추가 구성 포함 가능','상품명 뒷부분의 품목 확인 필요')
                else 2)
            x['related']=bool(issue)
            x.pop('excluded',None)
            reasons=x['reasons']
            if not remaining: reasons.append('등록 한도 소진')
            if key in used and '기등록/등록 시도' not in reasons: reasons.append('기등록/등록 시도')
            if not rec and not reasons: reasons.append('판매 조건 확인 필요')
            if x.get('cost') is None:
                # Allow price comparison for related or unavailable products,
                # without inventing free shipping, profit or stock.
                x.update(cost=None,sale=None,estimated_profit=None,stock=None)
                try:
                    price=float(x['price'])
                    shipping=float(x['shippingFee'])
                    if price>0 and shipping>=0:
                        cost=math.ceil(price+shipping)
                        x.update(cost=cost,**quote(cost,float(x.get('fixedPrice') or 0),s.margin,s.fee))
                except (ValueError,TypeError,KeyError,OverflowError):
                    pass
            if x.get('sale') is None: reasons.append('가격 정보 부족')
            if x.get('estimated_profit') is not None and x['estimated_profit']<0 and not any('손실' in z for z in reasons):
                reasons.append('예상 손실')
            # No cutoffs. Match the item first, then prefer comparable,
            # non-loss offers at the lowest landed cost.
            x['rank']=[int(x['blocked']),x['intent'],int(not x.get('checked')),int(not x['eligible']),int(x.get('sale') is None),
                       int((x.get('estimated_profit') or 0)<0),x.get('cost') or 0,
                       int(not x['eligible'])]
        pool=sorted(inspected.values(),key=lambda x:(x['rank'],x['key']))
        rows=pool[:target]
        if len(rows)<target: warnings.append(f'중복 제거 후 상품 {len(rows)}개 · 요청 {target}개')
        common_warning=' / '.join(dict.fromkeys(warnings))
        review=sum(not x['eligible'] for x in rows)
        if review: warnings.append(f'추천 {len(rows)}개 중 등록 가능 {len(rows)-review}개 · 검토용 {review}개')
        plan=dict(quota=budget,fetched=fetched,calls=calls,call_limit=CALL_LIMIT,
                  related=sum(x['related'] for x in pool),checked=checked_count,
                  verified=sum(x['eligible'] for x in pool),strategy='rank_all_v15')
        extra=dict(pool=pool,pick_limit=target,search_warning=common_warning) if s.local_ai else {}
        return dict(**extra,plan=plan,pricing=dict(fee=s.fee,margin=s.margin,basis='estimate_not_market_price'),
                    items=rows,catalog=list(inspected.values()),scanned=len(pool),more=more,
                    reserved=len(used),remaining=remaining,warning=' / '.join(dict.fromkeys(warnings)),
                    requested=target,partial=partial,
                    image_hosts=sorted({urlparse(x['images'][0]).hostname for x in rows if x.get('images') and urlparse(x['images'][0]).hostname}))
    @r.post('/naver/status')
    def naver_status():
        data=naver('POST','/v1/products/search',json={'page':1,'size':1})
        return {'connected':True,'total':data.get('totalElements') if isinstance(data,dict) else None,'writes':os.getenv('OWNERCLAN_ENABLE_WRITES')=='1','persistent':persistent(),'guard':naver_guard()}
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
    @r.post('/inspect-key')
    def inspect_key(p:ProductKey):
        return check_item(Candidate(key=p.key,settings=Search(keyword=p.key)),by_key=True)

    @r.post('/recheck')
    def recheck(p:Candidate):
        return check_item(p,by_key=False)

    def check_item(p:Candidate, *, by_key):
        used=used_keys()
        if len(used)>=100: raise HTTPException(409,'등록 한도 소진')
        if p.key in used: raise HTTPException(409,'이미 등록 또는 시도한 상품입니다. 등록 기록을 확인하세요.')
        raw=gql('query { item(key: '+json.dumps(p.key)+') { '+FIELDS+' content } }',token())['item']
        if not isinstance(raw,dict) or raw.get('key')!=p.key: raise HTTPException(502,'상품 정보 불일치')
        raw=normalize_images(raw)
        if not str(raw.get('content') or '').strip():
            with snapshot_lock: snapshots.pop(p.key,None)
            raise HTTPException(409,str(raw.get('name') or p.key)+' · 상세 설명 없음')
        remember(raw)
        if not by_key:
            issue=mismatch(raw,p.settings.keyword)
            if issue: raise HTTPException(409,issue)
        x,rec,reasons,ready=assess(raw,p.settings)
        if not ready: raise HTTPException(409,str(raw.get('name') or p.key)+' · '+(' · '.join(reasons) or '판매 조건 미충족'))
        return dict(x,eligible=True,reasons=[])

    @r.post('/preview')
    def preview(p:Candidate):
        raw=gql('query { item(key: '+json.dumps(p.key)+') { key name content } }',token())['item']
        if not isinstance(raw,dict) or raw.get('key')!=p.key: raise HTTPException(502,'상품 상세 응답 불일치')
        detail=supplier_detail(raw.get('content'))
        return {'images':detail['images'],'omitted':detail['omitted'],'has_detail':bool(detail['html'].strip())}
    @r.post('/ocr-image')
    def ocr_image(p:ProductKey):
        images=supplier_detail(saved(p.key).get('content'))['images']
        if len(images)!=1: raise HTTPException(400,'단일 상세 이미지 상품만 자동 인식합니다.')
        im=photo(images[0])
        return {'jpeg':base64.b64encode(jpeg(im)).decode('ascii')}

    def automatic_metadata(x, answers=None, *, trial=False):
        answers=answers or {}
        def ask(stage, prompt, **details):
            raise HTTPException(409, {"ai_stage":stage,"prompt":prompt,**details})
        # Use live store policies, not invented seller contact/return details.
        listing=naver('POST','/v1/products/search',json={'page':1,'size':50})
        refs=[]
        for row in listing.get('contents',[]):
            no=row.get('originProductNo')
            if no: refs.append(no)
        if not refs: raise HTTPException(400,'기존 스토어 상품이 없어 배송·반품 정책을 자동 확인할 수 없습니다')
        cats=naver('GET','/v1/categories',params={})
        leaf=re.split(r'[>/›]',(x.get('category') or {}).get('fullName') or '')[-1].strip()
        matches=[c for c in cats if c.get('last') and leaf and compact(re.split(r'[>/›]',c.get('wholeCategoryName',''))[-1])==compact(leaf)]
        if len(matches)!=1:
            terms=set(words(x.get('name','')+' '+leaf))
            candidates=sorted((c for c in cats if c.get('last')),key=lambda c: -len(terms & set(words(c.get('wholeCategoryName','')))))[:40]
            choices={str(c['id']):c.get('wholeCategoryName','') for c in candidates}
            category=str(answers.get('category',''))
            if category not in choices:
                ask('category','상품에 가장 적합한 카테고리 ID 하나를 선택. JSON {"category":"ID"}만 반환. 상품: '+x['name']+' / '+leaf+' 후보: '+json.dumps(choices,ensure_ascii=False),choices=choices)
        else: category=str(matches[0]['id'])
        policy=None
        for no in refs[:15]:
            o=naver('GET','/v2/products/origin-products/'+str(no)).get('originProduct') or {}
            a=o.get('detailAttribute') or {}; d=o.get('deliveryInfo') or {}
            if d.get('claimDeliveryInfo') and a.get('afterServiceInfo',{}).get('afterServiceTelephoneNumber'):
                policy=(d,a['afterServiceInfo']); break
        if not policy: raise HTTPException(400,'스토어 배송/AS 정책 확인 실패')
        country=str(x.get('origin') or '').strip()
        if not country: raise HTTPException(400,'공급사 원산지 정보 없음')
        # Official direct-input code; preserve supplier wording verbatim.
        origin={'originAreaCode':'04','content':country}
        if country in ('국산','국내산','한국','대한민국'): origin={'originAreaCode':'00'}
        selected=next((c for c in cats if str(c.get('id'))==category),{})
        root=re.split(r'[>/›]',selected.get('wholeCategoryName',''))[0].strip()
        root_id=next((str(c['id']) for c in cats if c.get('wholeCategoryName')==root),None)
        schemas=naver('GET','/v1/products-for-provided-notice',params={'categoryId':root_id} if root_id else {})
        choices={v['productInfoProvidedNoticeType']:v for v in schemas if isinstance(v,dict) and v.get('productInfoProvidedNoticeType')}
        path=selected.get('wholeCategoryName') or leaf
        if not choices: raise HTTPException(400,'고시 유형 목록 없음 · '+path)
        kind=preferred_notice(choices,path) or answers.get('notice_type')
        if not isinstance(kind,str) or kind not in choices:
            labels={k:v.get('productInfoProvidedNoticeTypeName') or k for k,v in choices.items()}
            ask('notice_type','상품 분류에 맞는 유형 코드 하나만 JSON으로 반환. {"notice_type":"CODE"} 상품 분류: '+path+' / 공급사 분류: '+leaf+' / 상품명: '+x['name']+' / 후보: '+json.dumps(labels,ensure_ascii=False),choices=labels,path=path)
        parts=kind.lower().split('_'); field_key=parts[0]+''.join(t.title() for t in parts[1:])
        labels_by_key,unknown=notice_fields(choices[kind],kind)
        if unknown or not labels_by_key:
            single=naver('GET','/v1/products-for-provided-notice/'+kind)
            if isinstance(single,dict) and single.get('productInfoProvidedNoticeType',kind)==kind:
                alternate,bad=notice_fields(single,kind)
                if alternate and not bad and len(alternate)>=len(labels_by_key)+len(unknown):
                    labels_by_key,unknown=alternate,[]
        if unknown or not labels_by_key:
            raise HTTPException(400,'고시 항목 매핑 보류 · '+kind+' · '+(', '.join(unknown[:4]) or '응답에 항목 없음'))
        if 'releaseDateText' in labels_by_key:
            labels_by_key.pop('releaseDate',None)
        example={'productInfoProvidedNoticeType':kind,field_key:dict.fromkeys(labels_by_key,'')}
        # Do not copy another SKU's disclosures. Only extract explicitly labelled source values.
        source=html.unescape(re.sub(r'<[^>]+>','\n',str(x.get('content') or '')))
        aliases={'itemName':'품명','modelName':'모델명','material':'재질','component':'구성품','size':'크기','importDeclaration':'수입신고','releaseDateText':'출시연월','manufacturer':'제조자','producer':'제조국','warrantyPolicy':'품질 보증 기준','afterServiceDirector':'A/S 담당자 및 연락처'}
        known={'itemName':x.get('name'),'modelName':x.get('model'),'manufacturer':x.get('production'),'producer':x.get('production') if kind in ('FOOD','GENERAL_FOOD','DIET_FOOD') else x.get('origin'),'productName':x.get('name')}
        if kind=='FOOD':
            ocr=answers.get('ocr','')
            if not isinstance(ocr,str) or len(ocr)>30000: raise HTTPException(400,'OCR 텍스트 길이 오류')
            evidence=x if not ocr else dict(x,content=clean_detail(x.get('content'))+'<br>'+html.escape(ocr))
            # Include required fields even when the category response omits them.
            labels_by_key={'foodItem':'품목 또는 명칭','amount':'수량',**FOOD_REQUIRED,**labels_by_key}
            labels_by_key,food_values,source=food_data(evidence,labels_by_key)
            example[field_key]=dict.fromkeys(labels_by_key,'')
            aliases={}
            known.update(food_values)
            phone=service_phone(food_values.get('customerServicePhoneNumber')) or service_phone(os.getenv('OWNERCLAN_CUSTOMER_SERVICE_PHONE'))
            need_phone='customerServicePhoneNumber' in labels_by_key
            if need_phone and not phone and (trial or ocr or not supplier_detail(x.get('content'))['images']):
                def compare_products():
                    for no in list(dict.fromkeys(map(str,refs)))[:10]:
                        yield naver('GET','/v2/products/origin-products/'+no).get('originProduct') or {}
                phone=store_food_phone(category,compare_products())
            if need_phone:
                known['customerServicePhoneNumber']=phone
                if not phone and not trial and (ocr or 'ocr' in answers or not supplier_detail(x.get('content'))['images']):
                    raise HTTPException(409,'상담번호 자동 확인 불가 · 같은 카테고리 식품 고시 번호가 불일치하거나 2건 미만입니다. OWNERCLAN_CUSTOMER_SERVICE_PHONE 설정 가능')

            if trial and 'productComposition' in labels_by_key and food_values.get('amount') and x.get('name'):
                known['productComposition']=x['name'] if answers.get('ocr') else known.get('productComposition',x['name'])
        else:
            ocr=answers.get('ocr','')
            if not isinstance(ocr,str) or len(ocr)>30000: raise HTTPException(400,'OCR 텍스트 길이 오류')
            if ocr: source+='\n'+ocr
            extracted=labeled_values43(source,labels_by_key,aliases)
            for k,v in extracted.items():
                if not known.get(k): known[k]=v
        notice={'productInfoProvidedNoticeType':example['productInfoProvidedNoticeType']}
        missing=[]
        for key,fields in example.items():
            if not isinstance(fields,dict): continue
            values={}
            for field,old in fields.items():
                value=known.get(field)
                labels=[aliases.get(field),labels_by_key[field]]
                if value and isinstance(old,str): values[field]=str(value)
                elif field in ('returnCostReason','noRefundReason','qualityAssuranceStandard','compensationProcedure','troubleShootingContents') : values[field]='0'
                else: missing.append(field)
            notice[key]=values
        if missing:
            supplied=answers.get('notice',{})
            if not isinstance(supplied,dict): supplied={}
            unresolved=[]
            for key,fields in example.items():
                if not isinstance(fields,dict): continue
                for field in fields:
                    if field in notice[key]: continue
                    value=supplied.get(field)
                    # Require literal supplier evidence; never invent legal facts.
                    if isinstance(value,str) and value.strip() and len(value)<=500 and value.strip() in source:
                        notice[key][field]=value.strip()
                    else: unresolved.append(field)
            if unresolved and (not trial or kind!='FOOD'):
                field_details={f:labels_by_key[f] for f in unresolved}
                images=len(supplier_detail(x.get('content'))['images'])
                if images==1 and 'ocr' not in answers:
                    ask('ocr','상세 이미지 확인',fields=field_details)
                if not source.strip():
                    raise HTTPException(409,dict(ai_stage='notice',fields=field_details,prompt='',no_text=True,images=images))
                ask('notice','공급사 원문에서 각 필드의 실제 값을 그대로 추출. 없는 값은 빈 문자열. 추측 금지. JSON {"notice":{"필드명":"원문 값"}}만 반환. 필드: '+json.dumps(field_details,ensure_ascii=False)+' 원문: '+source[:10000],fields=field_details,images=images)
        sub=notice[field_key]
        if 'importDeclaration' in sub:
            declaration=compact(sub['importDeclaration'])
            if declaration in ('신고완료','수입신고완료','예','true'): sub['importDeclaration']=True
            elif declaration in ('해당없음','아니오','false'): sub['importDeclaration']=False
            else: raise HTTPException(400,'수입신고 여부 확인 필요')
        d,after=policy
        delivery={k:v for k,v in d.items() if k in ('deliveryAttributeType','deliveryType','deliveryCompany','claimDeliveryInfo')}
        delivery['deliveryFee']={'deliveryFeeType':'FREE'}
        return {'leafCategoryId':category,'deliveryInfo':delivery,'detailAttribute':{'afterServiceInfo':after,'minorPurchasable':not x['adultOnly'],'originAreaInfo':origin,'productInfoProvidedNotice':notice},'smartstoreChannelProduct':{'naverShoppingRegistration':True}}

    def publish_impl(p:Publish, *, check_only=False, trial=False):
        if not check_only and (not p.approved or os.getenv('OWNERCLAN_ENABLE_WRITES')!='1'): raise HTTPException(403,'실제 등록 비활성화 또는 승인 필요')
        # Validate durable storage before any upstream request.
        with ledger(not check_only) as (c,ph,table):
            if c.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]>=100: raise HTTPException(409,'누적 100개 제한')
            if c.execute(f'SELECT 1 FROM {table} WHERE key={ph}',(p.key,)).fetchone(): raise HTTPException(409,'이미 등록 또는 시도한 상품')
        raw=saved(p.key)
        if p.settings.keyword!=p.key:
            reason=mismatch(raw,p.settings.keyword)
            if reason: raise HTTPException(409,reason)
        if naver_guard():
            existing=naver('POST','/v1/products/search',json=dict(searchKeywordType='SELLER_CODE',sellerManagementCode='OC_'+p.key,page=1,size=1))
            if not isinstance(existing,dict) or type(existing.get('totalElements')) is not int or existing.get('totalElements')!=0 or existing.get('contents'):
                raise HTTPException(409,'네이버에 동일 코드 상품이 있거나 중복 확인이 불가능합니다. 판매자 관리코드 OC_'+p.key+' 확인 필요')
        if not isinstance(raw,dict) or raw.get('key')!=p.key: raise HTTPException(409,'상품 코드 불일치')
        x=eligible(raw,p.settings.minimum,p.settings.maximum,p.settings.margin,p.settings.fee)
        if not x or x['cost']!=p.expected_cost or x['sale']!=p.expected_sale: raise HTTPException(409,'저장된 상품의 판매 조건 또는 가격 불일치: 다시 검색 및 승인')
        if x.get('fixedPrice') and float(x['fixedPrice'])!=x['sale']: raise HTTPException(400,'소비자 준수 가격이 계산 판매가와 다릅니다. 가격 정책 확인 필요')
        m=p.metadata or automatic_metadata(x,p.ai_answers,trial=trial)
        if trial:
            n=m['detailAttribute']['productInfoProvidedNotice']
            if n.get('productInfoProvidedNoticeType')=='FOOD':
                fields=n['food']
                supplied=p.ai_answers.get('reviewed_food',{})
                if not isinstance(supplied,dict) or set(supplied)-set(FOOD_REQUIRED):
                    raise HTTPException(400,'식품 고시 항목 오류')
                for k,v in supplied.items():
                    if not isinstance(v,str) or not v.strip() or len(v)>500:
                        raise HTTPException(400,'식품 고시 값 오류')
                    fields[k]=v.strip()
                if not service_phone(fields.get('customerServicePhoneNumber')):
                    raise HTTPException(409,'상담번호 자동 확인 불가 · 등록 보류 · 스토어 공통 번호는 OWNERCLAN_CUSTOMER_SERVICE_PHONE에 한 번 설정할 수 있습니다.')
                missing=[label for k,label in FOOD_REQUIRED.items() if not str(fields.get(k) or '').strip()]
                if missing: raise HTTPException(409,'식품 고시 누락 · '+', '.join(missing)+' · 대시보드의 식품 등록 테스트를 이용하세요')
        if not all(k in m for k in ('leafCategoryId','deliveryInfo','detailAttribute','smartstoreChannelProduct')) or not x.get('content'): raise HTTPException(400,'검증된 필수 상품 정보 및 원본 상세 설명 필요')
        a=m['detailAttribute']; delivery=m['deliveryInfo']
        if not isinstance(m['smartstoreChannelProduct'],dict): raise HTTPException(400,'스마트스토어 채널 정보 오류')
        if not isinstance(a,dict) or not all(k in a for k in ('productInfoProvidedNotice','originAreaInfo','afterServiceInfo','minorPurchasable')): raise HTTPException(400,'고시/원산지/AS/미성년자 구매 정보 필요')
        if not all(isinstance(a.get(k),dict) and a[k] for k in ('productInfoProvidedNotice','originAreaInfo','afterServiceInfo')) or not isinstance(a.get('minorPurchasable'),bool): raise HTTPException(400,'상품별 고시·원산지·AS 및 미성년자 구매 가능 여부를 실제 정보로 작성하세요')
        if not isinstance(delivery,dict) or delivery.get('deliveryFee',{}).get('deliveryFeeType')!='FREE': raise HTTPException(400,'판매가는 공급 배송비 포함 기준: 무료 배송 정책을 확인하세요')
        if not trial and not p.metadata and p.ai_answers.get('ocr') and not check_only:
            if p.ai_answers.get('batch_auto') is True and a['productInfoProvidedNotice'].get('productInfoProvidedNoticeType')=='FOOD':
                food=a['productInfoProvidedNotice']['food']
                if not all(str(food.get(k) or '').strip() for k in FOOD_REQUIRED) or not service_phone(food.get('customerServicePhoneNumber')):
                    raise HTTPException(409,'식품 고시 미확인 · 자동 등록 보류')
            else:
                summary=json.dumps(a['productInfoProvidedNotice'],ensure_ascii=False,sort_keys=True)
                if p.ai_answers.get('review')!=summary:
                    raise HTTPException(409,dict(ai_stage='review',prompt=summary))
        category=str(m['leafCategoryId'])
        if not category.isdigit(): raise HTTPException(400,'네이버 카테고리 ID 확인 필요')
        cat=naver('GET','/v1/categories/'+category)
        if not cat.get('last'): raise HTTPException(400,'최하위 네이버 카테고리 필요')
        if set(cat.get('exceptionalCategories') or []) & {'ADULT','CHILD_CERTIFICATION','KC_CERTIFICATION','CHEMICAL_CERTIFICATION','SAFE_CRITERION','ALCOHOL','TRADITIONAL_ALCOHOL'}: raise HTTPException(400,'초기 버전은 특별 인증/규제 카테고리를 제외합니다')
        # Prevent unsupported option payloads from being copied into a single-SKU listing.
        if a.get('optionInfo'): raise HTTPException(400,'단일 상품만 지원: 옵션 정보 제거 필요')
        detail=supplier_detail(x['content'])
        if not detail['html'].strip() or detail['omitted']:
            raise HTTPException(400,'공급사 상세 설명 또는 이미지 주소 확인 필요: 누락된 이미지가 있는 상품은 등록하지 않습니다.')
        validate_food_notice(a['productInfoProvidedNotice'])
        original=photo(x['images'][0])
        # Reserve before external writes, retain ambiguous attempts for manual reconciliation.
        def upload(filename,picture):
            d=naver('POST','/v1/product-images/upload',files={'imageFiles':(filename,jpeg(picture),'image/jpeg')})
            urls=[im['url'] for im in d.get('images',[])]
            if len(urls)!=1 or not urls[0].startswith('https://'): raise HTTPException(502,'네이버 이미지 업로드 응답 오류: 등록 기록 확인 필요')
            return urls[0]
        image='https://example.invalid/preview.jpg' if check_only else upload('product.jpg',original)
        a=dict(a); a['sellerCodeInfo']={'sellerManagementCode':'OC_'+p.key}
        content=detail['html']
        unit=fish_unit(x['name'],a['productInfoProvidedNotice'])
        if unit and 'unitCapacity' not in a: a['unitCapacity']=unit
        payload={'originProduct':{'statusType':'SALE','saleType':'NEW','leafCategoryId':category,'name':x['name'],'detailContent':content,'images':{'representativeImage':{'url':image}},'salePrice':x['sale'],'stockQuantity':x['stock'],'deliveryInfo':delivery,'detailAttribute':a},'smartstoreChannelProduct':dict(m['smartstoreChannelProduct'],channelProductDisplayStatusType='ON')}
        if check_only:
            json.dumps(payload,allow_nan=False)
            notice=a['productInfoProvidedNotice']
            return dict(mode='preflight',created=False,key=p.key,category=category,
                noticeType=notice.get('productInfoProvidedNoticeType'),originCode=a['originAreaInfo'].get('originAreaCode'),
                sale=x['sale'],stock=x['stock'],jpegBytes=len(jpeg(original)),detailImages=len(detail['images']),
                duplicateCheck='ledger+naver' if naver_guard() else 'ledger',
                writesConfigured=os.getenv('OWNERCLAN_ENABLE_WRITES')=='1' and (persistent() or naver_guard()))
        if trial:
            # Only the dedicated single-product route may send incomplete disclosures.
            start=(datetime.now(timezone(timedelta(hours=9)))+timedelta(days=7)).replace(minute=0,second=0,microsecond=0)
            payload['originProduct'].update(stockQuantity=1,saleStartDate=start.isoformat(),saleEndDate=(start+timedelta(days=1)).isoformat())
            payload['smartstoreChannelProduct']={'channelProductDisplayStatusType':'SUSPENSION','naverShoppingRegistration':False}
        reserve(p.key)
        try:
            result=naver('POST','/v2/products',json=payload)
        except HTTPException as e:
            # Explicit upstream validation rejection means no product was created.
            if re.match(r'네이버 POST /v2/products HTTP (400|401|403|422|429)\b',str(e.detail)):
                with ledger(True) as (c,ph,table):
                    c.execute(f'DELETE FROM {table} WHERE key={ph} AND state={ph}',(p.key,'pending'))
                if trial:
                    raise HTTPException(400,'네이버 등록 거절 · 상품 미생성 · '+str(e.detail)) from e
            else:
                with ledger(True) as (c,ph,table):
                    c.execute(f'UPDATE {table} SET result={ph} WHERE key={ph}',(json.dumps({'error':str(e.detail)},ensure_ascii=False),p.key))
            raise
        if not trial:
            complete(p.key,result)
            return result
        no=str(result.get('originProductNo') or '') if isinstance(result,dict) else ''
        report=dict(key=p.key,sellerCode='OC_'+p.key,state='UNKNOWN')
        if not re.fullmatch('[1-9][0-9]*',no): return report
        report.update(originProductNo=no,smartstoreChannelProductNo=str(result.get('smartstoreChannelProductNo') or ''),state='CREATED_UNVERIFIED')
        report['requestedStart']=start.isoformat()
        # No retries of the create POST. Only suspend the product just created.
        for attempt in range(2):
            try:
                naver('PUT','/v1/products/origin-products/'+no+'/change-status',json={'statusType':'SUSPENSION'})
                break
            except HTTPException as exc:
                if not attempt and exc.status_code==429:
                    wait=retry_delay((exc.headers or {}).get('Retry-After'))
                    if wait<=12:
                        time.sleep(wait+1)
                        continue
                report['suspendError']=str(exc.detail)
                break
        try:
            complete(p.key,result)
        except Exception:
            report['ledgerError']='등록 이력 저장 실패 · 재등록 금지'
        try:
            data=naver('GET','/v2/products/origin-products/'+no,_fresh=True)
            origin=data['originProduct']
            channel=data.get('smartstoreChannelProduct') or {}
            code=origin['detailAttribute']['sellerCodeInfo']['sellerManagementCode']
            report.update(stock=origin.get('stockQuantity'),status=origin.get('statusType'),
                          display=channel.get('channelProductDisplayStatusType'),returnedCode=code)
            if code==report['sellerCode'] and report['stock']==1 and report['status']=='SUSPENSION' and report['display']=='SUSPENSION':
                report['state']='CREATED_VERIFIED'
        except HTTPException as e: report['lookupError']=str(e.detail)
        except (TypeError,KeyError,AttributeError): report['lookupError']='조회 응답 필드 누락'
        return report

    @r.post('/food-draft')
    def food_draft(p:FoodDraft):
        x=saved(p.key)
        m=automatic_metadata(x,{'ocr':p.ocr},trial=True)
        a=m['detailAttribute']
        n=a['productInfoProvidedNotice']
        if n.get('productInfoProvidedNoticeType')!='FOOD':
            raise HTTPException(400,'이 테스트는 농수산물 FOOD 유형 전용입니다.')
        values={k:n['food'].get(k,'') for k in FOOD_REQUIRED}
        origins={k:'상품명' if k=='productComposition' and v==x['name'] else '상세 설명 또는 이미지' for k,v in values.items() if v}
        origins['customerServicePhoneNumber']='공급사 또는 스토어 고시에서 확인' if values['customerServicePhoneNumber'] else '공통 상담번호 미확인'
        # Suggest only unambiguous labelled measurements. Require review before posting.
        for k,pattern in [('weight',r'(?:중량|내용량|무게)\s*[:：|]?\s*(\d+(?:[.,]\d+)?\s*(?:kg|g|㎏|그램))'),('size',r'(?:크기|사이즈)\s*[:：|]?\s*(\d+(?:[.]\d+)?(?:\s*[~×x-]\s*\d+)?\s*(?:cm|mm|㎝))')]:
            hits=set(re.findall(pattern,p.ocr,re.I))
            if not values[k] and len(hits)==1:
                values[k]=hits.pop()
                origins[k]='이미지 인식 후보'
        return dict(values=values,labels=FOOD_REQUIRED,origins=origins)

    @r.post('/trial-register')
    def trial_register(p:Publish):
        if p.ai_answers.get('trial_stock_one') is not True:
            raise HTTPException(400,'재고 1개 테스트 승인 필요 · v39로 실행하세요')
        if p.metadata or set(p.ai_answers)-{'reviewed_food','trial_stock_one','ocr'} or not p.approved or p.settings.limit!=1 or p.settings.keyword!=p.key:
            raise HTTPException(400,'단일 상품코드로 테스트 등록 승인 필요')
        return publish_impl(p,trial=True)

    @r.post('/preflight')
    def preflight(p:Publish):
        if p.approved:
            raise HTTPException(400,'사전 점검에는 판매 승인을 보낼 수 없습니다.')
        return publish_impl(p,check_only=True)

    @r.post('/publish')
    def publish(p:Publish):
        try:
            return publish_impl(p)
        except HTTPException as e:
            detail=e.detail
            if isinstance(detail,dict) and detail.get('ai_stage'):
                print(f'[PUBLISH AI] {p.key} stage={detail["ai_stage"]}',flush=True)
            else:
                print(f'[PUBLISH FAILED] {p.key} HTTP {e.status_code}: {str(detail)[:2500]}',flush=True)
            raise
        except Exception as e:
            print(f'[PUBLISH INTERNAL] {p.key} {type(e).__name__}',flush=True)
            raise
    @r.post('/publish/batch')
    def publish_batch(batch:BatchPublish):
        if os.getenv('OWNERCLAN_ENABLE_WRITES')!='1' or not all(p.approved for p in batch.items):
            raise HTTPException(403,'실제 등록 활성화 및 전체 승인 필요')
        if len({p.key for p in batch.items})!=len(batch.items):
            raise HTTPException(400,'중복 상품 선택')
        results=[]
        for p in batch.items:
            try:
                result=publish(p)
                results.append({'key':p.key,'ok':True,'result':result})
            except HTTPException as e:
                results.append({'key':p.key,'ok':False,'error':str(e.detail),'status':e.status_code})
            except Exception:
                results.append({'key':p.key,'ok':False,'error':'내부 오류: 등록 기록 확인 후 재시도','status':500})
        return {'items':results,'success':sum(x['ok'] for x in results),'failed':sum(not x['ok'] for x in results)}
    combined=APIRouter()
    from fastapi.responses import FileResponse
    @combined.get('/ownerclan/auto44',include_in_schema=False)
    def auto44(): return {'version':44}
    @combined.get('/ownerclan/auto43',include_in_schema=False)
    def auto43(): return {'version':43}
    @combined.get('/ownerclan/auto39',include_in_schema=False)
    def auto39(): return {'version':39}
    @combined.get('/ownerclan/auto38',include_in_schema=False)
    def auto38(): return {'version':38}
    @combined.get('/ownerclan/auto37',include_in_schema=False)
    def auto37(): return {'version':37}

    @combined.get('/ownerclan/engine-v14.js',include_in_schema=False)
    def model_worker():
        return FileResponse(Path(__file__).with_name('engine-v14.js'),media_type='text/javascript')
    @combined.get('/ownerclan/webllm-0289.js',include_in_schema=False)
    def model_runtime():
        return FileResponse(Path(__file__).with_name('webllm-0289.js'),media_type='text/javascript')
    def asset(name,mime):
        def serve_asset():
            return FileResponse(Path(__file__).parent / name,media_type=mime)
        combined.add_api_route('/ownerclan/'+name,serve_asset,methods=['GET'],include_in_schema=False)
    for filename in ['cpu-v14.js','transformers-v14.js','ort-wasm-simd-threaded.jsep.mjs']:
        asset(filename,'text/javascript')
    asset('ort-wasm-simd-threaded.jsep.wasm','application/wasm')
    asset('trial33.html','text/html')
    asset('ocr31/korean.js','text/javascript')
    asset('engine-v25.js','text/javascript')
    asset('cpu-v25.js','text/javascript')
    combined.include_router(auth_router)
    combined.include_router(r)
    return combined
