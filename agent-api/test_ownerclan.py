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
        with patch.object(oc,'gql',side_effect=[page]+[{'item':x} for x in items[:3]]) as g:
            res=self.client.post('/ownerclan/search',json=SETTINGS)
        self.assertEqual(res.status_code,200,res.text);d=res.json()
        self.assertEqual(d['scanned'],30);self.assertEqual(g.call_count,4)
        self.assertIn('status: available',g.call_args_list[0].args[0])
        self.assertNotIn('options',g.call_args_list[0].args[0])
        self.assertEqual(len(d['catalog']),30)
        self.assertEqual([x['key'] for x in d['items']],['W000000','W000001','W000002'])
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
    def test_supplier_details(self):
        content='<div>원본 설명<img src="http://supplier.example/a.jpg"><img src="data:image/png;base64,eA==" data-src="//supplier.example/b.jpg" onerror="alert(1)"><script>alert(2)</script><img src="http://127.0.0.1/x"></div>'
        d=oc.supplier_detail(content)
        self.assertEqual(d['images'],['https://supplier.example/a.jpg','https://supplier.example/b.jpg'])
        self.assertEqual(d['omitted'],1)
        self.assertNotIn('alert',d['html'])
        self.assertIn('원본 설명',d['html'])
    def test_preview_uses_detail_not_thumbnail(self):
        x=item(1); x['content']='<img src="https://supplier.example/detail.jpg">'
        req=dict(key=x['key'],settings=SETTINGS,expected_cost=4000,expected_sale=5000,metadata={})
        with patch.object(oc,'gql',return_value={'item':x}),patch.object(oc,'photo') as photo:
            response=self.client.post('/ownerclan/preview',json=req)
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual(response.json()['images'],['https://supplier.example/detail.jpg'])
        photo.assert_not_called()
    def test_publish_payload(self):
        x=item(1); x['content']='<p>원본 설명</p><img src="https://supplier.example/detail.jpg">'; y=oc.eligible(x,1000,50000,20,6)
        metadata={'leafCategoryId':'12345678','deliveryInfo':{'deliveryFee':{'deliveryFeeType':'FREE'}},'detailAttribute':{'productInfoProvidedNotice':{'productInfoProvidedNoticeType':'ETC'},'originAreaInfo':{'originAreaCode':'00'},'afterServiceInfo':{'afterServiceTelephoneNumber':'000-0000-0000'},'minorPurchasable':True},'smartstoreChannelProduct':{'naverShoppingRegistration':True}}
        req=dict(key=x['key'],settings=SETTINGS,approved=True,expected_cost=y['cost'],expected_sale=y['sale'],metadata=metadata)
        class Resp:
            ok=True
            def __init__(self,d):self.d=d
            def json(self):return self.d
        results=[Resp({'last':True}),Resp({'images':[{'url':'https://naver.example/original.jpg'}]}),Resp({'originProductNo':123,'smartstoreChannelProductNo':456})]
        with patch.object(oc,'gql',return_value={'item':x}),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200),'red')),patch.object(oc.requests,'request',side_effect=results) as calls:
            res=self.client.post('/ownerclan/publish',json=req)
        self.assertEqual(res.status_code,200,res.text);self.assertEqual(calls.call_count,3)
        payload=calls.call_args.kwargs['json']['originProduct']; self.assertEqual(payload['images']['representativeImage']['url'],'https://naver.example/original.jpg');self.assertIn('https://supplier.example/detail.jpg',payload['detailContent']);self.assertIn('원본 설명',payload['detailContent']);self.assertIn(x['key'],oc.used_keys())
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
    def auto_search(self,items,invalid=False,**options):
        by_key={x['key']:x for x in items}
        def answer(q,*args,**kw):
            if 'allItems(' in q:
                n=int(re.search(r'first: (\d+)',q)[1])
                return {'allItems':dict(edges=[dict(node=x) for x in items[:n]],pageInfo=dict(hasNextPage=True,endCursor='next'))}
            x=by_key[re.search(r'item\(key: "([^"]+)"',q)[1]]
            return {'item':dict(x,returnable=False) if invalid else x}
        with patch.object(oc,'gql',side_effect=answer) as g:
            r=self.client.post('/ownerclan/search',json=dict(keyword='장갑',**options))
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()['plan']['calls'],g.call_count)
        return r.json()

    def test_auto_prices(self):
        d=self.auto_search([item(i,60000+1000*i) for i in range(40)],limit=5)
        self.assertEqual(d['scanned'],30)
        self.assertEqual(len(d['items']),5)
        self.assertEqual(len(set(d['plan']['trace'][:3])),3)
        self.assertTrue(all(x['eligible'] for x in d['items']))

    def test_auto_hard_limit(self):
        d=self.auto_search([item(i) for i in range(50)],invalid=True,limit=10,scan_limit=50)
        self.assertEqual(d['plan']['calls'],15)
        self.assertEqual(d['plan']['fetched'],30)
        self.assertTrue(d['partial'])
        self.assertFalse(any(x['eligible'] for x in d['items']))

    def test_auto_duplicates(self):
        d=self.auto_search([item(1)]*30,limit=10,scan_limit=5)
        self.assertEqual(d['scanned'],1)
        self.assertEqual(d['plan']['fetched'],5)
        self.assertEqual(len(d['items']),1)

    def test_feedback_changes_band(self):
        candidates=[dict(price=1000+i,name='장갑',cost=1000+i,estimated_profit=100) for i in range(12)]
        for passed in (0,1,2):
            e=oc.PriceExplorer(candidates,'장갑')
            for _ in range(3):
                e.next_item()
                e.observe(e.current==passed)
            e.next_item()
            self.assertEqual(e.current,passed)

if __name__=='__main__':unittest.main()
