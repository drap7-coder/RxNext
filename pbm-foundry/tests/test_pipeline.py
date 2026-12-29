import runpy
import unittest
from decimal import Decimal
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "pipelines"
ingest = runpy.run_path(root / "bronze/ingest_claims.py")["ingest"]
gold = runpy.run_path(root / "gold/build_net_cost_ledger.py")


class PipelineTest(unittest.TestCase):
    def test_contract(self):
        row = dict(claim_id="c1", member_id="m1", ndc="synthetic",
                   service_date="2026-09-01", plan_paid=100, member_paid=10)
        with self.assertRaises(ValueError):
            list(ingest([row]))
        row["source_record_id"] = "r1"
        with self.assertRaises(ValueError):
            list(ingest([row, row]))
        claim = next(ingest([row]))
        events = gold["claim_events"](claim, Decimal("15"), Decimal("5"))
        self.assertEqual(gold["net_cost"](events), Decimal("80"))
