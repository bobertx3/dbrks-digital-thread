# Databricks notebook source
# MAGIC %md
# MAGIC # Digital Thread agent · test, evaluate, register, deploy
# MAGIC
# MAGIC Runs once per agent (`agent_module` = `supply_chain_agent` or `quality_agent`); each has its own model service.
# MAGIC
# MAGIC | Step | What |
# MAGIC |---|---|
# MAGIC | 1 | Smoke-test the agent's Unity AI Gateway model service (declared in the bundle) |
# MAGIC | 2 | Run the agent on its scenario and time it (traces land in the MLflow experiment) |
# MAGIC | 3 | Log the agent (models-from-code) with its Unity Catalog resources |
# MAGIC | 4 | Evaluate with LLM judges (correctness + presenter style) |
# MAGIC | 5 | Register to Unity Catalog and deploy to Model Serving |

# COMMAND ----------

# MAGIC %pip install -U -qqq "mlflow[databricks]>=3.14" "databricks-langchain>=0.8" databricks-agents langchain-openai httpx
# MAGIC %restart_python

# COMMAND ----------

import os

for k, v in {"catalog": "bldemos", "schema": "medtech_digital_thread", "warehouse_id": "",
             "agent_module": "supply_chain_agent", "agent_name": "supply_chain_agent", "llm_service": "supply_chain_llm",
             "llm_secret_scope": "supply-chain-agent", "experiment_name": "",
             "deploy": "true"}.items():
    dbutils.widgets.text(k, v)
CATALOG, SCHEMA, WAREHOUSE_ID, MODULE, AGENT_NAME, LLM_SERVICE, SCOPE, EXPERIMENT, DEPLOY = (
    dbutils.widgets.get(k) for k in ("catalog", "schema", "warehouse_id", "agent_module", "agent_name", "llm_service",
                                     "llm_secret_scope", "experiment_name", "deploy"))
AI_GATEWAY_MODEL = f"{CATALOG}.{SCHEMA}.{LLM_SERVICE}"
UC_MODEL = f"{CATALOG}.{SCHEMA}.{AGENT_NAME}"

# the agent module reads its config from the environment at import time
os.environ.update(TARGET_CATALOG=CATALOG, TARGET_SCHEMA=SCHEMA, WAREHOUSE_ID=WAREHOUSE_ID, AI_GATEWAY_MODEL=AI_GATEWAY_MODEL)
print(AI_GATEWAY_MODEL, "→", UC_MODEL)

# COMMAND ----------

# MAGIC %md ## 1 · Gateway smoke test, and access for the agent's LLM identity

# COMMAND ----------

from databricks.sdk import WorkspaceClient

w = WorkspaceClient()
reply = w.api_client.do("POST", "/ai-gateway/mlflow/v1/chat/completions", body={
    "model": AI_GATEWAY_MODEL,
    "messages": [{"role": "user", "content": "Reply with exactly: digital thread gateway OK"}],
    "max_tokens": 20,
})["choices"][0]["message"]["content"]
print("LLM:", reply)

# The served agent calls the gateway as this service principal (EXECUTE is granted in the bundle).
llm_sp = dbutils.secrets.get(SCOPE, "sp-client-id")  # application id, not a secret
spark.sql(f"GRANT USE CATALOG ON CATALOG `{CATALOG}` TO `{llm_sp}`")
spark.sql(f"GRANT USE SCHEMA ON SCHEMA `{CATALOG}`.`{SCHEMA}` TO `{llm_sp}`")

# COMMAND ----------

# MAGIC %md ## 2 · Run the agent on its scenario (and time it)

# COMMAND ----------

import mlflow

user = spark.sql("SELECT current_user()").first()[0]
# One experiment per agent, bound to its own Unity Catalog tables, plus a <agent>_traces view (see trace_experiments.py)
import trace_experiments

EXPERIMENT_ID = trace_experiments.ensure(AGENT_NAME, CATALOG, SCHEMA, WAREHOUSE_ID, user, lambda q: spark.sql(q))
experiment = mlflow.get_experiment(EXPERIMENT_ID)
llm_sp_id = dbutils.secrets.get(SCOPE, "sp-client-id")
for suffix in ("otel_spans", "otel_logs", "otel_metrics", "otel_annotations"):
    # explicit SELECT + MODIFY (ownership / ALL PRIVILEGES is not enough): the endpoint owner writes the traces
    for who in (llm_sp_id, user):
        spark.sql(f"GRANT SELECT, MODIFY ON TABLE `{CATALOG}`.`{SCHEMA}`.`{AGENT_NAME}_{suffix}` TO `{who}`")
