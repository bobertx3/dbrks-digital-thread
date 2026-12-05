# Databricks notebook source
# MAGIC %md
# MAGIC # Digital Thread Agent · test, evaluate, register, deploy
# MAGIC
# MAGIC | Step | What |
# MAGIC |---|---|
# MAGIC | 1 | Smoke-test the Unity AI Gateway model service (`digital_thread_llm`, declared in the bundle) |
# MAGIC | 2 | Run the agent on both scenarios (traces land in the MLflow experiment) |
# MAGIC | 3 | Log the agent (models-from-code) with its Unity Catalog resources |
# MAGIC | 4 | Evaluate with LLM judges (correctness + presenter style) |
# MAGIC | 5 | Register to Unity Catalog and deploy to Model Serving |

# COMMAND ----------

# MAGIC %pip install -U -qqq "mlflow[databricks]>=3.4" "databricks-langchain>=0.8" databricks-agents langchain-openai httpx
# MAGIC %restart_python

# COMMAND ----------

import os

for k, v in {"catalog": "bldemos", "schema": "medtech_digital_thread", "warehouse_id": "",
             "agent_name": "digital_thread_agent", "llm_service": "digital_thread_llm",
             "llm_secret_scope": "weatherwise-agent", "experiment_name": "medtech_digital_thread_agent",
             "deploy": "true"}.items():
    dbutils.widgets.text(k, v)
CATALOG, SCHEMA, WAREHOUSE_ID, AGENT_NAME, LLM_SERVICE, SCOPE, EXPERIMENT, DEPLOY = (
    dbutils.widgets.get(k) for k in ("catalog", "schema", "warehouse_id", "agent_name", "llm_service",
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

# MAGIC %md ## 2 · Run the agent on both scenarios

# COMMAND ----------

import mlflow

user = spark.sql("SELECT current_user()").first()[0]
experiment = mlflow.set_experiment(f"/Users/{user}/{EXPERIMENT}")

import digital_thread_agent as dta
from mlflow.types.responses import ResponsesAgentRequest


def ask(q: str) -> str:
    r = dta.AGENT.predict(ResponsesAgentRequest(input=[{"role": "user", "content": q}]))
    texts = [c["text"] for o in r.output if (o.type if hasattr(o, "type") else o["type"]) == "message"
             for c in (o.content if hasattr(o, "content") else o["content"]) if isinstance(c, dict) and c.get("text")]
    return texts[-1] if texts else ""


print("Tools:", [t.name for t in dta.tools])
print(ask("A supplier just recalled a motor lot. Which robots are affected, what is at risk, and what should we do?"))
print("\n" + "─" * 80 + "\n")
print(ask("Line 3 at Plant 03 flagged Lot-891. What is wrong, why, and what should we do?"))

# COMMAND ----------

# MAGIC %md ## 3 · Log the agent with its Unity Catalog resources

# COMMAND ----------

from mlflow.models.resources import DatabricksFunction, DatabricksSQLWarehouse, DatabricksTable, DatabricksUCModelService

resources = [DatabricksFunction(function_name=f"{CATALOG}.{SCHEMA}.{f}") for f in dta.UC_FUNCTIONS]
resources += [DatabricksTable(table_name=f"{CATALOG}.{SCHEMA}.{t}_silver") for t in
              ("sc_component_lots", "sc_spare_inventory", "mf_robot_builds", "mf_suture_lots", "mf_plant_sensors",
               "ds_shipments", "cl_procedures", "qa_quality_events")]
resources += [DatabricksSQLWarehouse(warehouse_id=WAREHOUSE_ID), DatabricksUCModelService(model_service_name=AI_GATEWAY_MODEL)]

with mlflow.start_run(run_name=f"{AGENT_NAME}-log"):
    logged = mlflow.pyfunc.log_model(
        name=AGENT_NAME,
        python_model="digital_thread_agent.py",
        code_paths=["custom_tools"],
        resources=resources,
        input_example={"input": [{"role": "user", "content": "Which robots carry a recalled part?"}]},
        extra_pip_requirements=["databricks-langchain>=0.8", "langchain-openai", "httpx"],
    )
print(logged.model_uri)

# COMMAND ----------

# MAGIC %md ## 4 · Evaluate

# COMMAND ----------

from mlflow.genai.scorers import Correctness, Guidelines, RelevanceToQuery

eval_data = [
    {"inputs": {"question": "Which robots have a recalled VX-40 motor, and in which arm?"},
     "expectations": {"expected_facts": ["Only Robot 17 (R-17) is affected", "Arm 3 has the recalled Lot-552 motor",
                                         "Arms 1 and 2 are from a different lot"]}},
    {"inputs": {"question": "How many surgeries are booked on Robot R-17 in the next 2 weeks, and when is the first?"},
     "expectations": {"expected_facts": ["38 surgeries are booked", "The first is in 3 days",
                                         "Lakeshore Medical Center"]}},
    {"inputs": {"question": "Where can we get a replacement VX-40 motor fastest?"},
     "expectations": {"expected_facts": ["Campinas, Brazil has 6 certified spares", "Air freight takes 2 days",
                                         "Ocean from Penang takes about 36 days"]}},
    {"inputs": {"question": "Why is Lot-891 failing on Line 3?"},
     "expectations": {"expected_facts": ["Resin viscosity is low (1.38 vs 1.52 minimum)", "Tensile strength 19.0 N is below 22 N",
                                         "Resin storage humidity reached 64% after the dehumidifier tripped in a tropical storm"]}},
    {"inputs": {"question": "What should we do about Line 3?"},
     "expectations": {"expected_facts": ["Pause Line 3 and fix the cause", "Hold Lot-891 so it does not ship", "Costs $31K",
                                         "A person must approve"]}},
]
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
display(results.tables["eval_results"]) if hasattr(results, "tables") else print(results.metrics)
print(results.metrics)

# COMMAND ----------

# MAGIC %md ## 5 · Register and deploy

# COMMAND ----------

mlflow.set_registry_uri("databricks-uc")
version = mlflow.register_model(model_uri=logged.model_uri, name=UC_MODEL).version
print(f"Registered {UC_MODEL} v{version}")

if DEPLOY.lower() == "true":
    from databricks import agents

    agents.deploy(
        model_name=UC_MODEL,
        model_version=version,
        scale_to_zero=True,
        environment_vars={
            "MLFLOW_EXPERIMENT_ID": experiment.experiment_id,
            "TARGET_CATALOG": CATALOG,
            "TARGET_SCHEMA": SCHEMA,
            "WAREHOUSE_ID": WAREHOUSE_ID,
            "AI_GATEWAY_MODEL": AI_GATEWAY_MODEL,
            "LLM_HOST": w.config.host,
            "LLM_CLIENT_ID": "{{secrets/" + SCOPE + "/sp-client-id}}",
            "LLM_CLIENT_SECRET": "{{secrets/" + SCOPE + "/sp-client-secret}}",
        },
        tags={"demo": "medtech-digital-thread"},
    )
