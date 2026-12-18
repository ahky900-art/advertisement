from test_ocr_v31 import oc
import unittest
def product(phone,category='2'):
    return dict(leafCategoryId=category,detailAttribute=dict(productInfoProvidedNotice=dict(productInfoProvidedNoticeType='FOOD',food=dict(customerServicePhoneNumber=phone))))
class Contact(unittest.TestCase):
    def test_invalid(self):
        for n in ['-',None,'별도표기','상세설명참조','000','01000000000']:
            self.assertFalse(oc.service_phone(n))
    def test_consensus(self):
        self.assertEqual(oc.store_food_phone('2',[product('02-1234-5678'),product('0212345678'),product('15881234','3')]),'0212345678')
    def test_mismatch(self):
        for group in [[product('15881234')],[product('15881234'),product('15881234'),product('15881235')]]:
            self.assertFalse(oc.store_food_phone('2',group))
    def test_ocr(self):
        x=dict(name='꽁치과메기(5미)',content='교환반품<br>주의사항: 반품<br>상품정보제공 고시<br>포장단위별 용량(중량),수량,크기 : 상세설명참조<br>소비자 안전을 위한 주의사항: 상세설명참조<br>보관방법 또는 취급방법 : 냉장보관')
        _,values,_=oc.food_data(x,dict.fromkeys([*oc.FOOD_REQUIRED,'amount']))
        for k in ['weight','size','adCaution']:self.assertEqual(values[k],'상세설명참조')
        self.assertEqual(values['keep'],'냉장보관')
        self.assertEqual(values['amount'],'5미')
