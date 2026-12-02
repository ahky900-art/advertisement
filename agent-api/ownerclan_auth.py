"""Same-origin administrator UI; password hash and signing secret stay server-side."""
import os, time, secrets, hmac, hashlib, base64, threading
from pathlib import Path
import bcrypt
from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import HTMLResponse, RedirectResponse
from pydantic import BaseModel, Field

auth_router=APIRouter()
COOKIE='__Host-ownerclan_session'
TTL=3600
_attempts=[]
_lock=threading.Lock()

def config():
    return (os.getenv('OWNERCLAN_ADMIN_ID',''),os.getenv('OWNERCLAN_ADMIN_PASSWORD_HASH',''),os.getenv('OWNERCLAN_SESSION_SECRET',''))

def sign(value, key):
    return hmac.new(key.encode(),value.encode(),hashlib.sha256).hexdigest()

def session_valid(request):
    user,pw,key=config()
    if not user or not pw or len(key)<32: return False
    try:
        value,signature=request.cookies.get(COOKIE,'').rsplit('.',1)
        expiry,nonce=value.split(':',1)
        return int(expiry)>time.time() and hmac.compare_digest(signature,sign(value,key+':'+pw+':'+user))
    except (ValueError,TypeError): return False

def same_origin(request):
    # Non-simple custom header + same-origin check prevents cross-site form requests.
    expected=os.getenv('OWNERCLAN_PUBLIC_ORIGIN','https://ownerclan-sales-agent.onrender.com').rstrip('/')
    if request.headers.get('origin')!=expected or request.headers.get('x-ownerclan-request')!='1':
        raise HTTPException(403,'허용되지 않은 요청 출처')

def require_admin(request:Request):
    same_origin(request)
    if not session_valid(request): raise HTTPException(401,'관리자 로그인 필요')

class Login(BaseModel):
    username:str=Field(min_length=1,max_length=100)
    password:str=Field(min_length=1,max_length=200)

@auth_router.get('/ownerclan/ui',response_class=HTMLResponse,include_in_schema=False)
def ui():
    return HTMLResponse(Path(__file__).with_name('ownerclan_ui.html').read_text(encoding='utf-8'),headers={'Cache-Control':'no-store','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"})

@auth_router.get('/ownerclan/session')
def session(request:Request,response:Response):
    response.headers['Cache-Control']='no-store'
    return {'authenticated':session_valid(request)}

@auth_router.post('/ownerclan/login')
def login(data:Login,request:Request,response:Response):
    same_origin(request)
    user,pw,key=config()
    if not user or not pw or len(key)<32: raise HTTPException(503,'Render 관리자 환경변수 설정 필요')
    now=time.time()
    with _lock:
        _attempts[:]=[t for t in _attempts if t>now-60]
        if len(_attempts)>=10: raise HTTPException(429,'로그인 시도 제한: 1분 후 다시 시도')
        _attempts.append(now)
    try:
        raw=data.password.encode('utf-8')
        ok=len(raw)<=72 and bcrypt.checkpw(raw,pw.encode())
    except ValueError: ok=False
    if not (ok and hmac.compare_digest(data.username.encode(),user.encode())): raise HTTPException(401,'아이디 또는 비밀번호가 올바르지 않습니다')
    value=f'{int(now)+TTL}:{secrets.token_urlsafe(24)}'
    response.set_cookie(COOKIE,value+'.'+sign(value,key+':'+pw+':'+user),max_age=TTL,secure=True,httponly=True,samesite='strict',path='/')
    response.headers['Cache-Control']='no-store'
    return {'ok':True}

@auth_router.post('/ownerclan/logout')
def logout(request:Request,response:Response):
    same_origin(request)
    response.delete_cookie(COOKIE,path='/',secure=True,httponly=True,samesite='strict')
    return {'ok':True}
