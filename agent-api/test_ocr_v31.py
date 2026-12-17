"""Offline regression tests. All network I/O is mocked."""
import os,sys,unittest,tempfile,types
from unittest.mock import patch,Mock
from fastapi import APIRouter
from PIL import Image
if 'ownerclan_auth' not in sys.modules and __import__('importlib.util').util.find_spec('ownerclan_auth') is None:
    sys.modules['ownerclan_auth']=types.SimpleNamespace(auth_router=APIRouter(),require_admin=lambda:None)
import ownerclan as oc
K='KITCHEN_UTENSILS'
def schema(*rows):
    return dict(productInfoProvidedNoticeType=K,productInfoProvidedNoticeContents=[
        dict(fieldType=k,fieldName=v) for k,v in rows])
class Tests(unittest.TestCase):
    def test_keys(self):
        self.assertEqual(oc.notice_fields(schema(('ITEM_NAME','품명'),('String','제조자'),('kitchenUtensils.modelName','모델명'),('size','크기')),K),
                         (dict(itemName='품명',manufacturer='제조자',modelName='모델명',size='크기'),[]))
    def test_unknown(self):
        self.assertTrue(oc.notice_fields(schema(('TEXT','알수없음')),K)[1])
    def test_ambiguous(self):
        self.assertIsNone(oc.preferred_notice({K:{},'ETC':{}},'생활 > 잡화'))
    def test_real_fields(self):
        names="itemName modelName material component size releaseDate releaseDateText manufacturer producer importDeclaration warrantyPolicy afterServiceDirector".split()
        mapping,bad=oc.notice_fields(schema(*[({'releaseDate':'YearMonth','importDeclaration':'Boolean'}.get(k,'String'),k) for k in names]),K)
        self.assertFalse(bad)
        self.assertEqual(list(mapping),names)
    def test_flow(self):
        x=dict(key='TEST1',name='프라이팬',price=3000,fixedPrice=0,shippingFee=0,status='available',adultOnly=False,returnable=True,openmarketSellable=True,images=['https://example.org/a.jpg'],options=[dict(price=3000,quantity=10,optionAttributes=[])],category={'fullName':'생활 > 프라이팬'},production='공장',origin='한국',content='<p>재질: 철</p>')
        calls=[]
        def mock(method,url,**kw):
            calls.append(url)
            data={'/v1/products/search':{'contents':[{'originProductNo':1}]},
            '/v1/categories':[dict(id='1',wholeCategoryName='생활'),dict(id='2',wholeCategoryName='생활 > 프라이팬',last=True)],
            '/v2/products/origin-products/1':{'originProduct':dict(deliveryInfo={'claimDeliveryInfo':{'a':1}},detailAttribute={'afterServiceInfo':{'afterServiceTelephoneNumber':'000'}})},
            '/v1/products-for-provided-notice':[schema(('TEXT','미상')),{'productInfoProvidedNoticeType':'ETC'}],
            '/v1/products-for-provided-notice/'+K:schema(('ITEM_NAME','품명'),('MATERIAL','재질')),
            '/v1/categories/2':{'last':True},'/v1/product-images/upload':{'images':[{'url':'https://example.org/new.jpg'}]},
            '/v2/products':{'originProductNo':321}}[url]
            if url=='/v2/products':
                n=kw['json']['originProduct']['detailAttribute']['productInfoProvidedNotice']
                self.assertEqual(n['kitchenUtensils'],{'itemName':'프라이팬','material':'철'})
            return Mock(ok=True,json=lambda:data)
        with tempfile.TemporaryDirectory() as t,patch.dict(os.environ,dict(OWNERCLAN_DB_PATH=t+'/db',OWNERCLAN_DATABASE_URL='',OWNERCLAN_ENABLE_WRITES='1',OWNERCLAN_NAVER_GUARD='0')),patch.object(oc,'persistent',return_value=True),patch.object(oc.requests,'request',side_effect=mock),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200))),patch.object(oc.time,'sleep'):
            from fastapi import FastAPI
            from fastapi.testclient import TestClient
            app=FastAPI();app.include_router(oc.make_router(lambda:'mock',''));app.dependency_overrides[oc.require_admin]=lambda:None
            client=TestClient(app)
            def post(route,p):
                res=client.post(route,json=p.model_dump());self.assertEqual(res.status_code,200,res.text);return res.json()
            endpoints={path:lambda p,path=path:post(path,p) for path in ['/ownerclan/recheck','/ownerclan/publish']}
            s=oc.Search(keyword='프라이팬')
            basic={k:x[k] for k in ('key','name','price','shippingFee','fixedPrice','status','category','images')}
            page={'allItems':{'edges':[{'node':basic}],'pageInfo':{'hasNextPage':False}}}
            with patch.object(oc,'token',return_value='mock'),patch.object(oc,'gql',side_effect=[oc.HTTPException(504,'timeout'),page,{'item':x}]) as gql:
                res=client.post('/ownerclan/search',json={'keyword':'프라이팬','limit':1,'scan_limit':5})
                self.assertEqual(res.status_code,200,res.text)
                y=res.json()['items'][0]
                self.assertTrue(y['eligible'])
                self.assertNotIn('content',gql.call_args_list[0].args[0])
                self.assertIn('first: 1,',gql.call_args_list[1].args[0])
                self.assertIn('content',gql.call_args_list[2].args[0])
            with patch.object(oc,'token',return_value='mock'),patch.object(oc,'gql',return_value={'item':x}):
                self.assertEqual(client.post('/ownerclan/recheck',json={'key':x['key'],'settings':{'keyword':'장갑'}}).status_code,409)
                self.assertEqual(client.post('/ownerclan/inspect-key',json={'key':'WRONG'}).status_code,502)
                res=client.post('/ownerclan/inspect-key',json={'key':x['key']})
                self.assertEqual(res.status_code,200,res.text)
                y=res.json()
                self.assertEqual(y['name'],x['name'])
            req=dict(key=x['key'],settings={'keyword':x['key']},approved=False,metadata={},expected_cost=y['cost'],expected_sale=y['sale'])
            with patch.dict(os.environ,{'OWNERCLAN_ENABLE_WRITES':'0'}),patch.object(oc,'reserve',side_effect=AssertionError),patch.object(oc,'token',side_effect=AssertionError):
                res=client.post('/ownerclan/preflight',json=req)
                self.assertEqual(res.status_code,200,res.text)
                self.assertFalse(res.json()['created'])
                self.assertFalse(res.json()['writesConfigured'])
                self.assertNotIn('/v2/products',calls)
                self.assertNotIn('/v1/product-images/upload',calls)
                self.assertEqual(oc.used_keys(),set())
                self.assertEqual(client.post('/ownerclan/preflight',json=dict(req,approved=True)).status_code,400)
                self.assertEqual(client.post('/ownerclan/preflight',json=dict(req,expected_sale=1)).status_code,409)
            with patch.object(oc,'token',return_value='mock'),patch.object(oc,'gql',return_value={'item':dict(x,content='<img src="https://cdn.ownerclan.com/a.jpg">')}):
                self.assertEqual(client.post('/ownerclan/inspect-key',json={'key':x['key']}).status_code,200)
                self.assertEqual(client.post('/ownerclan/ocr-image',json={'key':x['key']}).status_code,200)
                self.assertEqual(client.get('/ownerclan/ocr31/korean.js').status_code,200)
                self.assertNotIn('/v2/products',calls)
                with patch.object(oc,'gql',return_value={'item':x}):
                    client.post('/ownerclan/inspect-key',json={'key':x['key']})
            with patch.object(oc,'token',side_effect=AssertionError):
                result=endpoints['/ownerclan/publish'](oc.Publish(key=x['key'],settings=s,approved=True,metadata={},expected_cost=y['cost'],expected_sale=y['sale']))
            self.assertEqual(result['originProductNo'],321)
            self.assertEqual(calls.count('/v2/products'),1)
if __name__=='__main__':unittest.main()