print("Traces →", f"{CATALOG}.{SCHEMA}.{AGENT_NAME}_traces", "· experiment", experiment.name)

import importlib
import time

from mlflow.types.responses import ResponsesAgentRequest

dta = importlib.import_module(MODULE)

SCENARIO = {
    "supply_chain_agent": "A supplier just recalled a motor lot. Which robots are affected, what is at risk, and what should we do?",
    "quality_agent": "Line 3 at Plant 03 flagged Lot-891. What is wrong, why, and what should we do?",
}[MODULE]


def ask(q: str) -> str:
    r = dta.AGENT.predict(ResponsesAgentRequest(input=[{"role": "user", "content": q}]))
    texts = [c["text"] for o in r.output if (o.type if hasattr(o, "type") else o["type"]) == "message"
             for c in (o.content if hasattr(o, "content") else o["content"]) if isinstance(c, dict) and c.get("text")]
    return texts[-1] if texts else ""


print("Model service:", dta.AGENT.model_name)
print("Tools:", [t.name for t in dta.AGENT.tools])
t0 = time.time()
print(ask(SCENARIO))
print(f"\n{time.time() - t0:.1f} s")

# COMMAND ----------

# MAGIC %md ## 3 · Log the agent with its Unity Catalog resources

# COMMAND ----------

from mlflow.models.resources import DatabricksFunction, DatabricksSQLWarehouse, DatabricksTable, DatabricksUCModelService

resources = [DatabricksFunction(function_name=f"{CATALOG}.{SCHEMA}.{f}") for f in dta.AGENT.uc_functions]
resources += [DatabricksTable(table_name=f"{CATALOG}.{SCHEMA}.{t}_silver") for t in
              ("sc_component_lots", "sc_spare_inventory", "mf_robot_builds", "mf_suture_lots", "mf_plant_sensors",
               "ds_shipments", "cl_procedures", "qa_quality_events")]
resources += [DatabricksSQLWarehouse(warehouse_id=WAREHOUSE_ID), DatabricksUCModelService(model_service_name=AI_GATEWAY_MODEL)]

with mlflow.start_run(run_name=f"{AGENT_NAME}-log"):
    logged = mlflow.pyfunc.log_model(
        name=AGENT_NAME,
        python_model=f"{MODULE}.py",
        code_paths=["custom_tools", "agent_core.py"],
        resources=resources,
        input_example={"input": [{"role": "user", "content": "Which robots carry a recalled part?"}]},
        extra_pip_requirements=["databricks-langchain>=0.8", "langchain-openai", "httpx"],
    )
print(logged.model_uri)

# COMMAND ----------

# MAGIC %md ## 4 · Evaluate

# COMMAND ----------

from mlflow.genai.scorers import Correctness, Guidelines, RelevanceToQuery

