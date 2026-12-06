# Databricks notebook source
# MAGIC %md
# MAGIC # Data quality checks
# MAGIC Runs every business rule in `quality_rules.py` against the silver tables and gold metric views on the SQL
# MAGIC warehouse. Fails the job if any rule breaks, so bad data never reaches the agents, dashboard or Genie.

# COMMAND ----------

from databricks.sdk import WorkspaceClient
from databricks.sdk.service.sql import StatementState

from quality_rules import run_checks

for k, v in {"catalog": "bldemos", "schema": "medtech_digital_thread", "warehouse_id": ""}.items():
    dbutils.widgets.text(k, v)
catalog, schema, wh = (dbutils.widgets.get(k) for k in ("catalog", "schema", "warehouse_id"))
w = WorkspaceClient()


def execute(sql):
    r = w.statement_execution.execute_statement(statement=sql, warehouse_id=wh, wait_timeout="50s")
    while r.status.state in (StatementState.PENDING, StatementState.RUNNING):
        r = w.statement_execution.get_statement(r.statement_id)
    if r.status.state != StatementState.SUCCEEDED:
        raise RuntimeError(r.status.error.message if r.status.error else r.status.state)
    return (r.result.data_array or [[]])[0]

# COMMAND ----------

results = run_checks(execute, f"{catalog}.{schema}")
for cid, rule, ok, exp, act in results:
    print(f"{'PASS' if ok else 'FAIL'}  {cid:4} {rule}" + ("" if ok else f"\n        expected {exp}\n        actual   {act}"))
failed = [r for r in results if not r[2]]
print(f"\n{len(results) - len(failed)}/{len(results)} data quality rules passed")
assert not failed, f"Data quality rules failed: {[r[0] for r in failed]}"
