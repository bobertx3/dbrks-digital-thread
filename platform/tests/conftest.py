"""Shared fixtures. Workspace tests use the Databricks CLI profile in DATABRICKS_CONFIG_PROFILE
(set it explicitly, e.g. DATABRICKS_CONFIG_PROFILE=DEFAULT) and skip when it is not set."""
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "src" / "validate"), str(ROOT / "src" / "agent"), str(ROOT / "src" / "data")]

CATALOG = os.environ.get("TARGET_CATALOG", "bldemos")
SCHEMA = os.environ.get("TARGET_SCHEMA", "medtech_digital_thread")
FQ = f"{CATALOG}.{SCHEMA}"
WAREHOUSE_ID = os.environ.get("WAREHOUSE_ID", "c7a42574bb619744")
GENIE_SPACE_ID = os.environ.get("GENIE_SPACE_ID", "01f1f0b84af3113793eab78d4fcaff82")
ENDPOINTS = {
    "supply_chain": os.environ.get("SUPPLY_CHAIN_ENDPOINT", f"agents_{CATALOG}-{SCHEMA}-supply_chain_agent"),
    "quality": os.environ.get("QUALITY_ENDPOINT", f"agents_{CATALOG}-{SCHEMA}-quality_agent"),
}


@pytest.fixture(scope="session")
def ws():
    if not os.environ.get("DATABRICKS_CONFIG_PROFILE"):
        pytest.skip("set DATABRICKS_CONFIG_PROFILE to run workspace tests")
    from databricks.sdk import WorkspaceClient
    from databricks.sdk.core import Config
    return WorkspaceClient(config=Config(profile=os.environ["DATABRICKS_CONFIG_PROFILE"], http_timeout_seconds=600))


@pytest.fixture(scope="session")
def query(ws):
    """query(sql) -> list of rows (lists of strings)."""
    from databricks.sdk.service.sql import StatementState

    def run(sql: str):
        r = ws.statement_execution.execute_statement(statement=sql, warehouse_id=WAREHOUSE_ID, wait_timeout="50s")
        while r.status.state in (StatementState.PENDING, StatementState.RUNNING):
            r = ws.statement_execution.get_statement(r.statement_id)
        assert r.status.state == StatementState.SUCCEEDED, r.status.error.message if r.status.error else r.status.state
        return r.result.data_array or []
    return run
