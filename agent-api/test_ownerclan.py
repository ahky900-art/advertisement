"""Offline tests: no external API calls or actual listings."""
import os, tempfile, unittest, re
from pathlib import Path
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image
import ownerclan as oc
from ownerclan_auth import require_admin

SETTINGS=dict(keyword='장갑',minimum=1000,maximum=50000,limit=3,scan_limit=30,margin=20,fee=6)
def item(i,price=3000,**kw):
    return dict(key=f'W{i:06}',name=f'상품 {i}',price=price,fixedPrice=0,shippingFee=1000,status='available',adultOnly=False,returnable=True,openmarketSellable=True,images=['https://supplier.example/photo.jpg'],options=[dict(price=price,quantity=20,optionAttributes=[])],category={'fullName':'생활 > 장갑'},production='제조사',origin='한국',content='<p>원본 설명</p>',**kw)

class OfflineTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(dir=Path(__file__).parent); self.addCleanup(self.tmp.cleanup)
        self.env=patch.dict(os.environ,{'OWNERCLAN_DB_PATH':str(Path(self.tmp.name)/'ledger.db'),'OWNERCLAN_PERSISTENT_DISK':'1','OWNERCLAN_DATABASE_URL':'','OWNERCLAN_ENABLE_WRITES':'1','OWNERCLAN_IMAGE_HOSTS':'supplier.example'}); self.env.start();self.addCleanup(self.env.stop)
        self.app=FastAPI(); self.app.include_router(oc.make_router(lambda:'fake','https://naver.example/external'));self.app.dependency_overrides[require_admin]=lambda:None
        self.client=TestClient(self.app)
        self.token=patch.object(oc,'token',return_value='fake');self.token.start();self.addCleanup(self.token.stop)
    def test_search_ranks_all_30(self):
        items=[item(i,5000-i*100) for i in range(30)]
        page={'allItems':{'edges':[{'node':x} for x in items],'pageInfo':{'hasNextPage':True,'endCursor':'next'}}}
        with patch.object(oc,'gql',side_effect=[page]+[{'item':x} for x in items[-1:-4:-1]]) as g:
            res=self.client.post('/ownerclan/search',json=SETTINGS)
        self.assertEqual(res.status_code,200,res.text);d=res.json()
        self.assertEqual(d['scanned'],30);self.assertEqual(g.call_count,4)
        self.assertIn('status: available',g.call_args_list[0].args[0])
        self.assertNotIn('options',g.call_args_list[0].args[0])
        self.assertEqual(len(d['catalog']),30)
        self.assertEqual([x['key'] for x in d['items']],['W000029','W000028','W000027'])
        self.assertEqual(sum(x['eligible'] for x in d['catalog']),3)
    def test_excluded_visible(self):
        x=item(1); x['options'][0]['quantity']=0
        with patch.object(oc,'gql',side_effect=[{'allItems':{'edges':[{'node':x}],'pageInfo':{'hasNextPage':False}}},{'item':x}]):
            d=self.client.post('/ownerclan/search',json=SETTINGS).json()
        self.assertEqual(d['items'],[])
        self.assertFalse(d['catalog'][0]['eligible'])
    def test_unknown_is_review_only(self):
        x=item(1); x['options'][0]['quantity']=None
        with patch.object(oc,'gql',side_effect=[{'allItems':{'edges':[{'node':x}],'pageInfo':{'hasNextPage':False}}},{'item':x}]):
            d=self.client.post('/ownerclan/search',json=SETTINGS).json()
        self.assertEqual(len(d['items']),1)
        self.assertFalse(d['items'][0]['eligible'])
        self.assertIsNone(d['items'][0]['stock'])
    def test_timeout_fallback_and_partial(self):
        x=item(1)
        basic={k:x[k] for k in ('key','name','price','shippingFee','status','images')}
        page={'allItems':{'edges':[{'node':basic}],'pageInfo':{'hasNextPage':False}}}
        with patch.object(oc,'gql',side_effect=[oc.HTTPException(504,'timeout'),page,oc.HTTPException(429,'rate limit')]) as g:
            r=self.client.post('/ownerclan/search',json=SETTINGS)
        self.assertEqual(r.status_code,200,r.text);d=r.json()
        self.assertIn('first: 10',g.call_args_list[1].args[0])
        self.assertTrue(d['partial']);self.assertEqual(d['scanned'],1)
        self.assertFalse(d['items'][0]['eligible'])
        self.assertIn('rate limit',d['warning'])
    def test_http_image(self):
        x=item(1); x['images']=['http://cdn.ownerclan.com/example.jpg']
        self.assertEqual(oc.eligible(x,1000,50000,20,6)['images'],['https://cdn.ownerclan.com/example.jpg'])
    def test_ledger_and_cap(self):
        oc.reserve('W1');self.assertIn('W1',oc.used_keys());
        with self.assertRaises(oc.HTTPException):oc.reserve('W1')
        with oc.ledger(True) as (c,ph,table):c.executemany('INSERT INTO registrations (key,state) VALUES (?,?)',[(f'X{i}','pending') for i in range(99)])
        with self.assertRaises(oc.HTTPException):oc.reserve('W2')
    def test_banner(self):
        image=oc.banner(Image.new('RGB',(200,100),'red'),9900);self.assertEqual(image.size,(1000,1000));self.assertTrue(oc.jpeg(image).startswith(b'\xff\xd8'))
    def test_publish_payload(self):
        x=item(1); y=oc.eligible(x,1000,50000,20,6)
        metadata={'leafCategoryId':'12345678','deliveryInfo':{'deliveryFee':{'deliveryFeeType':'FREE'}},'detailAttribute':{'productInfoProvidedNotice':{'productInfoProvidedNoticeType':'ETC'},'originAreaInfo':{'originAreaCode':'00'},'afterServiceInfo':{'afterServiceTelephoneNumber':'000-0000-0000'},'minorPurchasable':True},'smartstoreChannelProduct':{'naverShoppingRegistration':True}}
        req=dict(key=x['key'],settings=SETTINGS,approved=True,expected_cost=y['cost'],expected_sale=y['sale'],metadata=metadata)
        class Resp:
            ok=True
            def __init__(self,d):self.d=d
            def json(self):return self.d
        results=[Resp({'last':True}),Resp({'images':[{'url':'https://naver.example/original.jpg'}]}),Resp({'images':[{'url':'https://naver.example/promo.jpg'}]}),Resp({'originProductNo':123,'smartstoreChannelProductNo':456})]
        with patch.object(oc,'gql',return_value={'item':x}),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200),'red')),patch.object(oc.requests,'request',side_effect=results) as calls:
            res=self.client.post('/ownerclan/publish',json=req)
        self.assertEqual(res.status_code,200,res.text);self.assertEqual(calls.call_count,4)
        payload=calls.call_args.kwargs['json']['originProduct']; self.assertEqual(payload['images']['representativeImage']['url'],'https://naver.example/original.jpg');self.assertIn('https://naver.example/promo.jpg',payload['detailContent']);self.assertIn('원본 설명',payload['detailContent']);self.assertIn(x['key'],oc.used_keys())
    def test_write_disabled(self):
        with patch.dict(os.environ,{'OWNERCLAN_ENABLE_WRITES':'0'}):
            r=self.client.post('/ownerclan/publish',json=dict(key='W1',settings=SETTINGS,approved=True,expected_cost=1,expected_sale=2,metadata={}))
        self.assertEqual(r.status_code,403)
    def test_rate_limit(self):
        class Resp:
            status_code=200
            ok=True
            def json(self):return {'errors':[{'message':'Too many requests.'}]}
        with patch.object(oc,'_next_call',0),patch.object(oc.requests,'post',return_value=Resp(),create=True) as post:
            for _ in range(2):
                with self.assertRaises(oc.HTTPException) as e:oc.gql('q','t')
                self.assertEqual(e.exception.status_code,429)
            self.assertEqual(post.call_count,1)
    def test_timeout(self):
        with patch.object(oc.requests,'post',side_effect=oc.requests.Timeout):
            with self.assertRaises(oc.HTTPException) as e:oc.gql('q','t')
        self.assertEqual(e.exception.status_code,504)
if __name__=='__main__':unittest.main()
