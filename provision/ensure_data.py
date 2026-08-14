"""Build the Unity Catalog medallion (bldemos.digital_thread) idempotently.

Wraps scripts/load_uc.py, injecting the ensured warehouse so it is not tied to a
hardcoded id. load_uc is already re-runnable (DROP IF EXISTS + CREATE, CREATE OR
REPLACE ... AS, CREATE SCHEMA IF NOT EXISTS).
"""
import os
import pathlib
import sys

from . import config
from ._common import log
from .ensure_warehouse import ensure_warehouse

SCRIPTS = pathlib.Path(__file__).resolve().parents[1] / "scripts"


def ensure_data(warehouse_id: str | None = None) -> None:
    wid = warehouse_id or ensure_warehouse()
    # Set before importing load_uc — it reads these at module load.
    os.environ["THREADAFIX_WAREHOUSE_HTTP_PATH"] = f"/sql/1.0/warehouses/{wid}"
    os.environ["DATABRICKS_CONFIG_PROFILE"] = config.PROFILE
    log(f"building {config.CATALOG}.{config.SCHEMA} medallion via warehouse {wid} ...")

    sys.path.insert(0, str(SCRIPTS))
    import load_uc  # noqa: E402  (import after env is set)

    load_uc.main()
    log("UC medallion build complete")


if __name__ == "__main__":
    ensure_data(sys.argv[1] if len(sys.argv) > 1 else None)
