"""Isolated Render app: never exposes legacy, unauthenticated dashboard routes."""
import os, time, base64, threading
import bcrypt, requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import RedirectResponse
from ownerclan import make_router

COMMERCE='https://api.commerce.naver.com/external'
_cache={'token':'','expires':0}
_lock=threading.Lock()

def commerce_token():
    with _lock:
        if _cache['token'] and _cache['expires']>time.time()+90: return _cache['token']
        client=os.getenv('NAVER_COMMERCE_CLIENT_ID','').strip()
        secret=os.getenv('NAVER_COMMERCE_CLIENT_SECRET','').strip()
        kind=os.getenv('NAVER_COMMERCE_TOKEN_TYPE','SELLER').strip().upper()
        account=os.getenv('NAVER_COMMERCE_ACCOUNT_ID','').strip()
        if not client or not secret or kind not in ('SELF','SELLER') or (kind=='SELLER' and not account):
            raise RuntimeError('Naver credentials missing')
        timestamp=str(int(time.time()*1000))
        signature=base64.b64encode(bcrypt.hashpw(f'{client}_{timestamp}'.encode(),secret.encode())).decode()
        data={'client_id':client,'timestamp':timestamp,'client_secret_sign':signature,'grant_type':'client_credentials','type':kind}
        if kind=='SELLER':data['account_id']=account
        r=requests.post(COMMERCE+'/v1/oauth2/token',data=data,timeout=(5,20))
        r.raise_for_status(); d=r.json()
        _cache.update(token=d['access_token'],expires=time.time()+int(d.get('expires_in',10800)))
        return _cache['token']

app=FastAPI(title='Ownerclan Sales Agent',docs_url=None,redoc_url=None,openapi_url=None)
app.include_router(make_router(commerce_token,COMMERCE))
@app.get('/')
def root():return RedirectResponse('/ownerclan/ui')
@app.get('/health')
def health():return {'ok':True,'version':'ownerclan-batch-v3'}
import requests

try:
    ip = requests.get("https://api.ipify.org", timeout=5)
    ip.raise_for_status()
    print("[RENDER OUTBOUND IP]", ip.text.strip(), flush=True)
except Exception:
    print("[RENDER OUTBOUND IP] Lookup failed", flush=True)
