"""Create-or-reuse a serverless SQL warehouse by name. Prints its id to stdout."""
import json

from . import config
from ._common import as_list, dbx, log


def ensure_warehouse() -> str:
    for w in as_list(dbx("warehouses", "list"), "warehouses"):
        if w.get("name") == config.WAREHOUSE_NAME:
            log(f"warehouse '{config.WAREHOUSE_NAME}' exists: {w['id']}")
            return w["id"]

    log(f"creating serverless warehouse '{config.WAREHOUSE_NAME}' ...")
    # Full JSON spec — the flag form defaults max_num_clusters to 0, which is
    # rejected (must be >= 1).
    w = dbx("warehouses", "create", "--json", json.dumps({
        "name": config.WAREHOUSE_NAME,
        "warehouse_type": "PRO",
        "cluster_size": "Small",
        "enable_serverless_compute": True,
        "min_num_clusters": 1,
        "max_num_clusters": 1,
        "auto_stop_mins": 10,
    }))
    wid = w["id"]
    log(f"created warehouse {wid}")
    return wid


if __name__ == "__main__":
    print(ensure_warehouse())
