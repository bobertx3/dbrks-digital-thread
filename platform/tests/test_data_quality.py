"""Workspace: the deployed tables and metric views pass every data quality rule (same rules the setup job runs)."""
import pytest

from conftest import FQ
from quality_rules import CHECKS, run_check


@pytest.mark.parametrize("check", CHECKS, ids=[f"{c[0]}-{c[1][:40]}" for c in CHECKS])
def test_quality_rule(check, query):
    cid, beat, ok, expected, actual = run_check(lambda sql: (query(sql) or [[]])[0], FQ, check)
    assert ok, f"{cid} {beat}: expected {expected}, got {actual}"
