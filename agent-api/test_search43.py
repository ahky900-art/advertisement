import unittest
from unittest.mock import patch
from test_ocr_v31 import oc
from fastapi import FastAPI
from fastapi.testclient import TestClient
class TestSearch43(unittest.TestCase):
    def lookup(self,responses):
        app=FastAPI()
        app.include_router(oc.make_router(lambda:'mock',''))
        app.dependency_overrides[oc.require_admin]=lambda:None
        with patch.object(oc,'used_keys',return_value={'OLD'}),patch.object(oc,'token',return_value='token'),patch.object(oc,'gql',side_effect=responses) as gql,patch.object(oc.time,'sleep'),patch.object(oc.requests,'request',side_effect=AssertionError):
            result=TestClient(app).post('/ownerclan/search-keys',json=dict(keyword='프라이팬',limit=10))
            return result,gql.call_args_list
    def test_timeout_then_small(self):
        result,calls=self.lookup([oc.HTTPException(504,'timeout'),dict(allItems=dict(edges=[dict(node=dict(key=k,name='프라이팬')) for k in ('OLD','NEW','NEW')]))])
        self.assertEqual(result.status_code,200)
        self.assertEqual([r['key'] for r in result.json()['items']],['NEW'])
        self.assertTrue(result.json()['reduced'])
        self.assertEqual([c.kwargs['read_timeout'] for c in calls],[25,45])
        self.assertIn('first: 3',calls[1].args[0])
        self.assertNotIn('price',calls[1].args[0])
        for c in calls:
            self.assertNotIn('images',c.args[0])
            self.assertNotIn('content',c.args[0])
    def test_two_timeouts(self):
        result,calls=self.lookup([oc.HTTPException(504,'timeout')]*2)
        self.assertEqual(len(calls),2)
        self.assertEqual(result.status_code,504)
    def test_throttle(self):
        response,calls=self.lookup([oc.HTTPException(429,'throttle')])
        self.assertEqual(response.status_code,429)
        self.assertEqual(len(calls),1)
    def test_kitchen(self):
        self.assertEqual(oc.labeled_values43('재질 : 스테인리스\n크기： 24cm\n크기: 26cm\n제조국 : 한국',dict(material='material',size='size',producer='producer'),{}),{'material':'스테인리스','producer':'한국'})
