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
    return dict(key=f'W{i:06}',name=f'장갑 {i}',price=price,fixedPrice=0,shippingFee=1000,status='available',adultOnly=False,returnable=True,openmarketSellable=True,images=['https://supplier.example/photo.jpg'],options=[dict(price=price,quantity=20,optionAttributes=[])],category={'fullName':'생활 > 장갑'},production='제조사',origin='한국',content='<p>원본 설명</p>',**kw)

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
        with patch.object(oc,'gql',side_effect=[page]+[{'item':x} for x in items[:-4:-1]]) as g:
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
        self.assertEqual(len(d['items']),1);self.assertFalse(d['items'][0]['eligible'])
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
        with patch.object(oc,'gql',return_value={'item':x}):
            self.assertEqual(self.client.post('/ownerclan/recheck',json=req).status_code,200)
        class Resp:
            ok=True
            def __init__(self,d):self.d=d
            def json(self):return self.d
        results=[Resp({'last':True}),Resp({'images':[{'url':'https://naver.example/original.jpg'}]}),Resp({'originProductNo':123,'smartstoreChannelProductNo':456})]
        with patch.object(oc,'gql',side_effect=AssertionError('publish must not call Ownerclan')),patch.object(oc,'token',side_effect=AssertionError('publish must not authenticate')),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200),'red')),patch.object(oc.requests,'request',side_effect=results) as calls:
            res=self.client.post('/ownerclan/publish',json=req)
        self.assertEqual(res.status_code,200,res.text);self.assertEqual(calls.call_count,3)
        payload=calls.call_args.kwargs['json']['originProduct']; self.assertEqual(payload['images']['representativeImage']['url'],'https://naver.example/original.jpg');self.assertIn('https://supplier.example/detail.jpg',payload['detailContent']);self.assertIn('원본 설명',payload['detailContent']);self.assertIn(x['key'],oc.used_keys())
    def test_batch_continues_after_failure(self):
        x=item(1); y=oc.eligible(x,1000,50000,20,6)
        metadata={'leafCategoryId':'12345678','deliveryInfo':{'deliveryFee':{'deliveryFeeType':'FREE'}},'detailAttribute':{'productInfoProvidedNotice':{'productInfoProvidedNoticeType':'ETC'},'originAreaInfo':{'originAreaCode':'00'},'afterServiceInfo':{'afterServiceTelephoneNumber':'000-0000-0000'},'minorPurchasable':True},'smartstoreChannelProduct':{'naverShoppingRegistration':True}}
        req=dict(key=x['key'],settings=SETTINGS,approved=True,expected_cost=y['cost'],expected_sale=y['sale'],metadata=metadata)
        with patch.object(oc,'gql',return_value={'item':x}):
            self.assertEqual(self.client.post('/ownerclan/recheck',json=req).status_code,200)
        with patch.object(oc,'gql',side_effect=AssertionError('publish must not call Ownerclan')),patch.object(oc,'token',side_effect=AssertionError('publish must not authenticate')),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200))),patch.object(oc.requests,'request') as n:
            n.return_value.ok=True
            n.return_value.json.side_effect=[{'last':True},{'images':[{'url':'https://naver.example/photo.jpg'}]},{'originProductNo':123}]
            res=self.client.post('/ownerclan/publish/batch',json={'items':[dict(req,key='Wmissing'),req]})
        self.assertEqual(res.status_code,200,res.text)
        self.assertEqual(res.json()['success'],1)
        self.assertEqual(res.json()['failed'],1)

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
                return {'allItems':dict(edges=[dict(node=x) for x in items[:n]],pageInfo=dict(hasNextPage=len(items)>n,endCursor='next'))}
            x=by_key[re.search(r'item\(key: "([^"]+)"',q)[1]]
            return {'item':dict(x,returnable=False) if invalid else x}
        with patch.object(oc,'gql',side_effect=answer) as g:
            r=self.client.post('/ownerclan/search',json=dict({'keyword':'장갑'},**options))
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()['plan']['calls'],g.call_count)
        return r.json()

    def test_auto_prices(self):
        d=self.auto_search([item(i,60000+1000*i) for i in range(40)],limit=5)
        self.assertEqual(d['scanned'],30)
        self.assertEqual(len(d['items']),5)
        self.assertEqual(d['plan']['checked'],5)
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

    def test_product_intent(self):
        cases=[
          ('과메기','포항 구룡포 꽁치 과메기 10미(20쪽)',True),
          ('과메기','구룡포 청어햇과메기10미(20쪽)야채세트',False),
          ('과메기','과메기 전용 소스 80g',False),
          ('과메기','과메기쌈채소 200g',False),
          ('과메기','과메기 20쪽 야채풀세트',False),
          ('과메기','구룡포 청어 과메기 야채 과메기 포항 캠핑용 모듬 채소 겨울 싱싱한 해산물 수산물 특산물 술안주 소스',False),
          ('과메기 소스','맛있는 과메기소스 50g',True),
          ('노트북','접이식 노트북거치대',False),
          ('노트북 거치대','접이식 노트북거치대',True),
          ('아이폰 15','아이폰15 투명 케이스',False),
          ('아이폰 15 케이스','아이폰15 투명 케이스',True),
          ('방한 장갑','스마트터치 방한장갑 블랙',True),
          ('방한 장갑','방한 모자',False),
          ('텀블러','텀블러 교체용 빨대 2개',False),
          ('사과','사과즙 100ml',False),
          ('사과','경북 청송사과 3kg',True),
          ('사과','경북 사과 1박스 3kg',True),
          ('배','무료배송 제철 사과',False),
          ('배','나주배 3kg',True),
          ('에어팟','에어팟호환 실리콘 덮개',False),
          ('아이스박스','캠핑 아이스박스 20L',True),
          ('마우스','마우스패드 XL',False),
          ('마우스패드','게이밍 마우스패드 XL',True),
          ('커피','원두커피 선물세트',False),
          ('커피 선물세트','원두커피 선물세트',True)]
        for keyword,name,ok in cases:
            with self.subTest(name=name,keyword=keyword):
                self.assertEqual(not oc.mismatch(dict(name=name),keyword),ok)
    def test_cost_and_filter(self):
        products=[dict(item(i,p),name=n,shippingFee=fee,category={'fullName':'식품 > 수산물'}) for i,(n,p,fee) in enumerate([
            ('과메기 소스',500,0),('과메기쌈채소',1000,0),('과메기 야채세트',2000,0),
            ('포항 과메기 10미',12000,0),('청어 과메기 10미',10000,5000),('꽁치 과메기 10미',11000,2000)])]
        d=self.auto_search(products,keyword='과메기',limit=2)
        self.assertEqual([x['cost'] for x in d['items']],[12000,13000])
        self.assertEqual(d['plan']['related'],3)
        self.assertEqual(d['plan']['calls'],3)
    def test_related_after_main(self):
        d=self.auto_search([dict(item(1),name='장갑 거치대'),item(2)],limit=5)
        self.assertEqual([x['key'] for x in d['items']],['W000002','W000001'])
        self.assertFalse(d['items'][1]['eligible'])
        self.assertEqual(d['plan']['checked'],1)
    def test_category_mismatch(self):
        self.assertTrue(oc.mismatch(dict(name='유명 브랜드 노트북 15인치',category={'fullName':'디지털 > 노트북가방'}),'노트북'))
    def test_detail_recheck(self):
        x=item(1)
        with patch.object(oc,'gql',side_effect=[{'allItems':{'edges':[{'node':x}]}},{'item':dict(x,name='장갑 건조용 거치대')}]):
            data=self.client.post('/ownerclan/search',json={'keyword':'장갑'}).json()
        self.assertFalse(data['items'][0]['eligible'])
        self.assertEqual(data['plan']['related'],1)
    def test_local_shortlist(self):
        d=self.auto_search([item(i,4000+i*100) for i in range(30)],limit=5,local_ai=True)
        self.assertEqual(len(d['items']),5)
        self.assertEqual(d['pick_limit'],5)
        self.assertEqual(d['plan']['calls'],9)
        self.assertEqual(len(d['pool']),30)
        self.assertEqual(sum(x['eligible'] for x in d['pool']),8)

    def test_local_preserves_limits(self):
        d=self.auto_search([item(i) for i in range(30)],limit=10,local_ai=True,invalid=True)
        self.assertEqual(d['plan']['calls'],15)
        self.assertFalse(any(x['eligible'] for x in d['pool']))

    def test_related_in_local_pool(self):
        d=self.auto_search([item(1),dict(item(2),name='장갑 전용 거치대')],limit=2,local_ai=True)
        self.assertEqual([x['key'] for x in d['pool']],['W000001','W000002'])
    def test_recheck_read_only(self):
        x=item(1)
        req=dict(key=x['key'],settings=SETTINGS,expected_cost=1,expected_sale=1,metadata={})
        with patch.object(oc,'gql',return_value={'item':x}),patch.object(oc.requests,'request') as write:
            res=self.client.post('/ownerclan/recheck',json=req)
            self.assertEqual(res.status_code,200,res.text)
            self.assertEqual(res.json()['stock'],10)
            x['options'][0]['quantity']=0
            self.assertEqual(self.client.post('/ownerclan/recheck',json=req).status_code,409)
            write.assert_not_called()
    def test_naver_guard_blocks_duplicate_and_unknown(self):
        req=dict(key='W300',settings=SETTINGS,approved=True,expected_cost=10,expected_sale=20,metadata={})
        with patch.dict(os.environ,{'OWNERCLAN_PERSISTENT_DISK':'0','OWNERCLAN_NAVER_GUARD':'1'}),patch.object(oc,'gql') as gql:
            for data in ({'totalElements':1},{},{'totalElements':0,'contents':[{}]}):
                with patch.object(oc.requests,'request') as n:
                    n.return_value.ok=True
                    n.return_value.json.return_value=data
                    r=self.client.post('/ownerclan/publish',json=req)
                    self.assertEqual(r.status_code,409,r.text)
                    self.assertEqual(n.call_args.kwargs['json']['sellerManagementCode'],'OC_W300')
            gql.assert_not_called()
    def test_model_files(self):
        for f in ('engine-v14.js','cpu-v14.js','transformers-v14.js','webllm-0289.js','ort-wasm-simd-threaded.jsep.mjs','ort-wasm-simd-threaded.jsep.wasm'):
            with self.client.stream('GET','/ownerclan/'+f) as r:
                self.assertEqual(r.status_code,200)
                self.assertIn('wasm' if f.endswith('wasm') else 'javascript',r.headers['content-type'])
    def test_ten_products_one_exact_match(self):
        names=['포항 과메기 10미']+[f'과메기 야채세트 {i}호' for i in range(7)]+['과메기 소스','과메기 쌈채소']
        products=[dict(item(i,8000+i*500),name=n) for i,n in enumerate(names)]
        for ai in (False,True):
            d=self.auto_search(products,keyword='과메기',limit=5,local_ai=ai,invalid=True)
            self.assertEqual(d['scanned'],10)
            self.assertEqual([r['key'] for r in d['items']],[r['key'] for r in products[:5]])
            self.assertEqual(sum(x['eligible'] for x in d['items']),0)
            if ai:self.assertEqual(len(d['pool']),10)

    def test_rank_all_k(self):
        products=[dict(item(i,4000+i*40),fixedPrice=100) for i in range(10)]
        products[2]['shippingFee']=None
        for k in range(1,11):
            d=self.auto_search(products,limit=k)
            self.assertEqual(len(set(x['key'] for x in d['items'])),k)
            self.assertFalse(any(x['eligible'] for x in d['items']))
        self.assertIsNone(d['items'][-1]['estimated_profit'])

    def test_display_independent_of_registration_cap(self):
        with patch.object(oc,'used_keys',return_value={f'W{i:06}' for i in range(100)}):
            d=self.auto_search([item(i) for i in range(10)],limit=5)
        self.assertEqual(d['remaining'],0)
        self.assertEqual(len(d['items']),5)
        self.assertFalse(any(x['eligible'] for x in d['items']))
if __name__=='__main__':unittest.main()
