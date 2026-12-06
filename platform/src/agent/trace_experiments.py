"""
One MLflow experiment per agent, each bound to its own Unity Catalog tables, plus a view named <agent>_traces.

  experiment  /Users/<you>/<agent>_traces
  UC tables   <catalog>.<schema>.<agent>_otel_spans / _otel_logs / _otel_metrics / _otel_annotations  (MLflow names)
  UC view     <catalog>.<schema>.<agent>_traces  → one row per span (trace id, span name, timing, inputs, outputs)

Binding is permanent, so this is create-or-reuse. Used by agent_deploy.py and local_check.py.
"""
import os

import mlflow
from mlflow.entities.trace_location import UnityCatalog


def ensure(agent: str, catalog: str, schema: str, warehouse_id: str, user: str, run_sql) -> str:
    """Returns the experiment id. run_sql(sql) executes on the warehouse."""
    mlflow.set_tracking_uri("databricks")
    os.environ["MLFLOW_TRACING_SQL_WAREHOUSE_ID"] = warehouse_id
    name = f"/Users/{user}/{agent}_traces"
    exp = mlflow.get_experiment_by_name(name)
    if exp is None:
        exp = mlflow.set_experiment(experiment_name=name, trace_location=UnityCatalog(
            catalog_name=catalog, schema_name=schema, table_prefix=agent))
    else:
        mlflow.set_experiment(experiment_id=exp.experiment_id)
    spans = f"{catalog}.{schema}.{agent}_otel_spans"
    run_sql(f"""CREATE OR REPLACE VIEW {catalog}.{schema}.{agent}_traces
COMMENT 'MLflow traces for {agent}: one row per span (model calls, tool calls). Source: {spans}.'
AS SELECT * FROM {spans}""")
    return exp.experiment_id