EVAL = {
    "supply_chain_agent": [
        {"inputs": {"question": "Which robots have a recalled VX-40 motor, and in which arm?"},
         "expectations": {"expected_facts": ["Only Robot 17 (R-17) is affected", "Arm 3 has the recalled Lot-552 motor",
                                             "Arms 1 and 2 are from a different lot"]}},
        {"inputs": {"question": "How many surgeries are booked on Robot R-17 in the next 2 weeks, and when is the first?"},
         "expectations": {"expected_facts": ["38 surgeries are booked", "The first is in 3 days", "Lakeshore Medical Center"]}},
        {"inputs": {"question": "Where can we get a replacement VX-40 motor fastest?"},
         "expectations": {"expected_facts": ["Campinas, Brazil has 6 certified spares", "Air freight takes 2 days",
                                             "Ocean from Penang takes about 36 days"]}},
    ],
    "quality_agent": [
        {"inputs": {"question": "Why is Lot-891 failing on Line 3?"},
         "expectations": {"expected_facts": ["Resin viscosity is low (1.38 vs 1.52 minimum)", "Tensile strength 19.0 N is below 22 N",
                                             "Resin storage humidity reached 64% after the dehumidifier tripped in a tropical storm"]}},
        {"inputs": {"question": "What should we do about Line 3?"},
         "expectations": {"expected_facts": ["Pause Line 3 and fix the cause", "Hold Lot-891 so it does not ship", "Costs $31K",
                                             "A person must approve"]}},
    ],
}
eval_data = EVAL[MODULE]
JUDGE = "databricks:/databricks-claude-sonnet-5-5"
scorers = [
    Correctness(model=JUDGE),
    RelevanceToQuery(model=JUDGE),
    Guidelines(name="leads_with_insight", model=JUDGE, guidelines=(
        "The first sentence states the main finding or answer in plain words.")),
    Guidelines(name="short_and_plain", model=JUDGE, guidelines=(
        "The response is under 120 words, has no headings or tables, and has at most 4 bullets.")),
    Guidelines(name="relative_time", model=JUDGE, guidelines=(
        "Time is relative ('in 3 days', 'tomorrow', '2 days ago', '48 hours ago' are all fine). "
        "Fail only if the response contains a calendar date such as 'Dec 7' or '2026-12-07'.")),
    Guidelines(name="no_internals_or_chit_chat", model=JUDGE, guidelines=(
        "The response does not show JSON or function names (e.g. trace_lineage, get_spare_inventory), "
        "does not describe how it looked things up, and does not end with an offer of more help.")),
]
with mlflow.start_run(run_name=f"{AGENT_NAME}-eval"):
    results = mlflow.genai.evaluate(data=eval_data, predict_fn=lambda question: ask(question), scorers=scorers)
print(results.metrics)

# COMMAND ----------

# MAGIC %md ## 5 · Register and deploy

# COMMAND ----------

mlflow.set_registry_uri("databricks-uc")
version = mlflow.register_model(model_uri=logged.model_uri, name=UC_MODEL).version
print(f"Registered {UC_MODEL} v{version}")

if DEPLOY.lower() == "true":
    import datetime

    from databricks import agents
    from databricks.sdk.errors import NotFound
    from databricks.sdk.service.serving import Route, ServedEntityInput, TrafficConfig

    ENV = {
        "MLFLOW_EXPERIMENT_ID": experiment.experiment_id,
        "MLFLOW_TRACING_SQL_WAREHOUSE_ID": WAREHOUSE_ID,
        "TARGET_CATALOG": CATALOG,
        "TARGET_SCHEMA": SCHEMA,
        "WAREHOUSE_ID": WAREHOUSE_ID,
        "AI_GATEWAY_MODEL": AI_GATEWAY_MODEL,
        "LLM_HOST": w.config.host,
        "LLM_CLIENT_ID": "{{secrets/" + SCOPE + "/sp-client-id}}",
        "LLM_CLIENT_SECRET": "{{secrets/" + SCOPE + "/sp-client-secret}}",
    }
    endpoint = "agents_" + UC_MODEL.replace(".", "-")
    try:
        w.serving_endpoints.get(endpoint)
        exists = True
    except NotFound:
        exists = False

    if not exists:
        # First deploy: agents.deploy creates the endpoint, review app, inference tables and tracing.
        agents.deploy(model_name=UC_MODEL, model_version=version,
                      scale_to_zero=False,  # the app streams these live; no cold starts mid-demo
                      environment_vars=ENV, tags={"demo": "medtech-digital-thread"})
    else:
        # Later deploys: serve only the new version. agents.deploy keeps every earlier version at 0% traffic, and
        # Model Serving rebuilds them all on each update; if any old one fails to come back (an old scale-to-zero
        # version, or one pointing at a retired secret scope), the whole update rolls back.
        entity = UC_MODEL.replace(".", "-") + f"_{version}"
        w.serving_endpoints.update_config_and_wait(
            endpoint,
            served_entities=[ServedEntityInput(
                name=entity, entity_name=UC_MODEL, entity_version=str(version), workload_size="Small",
                scale_to_zero_enabled=False,
                # the same tracing / streaming switches agents.deploy sets
                environment_vars={**ENV, "ENABLE_MLFLOW_TRACING": "true", "ENABLE_LANGCHAIN_STREAMING": "true",
                                  "RETURN_REQUEST_ID_IN_RESPONSE": "true"})],
            traffic_config=TrafficConfig(routes=[Route(served_entity_name=entity, served_model_name=entity, traffic_percentage=100)]),
            timeout=datetime.timedelta(minutes=40),
        )
    print(f"{endpoint} serves v{version} only")
