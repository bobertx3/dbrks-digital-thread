# Medtech Digital Thread Intelligence

![Command Center](images/01-command-center.png)

One governed digital thread on Databricks that connects **Supply → Manufacturing → Distribution → Clinical → Quality**.
Two agents watch the thread, find a problem early and propose a fix. A named person approves every action.

- **Bottava Robot:** a supplier recalls a motor lot. The Supply Chain Agent recommends flying a certified spare from Brazil instead of waiting 36 days for ocean freight.
- **Threadafix Sutures:** a storm spikes humidity at a plant. The Quality Agent recommends holding the affected lot before weak sutures ship.

> **Demo only. All data is synthetic.** Weather and the options simulator are hard-coded. Freight news comes from a live web search.

## Architecture

![Architecture](images/05-architecture.png)

Sources land in Unity Catalog as one governed thread. Two agents (LangChain on Model Serving) reach it through Unity AI Gateway. MLflow traces and evaluates every run. Lakebase keeps work orders and agent conversation history. People chat with the agents and approve in a Databricks App.

## Repo

| Folder | What it is |
|---|---|
| `platform/` | The Databricks build, deployed as one Databricks Asset Bundle: data, metric views, agent tools, agents, AI/BI dashboard, Genie space and tests |
| `platform/app/frontend/` | Presenter app (React + Vite) |
| `platform/app/backend/` | App backend (FastAPI): calls the agents and Genie, streams results, serves the built front end |
| `images/` | Screenshots |

The leave-behind is [medtech-digital-thread-solution-brief.pdf](medtech-digital-thread-solution-brief.pdf).

## Deploy

Prerequisites: Databricks CLI logged in, a workspace with Unity Catalog, Model Serving, Unity AI Gateway and Genie, and Node 20 or later. Set the catalog, schema, warehouse and model variables in `platform/databricks.yml` first.

```bash
cd platform
databricks bundle deploy --profile DEFAULT
databricks bundle run medtech_thread_setup --profile DEFAULT   # data, gold views, tools, checks
databricks bundle run medtech_thread_agent --profile DEFAULT   # evaluate and serve both agents

# build the front end into the app, then deploy and start it
(cd app/frontend && npm install && npm run build) && rm -rf app/backend/dist && cp -r app/frontend/dist app/backend/dist
databricks bundle deploy --profile DEFAULT && databricks bundle run medtech_thread_app --profile DEFAULT
```

Press **T** in the app for the guided walkthrough and **Reset demo** to start over.

## Test

```bash
cd platform
DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements tests/requirements.txt pytest tests
```

See [platform/tests/README.md](platform/tests/README.md).
