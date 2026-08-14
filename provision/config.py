"""
Central deploy configuration — one place for every name/id the automation
touches. Everything is derived from these so the whole stack can be provisioned
idempotently in any workspace. Override the profile via DATABRICKS_CONFIG_PROFILE.
"""
import os

PROFILE = os.environ.get("DATABRICKS_CONFIG_PROFILE", "DEFAULT")

# ── Unity Catalog source (medallion built by scripts/load_uc.py) ──────────────
CATALOG = "bldemos"
SCHEMA = "digital_thread"

# ── SQL warehouse (create-or-reuse by name) — Genie + data load + sync pipelines
WAREHOUSE_NAME = "threadafix-dt"

# ── Genie space (find-or-create by title) ─────────────────────────────────────
GENIE_TITLE = "Threadafix Digital Thread"

# ── Lakebase ──────────────────────────────────────────────────────────────────
LAKEBASE_PROJECT = "threadafix-dt"
LAKEBASE_DISPLAY = "Threadafix Digital Thread"
LAKEBASE_BRANCH = "production"
LAKEBASE_DB_ID = "databricks-postgres"        # resource id (hyphenated)
LAKEBASE_PG_DATABASE = "databricks_postgres"  # actual Postgres database name
LAKEBASE_UC_CATALOG = "threadafix_dt"         # Lakebase DB registered as a UC catalog

# Synced tables: Postgres public.<table> <- UC gold table (primary key lot_id).
# These are what the app reads (server.py: public.lots, public.lot_thread).
SYNCED_TABLES = [
    ("lots", f"{CATALOG}.{SCHEMA}.gold_lots"),
    ("lot_thread", f"{CATALOG}.{SCHEMA}.gold_lot_thread"),
]
SYNCED_PK = ["lot_id"]
# A regular UC catalog/schema for the sync pipeline's own metadata (NOT the
# Lakebase catalog — DLT can't write its event log to a Postgres-backed schema).
PIPELINE_STORAGE_CATALOG = CATALOG
PIPELINE_STORAGE_SCHEMA = SCHEMA

# ── Databricks App (deployed via the DAB bundle in deploy/databricks.yml) ─────
APP_NAME = "threadafix-line-intel-full"

# ── Legacy resources removed by provision/teardown_legacy.py ──────────────────
LEGACY_APPS = ["stratafix-line-intel", "stratafix-line-intel-full"]
LEGACY_LAKEBASE_PROJECT = "stratafix-dt"


def branch_path() -> str:
    return f"projects/{LAKEBASE_PROJECT}/branches/{LAKEBASE_BRANCH}"


def database_path() -> str:
    return f"{branch_path()}/databases/{LAKEBASE_DB_ID}"
