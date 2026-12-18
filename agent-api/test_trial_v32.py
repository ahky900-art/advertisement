import unittest,os,tempfile
from unittest.mock import patch,Mock
from test_ocr_v31 import oc,Image
from fastapi import FastAPI
from fastapi.testclient import TestClient

class Trial(unittest.TestCase):
    def run_case(self, mode):
        key='WDA6387'
        x=dict(key=key,name='구룡포 꽁치과메기(5미)',price=3000,fixedPrice=0,shippingFee=0,status='available',adultOnly=False,returnable=True,openmarketSellable=True,images=['https://cdn.ownerclan.com/a.jpg'],options=[dict(price=3000,quantity=10,optionAttributes=[])],category={'fullName':'식품>수산물>건어물>과메기'},production='공장',origin='한국',content='<img src="https://cdn.ownerclan.com/a.jpg">')
        calls=[]
        def mock(method,url,**kw):
            calls.append(url)
            if url=='/v1/products/search' and 'sellerManagementCode' in kw['json']:
                return Mock(ok=True,json=lambda:dict(totalElements=0,contents=[]))
            if mode=='auto' and url=='/v1/products/search':
                return Mock(ok=True,json=lambda:dict(contents=[dict(originProductNo=i) for i in (1,2)]))
            if mode=='auto' and url.startswith('/v2/products/origin-products/') and not url.endswith('321'):
                from test_contact_v37 import product
                obj=product('02-1234-5678')
                obj['deliveryInfo']={'claimDeliveryInfo':{'a':1}}
                obj['detailAttribute']['afterServiceInfo']={'afterServiceTelephoneNumber':'-'}
                return Mock(ok=True,json=lambda:dict(originProduct=obj))
            if url=='/v2/products':
                b=kw['json']
                self.assertEqual(b['originProduct']['stockQuantity'],1)
                self.assertEqual(b['originProduct']['detailAttribute']['unitCapacity'],dict(unitPriceYn=True,totalCapacityValue=5,unitCapacity=1,indicationUnit='개'))
                self.assertGreater(oc.datetime.fromisoformat(b['originProduct']['saleStartDate']),oc.datetime.now(oc.timezone.utc))
                self.assertEqual(b['smartstoreChannelProduct'],dict(channelProductDisplayStatusType='SUSPENSION',naverShoppingRegistration=False))
                info=b['originProduct']['detailAttribute']['productInfoProvidedNotice']['food']
                self.assertNotIn('packDate',info)
                self.assertNotIn('consumptionDate',info)
                self.assertEqual(info['packDateText'],'별도표기')
                self.assertEqual(info['consumptionDateText'],'별도표기')
                self.assertEqual(info,dict(foodItem=x['name'],amount='5미',**reviewed))
                if mode=='reject':return Mock(ok=False,status_code=400,headers={},json=lambda:dict(code='BAD_REQUEST',invalidInputs=[{'name':'weight'}]))
            if url.endswith('/321/change-status'):
                self.assertEqual(method,'PUT')
                self.assertEqual(kw['json'],dict(statusType='SUSPENSION'))
                if mode=='stopFail': raise oc.requests.Timeout()
                return Mock(ok=True,json=lambda:{})
            if url.endswith('/321') and mode=='timeout':raise oc.requests.Timeout()
            data={'/v1/products/search':{'contents':[{'originProductNo':1}]},
            '/v1/categories':[dict(id='1',wholeCategoryName='식품'),dict(id='2',wholeCategoryName=x['category']['fullName'],last=True)],
            '/v2/products/origin-products/1':{'originProduct':dict(deliveryInfo={'claimDeliveryInfo':{'a':1}},detailAttribute={'afterServiceInfo':{'afterServiceTelephoneNumber':'000'}})},
            '/v1/products-for-provided-notice':[dict(productInfoProvidedNoticeType='FOOD',productInfoProvidedNoticeContents=[dict(fieldType='String',fieldName=f) for f in ['foodItem','amount','weight','size','productComposition','keep','adCaution','customerServicePhoneNumber']])],
            '/v1/categories/2':{'last':True},'/v1/product-images/upload':{'images':[{'url':'https://example.org/new.jpg'}]},
            '/v2/products':{'originProductNo':321},
            '/v2/products/origin-products/321':dict(originProduct=dict(statusType='WAIT' if mode=='stopFail' else 'SUSPENSION',stockQuantity=1,detailAttribute=dict(sellerCodeInfo=dict(sellerManagementCode='OC_'+key))),smartstoreChannelProduct=dict(channelProductDisplayStatusType='SUSPENSION'))}[url]
            return Mock(ok=True,json=lambda:data)
        with tempfile.TemporaryDirectory() as t,patch.dict(os.environ,dict(OWNERCLAN_DB_PATH=t+'/db',OWNERCLAN_DATABASE_URL='',OWNERCLAN_ENABLE_WRITES='1',OWNERCLAN_NAVER_GUARD='1')),patch.object(oc.requests,'request',side_effect=mock),patch.object(oc,'photo',return_value=Image.new('RGB',(200,200))),patch.object(oc.time,'sleep'),patch.object(oc,'token',return_value='mock'),patch.object(oc,'gql',return_value={'item':x}):
            app=FastAPI();app.include_router(oc.make_router(lambda:'mock',''));app.dependency_overrides[oc.require_admin]=lambda:None
            client=TestClient(app)
            y=client.post('/ownerclan/inspect-key',json={'key':key}).json()
            req=dict(key=key,settings=dict(keyword=key,limit=1),approved=True,metadata={},expected_cost=y['cost'],expected_sale=y['sale'])
            route='/ownerclan/trial-register'
            self.assertEqual(client.post(route,json=req).status_code,400)
            req['ai_answers']={'trial_stock_one':True}
            self.assertEqual(client.post(route,json=dict(req,approved=False)).status_code,400)
            self.assertEqual(client.post('/ownerclan/publish',json=req).status_code,409)
            self.assertNotIn('/v2/products',calls)
            self.assertEqual(client.post(route,json=req).status_code,409)
            self.assertNotIn('/v1/product-images/upload',calls)
            draft=client.post('/ownerclan/food-draft',json={'key':key,'ocr':'중량 200g\n크기 15cm\n보관방법: 냉동보관\n주의사항: 가시 주의\n제조연월일(조장일 또는 생산연도),유통기한 또는 품질유지기한 : 별도표기\n생산자/수입자: 이스턴씨'})
            self.assertEqual(draft.status_code,200,draft.text)
            reviewed=draft.json()['values']
            self.assertEqual(reviewed,dict(packDateText='별도표기',consumptionDateText='별도표기',producer='이스턴씨',weight='200g',size='15cm',productComposition=x['name'],keep='냉동보관',adCaution='가시 주의',customerServicePhoneNumber='0212345678' if mode=='auto' else ''))
            reviewed['customerServicePhoneNumber']='0212345678'
            req['ai_answers']={'reviewed_food':reviewed,'trial_stock_one':True}
            if mode=='auto':
                req['ai_answers']['reviewed_food']={k:v for k,v in reviewed.items() if k!='customerServicePhoneNumber'}
            for f in ('packDateText','consumptionDateText'):
                incomplete=dict(req['ai_answers']['reviewed_food'])
                del incomplete[f]
                denied=client.post(route,json=dict(req,ai_answers=dict(trial_stock_one=True,reviewed_food=incomplete)))
                self.assertEqual(denied.status_code,409,denied.text)
                self.assertNotIn('/v1/product-images/upload',calls)
            r=client.post(route,json=req)
            if mode=='reject':
                self.assertIn('weight',r.text);self.assertEqual(r.status_code,400);self.assertIn('상품 미생성',r.text);self.assertFalse(oc.used_keys())
            else:
                self.assertEqual(r.status_code,200,r.text)
                self.assertEqual(r.json()['state'],'CREATED_VERIFIED' if mode in ('ok','auto') else 'CREATED_UNVERIFIED')
                self.assertEqual(client.post(route,json=req).status_code,409)
            self.assertEqual(calls.count('/v2/products'),1)
            self.assertEqual(calls.count('/v1/products/origin-products/321/change-status'),0 if mode=='reject' else 1)
    def test_date_pairs(self):
        fields=dict.fromkeys(oc.FOOD_REQUIRED,'값')
        fields.update(foodItem='과메기',amount='5미',customerServicePhoneNumber='0212345678')
        notice=dict(productInfoProvidedNoticeType='FOOD',food=fields)
        for f in ('packDate','consumptionDate'):
            fields.pop(f+'Text')
            with self.assertRaises(oc.HTTPException):oc.validate_food_notice(notice)
            fields[f]='2026-12-18'
            oc.validate_food_notice(notice)
    def test_stop_failure(self):self.run_case('stopFail')
    def test_ambiguous_count(self):
        for name in ['과메기 5미 + 10미','과메기 5미 2팩','과메기 10미','과메기 5미×2']:
            self.assertIsNone(oc.fish_unit(name,{'food':{'amount':'5미'}}))
    def test_auto(self):self.run_case('auto')
    def test_create(self):self.run_case('ok')
    def test_timeout(self):self.run_case('timeout')
    def test_rejection(self):self.run_case('reject')
