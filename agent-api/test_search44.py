import unittest
from unittest.mock import patch
from test_ocr_v31 import oc
from fastapi import FastAPI
from fastapi.testclient import TestClient

def page(rows,cursor=None):
    return {'allItems':dict(edges=[dict(node=dict(key=k,name=v)) for k,v in rows],pageInfo=dict(hasNextPage=bool(cursor),endCursor=cursor))}
class Paging(unittest.TestCase):
    def setUp(self):
        app=FastAPI()
        app.include_router(oc.make_router(lambda:'mock',''))
        app.dependency_overrides[oc.require_admin]=lambda:None
        self.client=TestClient(app)
        for ctx in [patch.object(oc,'used_keys',return_value={'OLD'}),patch.object(oc,'token',return_value='token'),patch.object(oc.time,'sleep'),patch.object(oc.requests,'request',side_effect=AssertionError)]:
            ctx.start();self.addCleanup(ctx.stop)
    def fetch(self,**kw):
        res=self.client.post('/ownerclan/search-keys',json=dict(keyword='과메기',**kw))
        self.assertEqual(res.status_code,200,res.text)
        return res.json()
    def test_related_only_then_product(self):
        rows=[('WFUILMO','과메기 용기'),('WFUGNRF','과메기 소스'),('WFUGNR9','과메기 초고추장')]
        with patch.object(oc,'gql',side_effect=[oc.HTTPException(504,'timeout'),page(rows,'c1'),page([('OLD','과메기 5미'),('NEXT','구룡포 과메기 10미')])]) as q:
            a=self.fetch()
            self.assertTrue(a['reduced'])
            self.assertEqual(a['items'],[])
            self.assertEqual(len(a['excluded']),3)
            self.assertEqual(a['nextCursor'],'c1')
            b=self.fetch(after=a['nextCursor'],reduced=True)
            self.assertEqual([v['key'] for v in b['items']],['NEXT'])
            self.assertIsNone(b['nextCursor'])
            self.assertIn('after: "c1"',q.call_args.args[0])
            self.assertIn('first: 3',q.call_args.args[0])
    def test_duplicate_cursor(self):
        with patch.object(oc,'gql',return_value=page([('A','과메기 소스')],'same')):
            a=self.fetch(after='same')
            self.assertIsNone(a['nextCursor'])
            self.assertTrue(a['warning'])
    def test_timeout_on_page_two_preserves_cursor(self):
        with patch.object(oc,'gql',side_effect=[oc.HTTPException(504,'timeout'),page([('A','과메기 10미')])]) as q:
            self.fetch(after='xyz',reduced=True)
            self.assertIn('first: 1',q.call_args.args[0])
            self.assertTrue(all('after: "xyz"' in v.args[0] for v in q.call_args_list))
