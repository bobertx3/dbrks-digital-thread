# Databricks notebook source
# MAGIC %md
# MAGIC # Agent Memory session store (Beta): the agents' conversation history
# MAGIC Creates the session store, if it doesn't exist, and grants the app's service principal `WRITE` on it.
# MAGIC Each agent run is one session (question, tool calls, answer, follow-ups, decision); the app's
# MAGIC Conversations view lists them like a chat sidebar. Idempotent. Needs the **Agent Memory Sessions** preview.
# MAGIC
# MAGIC The job's identity creates the store, so it owns it and can grant access.

# COMMAND ----------

from databricks.sdk import WorkspaceClient
from databricks.sdk.errors import NotFound

for k, v in {"session_store": "medtech-thread-sessions", "app_name": "medtech-digital-thread"}.items():
    dbutils.widgets.text(k, v)
session_store, app_name = (dbutils.widgets.get(k) for k in ("session_store", "app_name"))
w = WorkspaceClient()
api = w.api_client
STORE = f"/api/2.0/agents/session-stores/{session_store}"

# COMMAND ----------

app_sp = w.apps.get(app_name).service_principal_client_id
print("app service principal:", app_sp)

try:
    api.do("GET", STORE)
    print("exists ", session_store)
except NotFound:
    api.do("POST", "/api/2.0/agents/session-stores", query={"session_store_id": session_store},
           body={"description": "Medtech Digital Thread: each agent run and its follow-up questions"})
    print("created", session_store)
api.do("POST", f"{STORE}/permissions:grant",
       body={"principal": {"principal_type": "SERVICE_PRINCIPAL", "name": app_sp}, "permission": "WRITE"})
print("granted WRITE to the app on", session_store)
