"""Offline report API tests. No live seller or advertising API calls."""
import os,sys,unittest
sys.path.insert(0,os.path.join(os.path.dirname(__file__),'..','agent-api'))
from reporting import compute_kpis, EvidenceEvent, GuardrailPolicy
from pydantic import ValidationError

class FinalReportTests(unittest.TestCase):
    def test_sales_target_and_margin_estimate(self):
        k=compute_kpis({"orders":6,"revenue":172200,"margin_pct":5,
                        "impressions":431983,"clicks":620,"conversions":5})
        self.assertEqual(k["remaining_orders"],94)
        self.assertEqual(k["net_profit"],8610)
        self.assertEqual(k["profit_calculation"],"margin_rate_estimate")
        self.assertAlmostEqual(k["ctr_pct"],620/431983*100)
        self.assertAlmostEqual(k["cvr_pct"],5/620*100)

    def test_actual_costs_precede_estimated_margin(self):
        k=compute_kpis({"orders":6,"revenue":172200,"margin_pct":5,
                        "cogs":110000,"shipping":18000,
                        "platform_fees":5000,"ad_spend":14000})
        self.assertEqual(k["net_profit"],25200)
        self.assertEqual(k["profit_calculation"],"verified_formula_unverified_inputs")

    def test_missing_counts_are_not_zero(self):
        k=compute_kpis({"revenue":172200})
        self.assertIsNone(k["remaining_orders"])
        self.assertIsNone(k["net_profit"])
        self.assertIsNone(k["ctr_pct"])

    def test_requires_evidence_kind_and_key(self):
        with self.assertRaises(ValidationError):
            EvidenceEvent(kind="unsupported",item_key="test",payload={})
        with self.assertRaises(ValidationError):
            EvidenceEvent(kind="kpi",item_key="wrong key",payload={})

    def test_prevents_credential_storage(self):
        with self.assertRaises(ValidationError):
            EvidenceEvent(kind="other",item_key="test",payload={"api_key":"abcd"})
        with self.assertRaises(ValidationError):
            EvidenceEvent(kind="other",item_key="test",payload={"nested":{"access_token":"abcd"}})

    def test_guardrail_invalid_ranges(self):
        with self.assertRaises(ValidationError):
            GuardrailPolicy(min_clicks_zero_conversion=0)
        with self.assertRaises(ValidationError):
            GuardrailPolicy(period_days=31)

if __name__=="__main__":unittest.main()
