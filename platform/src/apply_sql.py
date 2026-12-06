# Databricks notebook source
# MAGIC %md
# MAGIC # Apply SQL files on a SQL warehouse
# MAGIC Runs every file matching `pattern` under `folder` (relative to this notebook), in name order.
# MAGIC `__CATALOG__` / `__SCHEMA__` are replaced; a line containing only `;;` separates statements.
# MAGIC Used for the gold metric views (`gold/*.metric_view.sql`) and the agent's UC functions (`agent/uc_functions.sql`).

# COMMAND ----------

import os
from pathlib import Path

from databricks.sdk import WorkspaceClient
from databricks.sdk.service.sql import StatementState

for k, v in {"catalog": "bldemos", "schema": "medtech_digital_thread", "warehouse_id": "",
             "folder": "gold", "pattern": "*.metric_view.sql"}.items():
    dbutils.widgets.text(k, v)
catalog, schema, wh, folder, pattern = (dbutils.widgets.get(k) for k in ("catalog", "schema", "warehouse_id", "folder", "pattern"))
w = WorkspaceClient()


def run(sql: str, label: str) -> None:
    r = w.statement_execution.execute_statement(statement=sql, warehouse_id=wh, wait_timeout="50s")
    while r.status.state in (StatementState.PENDING, StatementState.RUNNING):
        r = w.statement_execution.get_statement(r.statement_id)
    if r.status.state != StatementState.SUCCEEDED:
        raise RuntimeError(f"{label}: {r.status.error.message if r.status.error else r.status.state}")
    print("ok", label)

# COMMAND ----------

files = sorted((Path(os.getcwd()) / folder).glob(pattern))
assert files, f"No files match {folder}/{pattern}"
for f in files:
    text = f.read_text().replace("__CATALOG__", catalog).replace("__SCHEMA__", schema)
    parts = [p.strip() for p in text.split("\n;;\n") if p.strip()]
    for i, stmt in enumerate(parts, 1):
        run(stmt, f"{f.name} [{i}/{len(parts)}]")
