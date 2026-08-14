"""Find-or-create the Genie space (by title). Prints its space_id to stdout.

The space definition (tables, sample questions, curated instructions) lives in
provision/genie_space.json, captured from the workspace and rebranded. Genie has
no update API via CLI, so idempotency = reuse the space with the matching title.
"""
import json
import pathlib
import sys

from . import config
from ._common import as_list, dbx, log
from .ensure_warehouse import ensure_warehouse

DEFINITION = pathlib.Path(__file__).with_name("genie_space.json")


def ensure_genie(warehouse_id: str | None = None) -> str:
    for s in as_list(dbx("genie", "list-spaces"), "spaces"):
        if s.get("title") == config.GENIE_TITLE:
            log(f"genie space '{config.GENIE_TITLE}' exists: {s['space_id']}")
            return s["space_id"]

    wid = warehouse_id or ensure_warehouse()
    d = json.loads(DEFINITION.read_text())
    serialized = json.dumps(d["serialized_space"])
    log(f"creating genie space '{config.GENIE_TITLE}' on warehouse {wid} ...")
    res = dbx(
        "genie", "create-space", wid, serialized,
        "--title", d["title"],
        "--description", d["description"],
    )
    sid = res["space_id"]
    log(f"created genie space {sid}")
    return sid


if __name__ == "__main__":
    print(ensure_genie(sys.argv[1] if len(sys.argv) > 1 else None))
