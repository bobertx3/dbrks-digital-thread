"""Idempotently provision the Lakebase project + synced tables the app reads.

Steps (each a no-op if already present):
  1. Create the Lakebase project (auto-provisions branch `production` + primary
     read-write endpoint).
  2. Register the Lakebase database as a UC catalog (required for synced tables).
  3. Create synced tables public.lots <- gold_lots and public.lot_thread <-
     gold_lot_thread (SNAPSHOT, primary key lot_id), waiting for each to be ONLINE.

The lot_actions write-back table is created by the app's service principal at
runtime (it has CAN_CONNECT_AND_CREATE), so it is not provisioned here.
"""
import json
import sys

from . import config
from ._common import dbx, dbx_try, log


def ensure_project() -> None:
    if dbx_try("postgres", "get-project", f"projects/{config.LAKEBASE_PROJECT}"):
        log(f"lakebase project '{config.LAKEBASE_PROJECT}' exists")
        return
    log(f"creating lakebase project '{config.LAKEBASE_PROJECT}' ...")
    dbx(
        "postgres", "create-project", config.LAKEBASE_PROJECT,
        "--json", json.dumps({"spec": {"display_name": config.LAKEBASE_DISPLAY}}),
    )
    log(f"created lakebase project '{config.LAKEBASE_PROJECT}'")


def ensure_catalog() -> None:
    if dbx_try("postgres", "get-catalog", config.LAKEBASE_UC_CATALOG):
        log(f"UC catalog '{config.LAKEBASE_UC_CATALOG}' (lakebase) exists")
        return
    log(f"registering lakebase DB as UC catalog '{config.LAKEBASE_UC_CATALOG}' ...")
    dbx(
        "postgres", "create-catalog", config.LAKEBASE_UC_CATALOG,
        "--json", json.dumps({
            "spec": {
                "postgres_database": config.LAKEBASE_PG_DATABASE,
                "branch": config.branch_path(),
            }
        }),
    )


def ensure_synced_tables() -> None:
    for pg_table, source in config.SYNCED_TABLES:
        stid = f"{config.LAKEBASE_UC_CATALOG}.public.{pg_table}"
        if dbx_try("postgres", "get-synced-table", stid):
            log(f"synced table {stid} exists")
            continue
        log(f"creating synced table {stid} <- {source} (SNAPSHOT) ...")
        dbx(
            "postgres", "create-synced-table", stid,
            "--json", json.dumps({
                "spec": {
                    "source_table_full_name": source,
                    "primary_key_columns": config.SYNCED_PK,
                    "scheduling_policy": "SNAPSHOT",
                    "branch": config.branch_path(),
                    "postgres_database": config.LAKEBASE_PG_DATABASE,
                    "create_database_objects_if_missing": True,
                    "new_pipeline_spec": {
                        "storage_catalog": config.PIPELINE_STORAGE_CATALOG,
                        "storage_schema": config.PIPELINE_STORAGE_SCHEMA,
                    },
                }
            }),
        )
        log(f"synced table {stid} online")


def ensure_lakebase() -> None:
    ensure_project()
    ensure_catalog()
    ensure_synced_tables()
    log("lakebase ready")


if __name__ == "__main__":
    ensure_lakebase()
