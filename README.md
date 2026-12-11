# Medtech Digital Thread Intelligence

![Command Center](images/01-command-center.png)

A demo of one governed digital thread on Databricks that connects five stages for every product:
**Supply → Manufacturing → Distribution → Clinical → Quality**. Two agents watch the thread, find a
problem early, and propose a fix. A named person approves every action.

| Product | What goes wrong | What the agent recommends |
|---|---|---|
| **Bottava Robot** (surgical robot) | A supplier recalls VX-40 motor Lot-552. Only Robot 17, arm 3, at Lakeshore Medical Center in Chicago carries it, and 38 surgeries are booked in the next 2 weeks. The first is in 3 days. Ocean freight from Penang takes about 36 days because ships are going around the Cape of Good Hope. | **Supply Chain Agent:** fly a certified spare from Campinas, Brazil (2 days, $9K, no surgery cancelled). Needs approval from the Service Logistics Lead. |
| **Threadafix Sutures** (barbed sutures, Plant 03, Puerto Rico) | A tropical storm tripped the dehumidifier 2 days ago. Resin storage humidity hit 64%, and resin Lot-318 lost viscosity. Line 3's Lot-891 has deep barbs and fails tensile strength. It is due to ship to the Memphis distribution center (DC) tomorrow. | **Quality Agent:** pause Line 3, hold Lot-891 and fix the dehumidifier ($31K, no weak sutures shipped). Needs approval from the Plant 03 Quality Lead. |

> **Demo only. All data is synthetic.** The weather and the options simulator are hard-coded, so the story
> plays the same way every time; freight news comes from a live web search. All times are relative
> ("in 3 days", "2 days ago").

The leave-behind is [medtech-digital-thread-solution-brief.pdf](medtech-digital-thread-solution-brief.pdf).

---

## What is in the repo

| Folder | What it is |
|---|---|
| `platform/` | The Databricks build, deployed as one Databricks Asset Bundle (DAB): data, gold metric views, agent tools, two Unity AI Gateway model services, two LangChain agents, the Databricks App (`app/`), an AI/BI dashboard, a Genie space and the tests. |
| `platform/app/frontend/` | The presenter app (React + Vite). It has a Command Center, a per-product digital thread, the Agent tab, work orders, Ask Genie, a knowledge graph and a guided walkthrough. The Agent tab streams the **real** agents, takes follow-up questions before approval and keeps every run as a conversation (Agent Memory); if the backend can't be reached it falls back to a scripted replay. Ask Genie is canned, using the same questions, SQL and results as the live Genie space. |
| `platform/app/backend/` | The app backend (FastAPI). Calls the agents and Genie, streams results to the browser, keeps conversation history and serves the built front end. |
| `images/` | Screenshots used here and in the solution brief |
| `inputs/` | Discovery notes the demo was shaped from |

### How the front end and backend fit together

`platform/app/` is one Databricks App in two folders:

- `frontend/` is the React + Vite source. `npm run build` turns it into static files in `frontend/dist`.
- `backend/` is the FastAPI server (`app.py`). It calls the agents and Genie, streams results to the browser,
  keeps conversation history (`agent_sessions.py`) and serves the built front end.
- The bundle deploys `backend/` as the app. Before deploying, copy `frontend/dist` into `backend/dist`
  (step 4 under Install). Both `dist` folders are git-ignored. The bundle does not upload `frontend/`.

Everything else under `platform/` is the data and AI build: tables, functions, agents, dashboard, Genie space
and tests.

---

## Architecture

### The whole solution

Raw material to patient, all on Databricks. Sources land in Unity Catalog (one governed thread), two
agents reach it through Unity AI Gateway, and people approve in the app.

```mermaid
flowchart LR
  subgraph SRC["Sources"]
    S1["Enterprise systems<br/>ERP · MES · QMS"]
    S2["Suppliers"]
    S3["Hospital partners"]
    S4["Plant and robot sensors"]
    S5["Outside world<br/>freight news"]
  end

  subgraph DBX["Databricks"]
    subgraph ING["Ingest"]
      I1["Lakeflow Connect"]
      I2["Delta Sharing"]
      I3["Zerobus Ingest"]
    end
    subgraph UC["Unity Catalog"]
      T["Medallion tables<br/>bronze → gold"]
      O["Genie Ontology<br/>metric views"]
      VS["Vector Search<br/>quality SOPs"]
    end
    subgraph TOOLS["Agent tools"]
      F["UC functions<br/>recall_briefing · lot_briefing"]
      W["web_search (MCP)"]
      C["Custom Python tools"]
    end
    GW["Unity AI Gateway<br/>models + MCP · cost controls · policies · observability"]
    AG["Agents on Model Serving<br/>Supply Chain · Quality"]
    LB["Lakebase<br/>work orders · Agent Memory"]
    ML["MLflow<br/>traces and evaluation"]
  end

  APP["Databricks App<br/>front end → backend API"]
  GO["Genie One"]

  S1 & S2 --> I1
  S3 --> I2
  S4 --> I3
  S5 --> W
  I1 & I2 & I3 --> T
  T --> O
  T --> F
  F & W & C --> AG
  GW <--> AG
  AG <--> LB
  AG <--> APP
  AG -.-> ML
  O --> APP
  O --> GO
```

| Layer | What it does |
|---|---|
| Sources | Enterprise, supplier, hospital and sensor data, plus live freight news |
| Ingest | Lakeflow Connect (managed connectors), Delta Sharing (partner tables), Zerobus Ingest (streaming) |
| Unity Catalog | Medallion tables, the Genie Ontology (metric views) and Vector Search, with lineage end to end |
| Agent tools | Unity Catalog functions, `web_search` (Model Context Protocol, MCP) and custom Python tools |
| Unity AI Gateway | Governs every model and MCP call: cost controls, policies, observability |
| Agents | Supply Chain and Quality agents (LangChain) on Model Serving, each with its own model |
| Lakebase | Work orders, and Agent Memory for conversation history |
| MLflow | Traces every run and evaluates the agents |
| Databricks App | Where people chat with the agents and approve. Genie answers data questions here and in Genie One |

### Bronze → silver → gold, by data domain

Tables are prefixed by domain: `sc_` supply chain, `mf_` manufacturing, `ds_` distribution, `cl_` clinical
and `qa_` quality. The gold metric views join across domains, so Unity Catalog lineage shows the thread
end to end.

```mermaid
flowchart LR
  subgraph Supply
    a1[sc_component_lots] --> a2[sc_component_lots_silver]
    b1[sc_spare_inventory] --> b2[sc_spare_inventory_silver]
  end
  subgraph Manufacturing
    c1[mf_robot_builds] --> c2[mf_robot_builds_silver]
    d1[mf_suture_lots] --> d2[mf_suture_lots_silver]
    e1[mf_plant_sensors] --> e2[mf_plant_sensors_silver]
  end
  subgraph Distribution
    f1[ds_shipments] --> f2[ds_shipments_silver]
  end
  subgraph Clinical
    g1[cl_procedures] --> g2[cl_procedures_silver]
  end
  subgraph Quality
    h1[qa_quality_events] --> h2[qa_quality_events_silver]
  end

  a2 & c2 --> M1[[sc_recall_exposure_metric_view]]
  g2 & c2 & a2 --> M2[[cl_surgery_risk_metric_view]]
  d2 & a2 --> M3[[mf_line_quality_metric_view]]
  e2 --> M4[[mf_plant_environment_metric_view]]
  f2 --> M5[[ds_shipment_metric_view]]
  h2 --> M6[[qa_quality_event_metric_view]]
```

Bronze tables are named `<table>_bronze`. The diagram drops the suffix to save space.

### The setup job

`medtech-digital-thread-setup` runs the five domains in parallel, then builds gold, then the agent tools,
then runs the data quality checks. Alongside, `session_store` sets up the agents' conversation history
(see [Agent Memory](#follow-ups-and-conversation-history-agent-memory)). The run takes about 2 minutes on serverless.

```mermaid
flowchart LR
  sc[supply_chain] & mf[manufacturing] & ds[distribution] & cl[clinical] & qa[quality] --> gold[gold_metric_views]
  gold --> fn[agent_uc_functions]
  fn --> v[data_quality_checks<br/>23 rules]
  ss[session_store<br/>Agent Memory]
```

### Two agents, each with its own model

Each agent is its own set of Unity Catalog assets: an AI Gateway model service, a registered model, a
serving endpoint and an MLflow experiment whose traces land in its own tables.

| | Supply Chain Agent (Bottava) | Quality Agent (Threadafix) |
|---|---|---|
| Model | **OpenAI GPT-5.4** via `supply_chain_llm` | **Google Gemini 3.8 Flash** via `quality_llm` |
| Why | Orchestration: three lookups at once (one a live web search), then a choice between options that are already costed. Fast, reliable tool calling matters most. | Step-by-step math: readings against spec, hours of humidity against the viscosity drop, scrap against recall cost, answered while the line is still running. |
| Tools | `recall_briefing` (UC) · `web_search` (MCP) · `simulate_options` · follow-ups: `get_surgeries`, `get_spare_inventory` | `lot_briefing` (UC) · `check_weather` · `simulate_options` · follow-ups: `check_line_spec`, `plant_sensors` |
| Endpoint | `agents_bldemos-medtech_digital_thread-supply_chain_agent` | `agents_bldemos-medtech_digital_thread-quality_agent` |
| Traces | `supply_chain_agent_traces` | `quality_agent_traces` |
| Typical run | ~11 s (the live web search is ~8 s of it) | ~6 s |

### How an agent answers: two rounds

A **round** is one model call plus the tools it asks for. The one-call briefing functions let each story
finish in two rounds: the model asks for all three tools at once, they run in parallel, and the model writes
the answer.

```mermaid
sequenceDiagram
  actor U as Presenter
  participant APP as Databricks App
  participant A as Supply Chain Agent<br/>(Model Serving)
  participant G as supply_chain_llm<br/>(GPT-5.4)
  participant T as Tools
  Note over APP,A: the run starts when the Agent tab opens
  APP->>A: "A supplier recalled a motor lot. What is at risk?"
  A->>G: round 1: plan
  G-->>A: call 3 tools
  par in parallel
    A->>T: recall_briefing() (UC function, ~1 s)
    A->>T: web_search("Asia to US ocean freight…") (MCP, ~8 s)
    A->>T: simulate_options("robot_recall") (~1 s)
  end
  T-->>A: results
  A->>G: round 2: write the answer
  G-->>APP: answer, streamed word by word
  APP-->>U: tool cards, then the finding and the approval
```

The app backend relays every tool call, result and answer word to the browser as Server-Sent Events, with
real timings. The served agents call the gateway as their own service principal (credentials from a secret scope),
because Model Serving auth passthrough does not cover model services.

### Follow-ups and conversation history (Agent Memory)

When a run finishes, the presenter can **ask before you approve**: suggested or typed follow-up questions,
answered in the same conversation. The agent explains its plan; it can't change it (to change the plan, reject
it and run the agent again). Every run is kept as a **conversation**, which the Agent tab lists in a chat-style
sidebar (the ☰ button).

The conversations live in an **Agent Memory session store** (Beta): a managed store on Lakebase, built for
agent conversation history.

| | |
|---|---|
| What is kept | One session per run: the question, every tool call and result, the answer, each follow-up and its answer, and the approve/reject decision as the last line |
| What is not kept | Nothing carries into the next run. Each run starts fresh; only follow-ups reuse their own run's history |
| Whose it is | Labeled by product (`actor_id` = `bottova` or `threadafix`), so every presenter sees the same history |
| Store | `medtech-thread-sessions` (bundle variable `session_store`) |
| Where it lives | Databricks provisions it in a managed Lakebase project, `databricks-internal-custom-agents`, database `session-medtech-thread-sessions`. You can browse it in the Lakebase UI, but read it through the API: the table layout isn't documented |
| Created by | The setup job's `session_store` task ([`setup_stores.py`](platform/src/agent_sessions/setup_stores.py)): creates the store if it's missing and grants the app's service principal `WRITE` |
| Used by | The app backend ([`agent_sessions.py`](platform/app/backend/agent_sessions.py)). The agents themselves are stateless: the backend sends them the history |
| Library | The Databricks SDK for Python (`databricks-sdk`), calling the documented REST API `/api/2.0/agents/session-stores/...`. No extra package |
| Reset demo | Keeps them: past runs stay in the sidebar across demos. To clear them, call `POST /api/conversations/reset` |
| If it's unavailable | Runs and follow-ups still work (the browser keeps the run's history); the sidebar says history isn't set up |

```mermaid
sequenceDiagram
  actor U as Presenter
  participant APP as App backend
  participant S as Session store<br/>(Agent Memory, Lakebase)
  participant A as Agent<br/>(Model Serving)
  U->>APP: run the agent
  APP->>S: start a session (actor = product)
  APP->>A: the question
  A-->>APP: tool calls, results, answer
  APP->>S: append the turn
  U->>APP: follow-up question (session id)
  APP->>S: read the session
  APP->>A: the run so far + the question
  A-->>APP: answer (reuses earlier tool results)
  APP->>S: append the turn
  U->>APP: Approve / Reject
  APP->>S: append the decision
  U->>APP: open the ☰ sidebar
  APP->>S: list sessions, read one
```

Backend routes: `GET /api/conversations/{agent}` (the list), `GET /api/conversations/{agent}/{id}` (one
transcript), `POST /api/conversations/{agent}/{id}/decision`, `POST /api/conversations/reset`.

---

## Install

### Prerequisites

- Databricks CLI v1.23 or later, logged in to the target workspace: `databricks auth login --profile DEFAULT`
- A workspace with Unity Catalog, serverless jobs, a SQL warehouse, Model Serving, Unity AI Gateway model
  services, Genie and AI/BI dashboards
- One service principal per agent (`supply-chain-agent-sp`, `quality-agent-sp`), each with a secret scope
  (`supply-chain-agent`, `quality-agent`) that holds `sp-client-id` and `sp-client-secret`. Each agent calls only
  its own model service as its own identity.
- Access to `system.ai.web_search` (the managed web-search MCP service; needs Enhanced Unity Gateway).
- The **Agent Memory Sessions** preview, turned on by a workspace admin under **Previews** (for conversation
  history; without it the app works, just without history).
- Node 20 or later (for the app), and [uv](https://docs.astral.sh/uv/) (for the tests)

### 1 · Configure

Set the variables in [`platform/databricks.yml`](platform/databricks.yml):

| Variable | Default |
|---|---|
| `catalog` / `schema` | `bldemos` / `medtech_digital_thread` |
| `warehouse_id` | the SQL warehouse used by the functions, the dashboard and Genie |
| `supply_chain_llm_destination` | `system.ai.databricks-gpt-5-4` |
| `quality_llm_destination` | `system.ai.databricks-gemini-3-8-flash` |
| `supply_chain_secret_scope` / `supply_chain_sp_application_id` | `supply-chain-agent` / supply-chain-agent-sp |
| `quality_secret_scope` / `quality_sp_application_id` | `quality-agent` / quality-agent-sp |
| `session_store` | `medtech-thread-sessions`, the Agent Memory session store for conversation history (keep in step with `SESSION_STORE` in `app/backend/app.yaml`) |

Set the workspace URL under `targets.dev.workspace.host`.

### 2 · Deploy and load the data

```bash
cd platform
databricks bundle validate --profile DEFAULT
databricks bundle deploy   --profile DEFAULT   # jobs, model services, app, dashboard, Genie space
databricks bundle run medtech_thread_setup --profile DEFAULT   # ~2 min: bronze → silver → gold → tools → checks
```

### 3 · Check the agents locally, then deploy them

Run each agent from your laptop against the real gateway, UC functions and web search. It prints every tool
call with timings and checks the answer, in seconds instead of a 20-minute deploy:

```bash
DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements src/agent/requirements-local.txt \
    python src/agent/local_check.py            # or: supply_chain_agent | quality_agent
databricks bundle run medtech_thread_agent --profile DEFAULT
```

The job runs once per agent, in parallel: it tests the gateway, runs the story, logs the agent with its Unity
Catalog resources, evaluates it with LLM judges, registers it and deploys it to Model Serving (kept warm).
It also creates the agent's trace experiment and its `<agent>_traces` view.

### 4 · Run the presenter app

Deployed: build the front end into the app source, then deploy and start the app.

```bash
(cd app/frontend && npm install && npm run build) && rm -rf app/backend/dist && cp -r app/frontend/dist app/backend/dist
databricks bundle deploy --profile DEFAULT && databricks bundle run medtech_thread_app --profile DEFAULT
```

Locally: run the backend, then the front end (Vite proxies `/api` to it).

```bash
(cd app/backend && DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements requirements.txt uvicorn app:app --port 8000)
cd app/frontend && npm run dev        # http://localhost:5273
```

Press **T** for the walkthrough and **Reset demo** to start over.

### 5 · Test

```bash
cd platform
# offline: data generator, mock tools, dashboard definition
uv run --no-project --with-requirements tests/requirements.txt pytest tests/test_generated_data.py tests/test_mock_tools.py
# everything, against the workspace
DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements tests/requirements.txt pytest tests
```

There are 81 tests. They cover the data, every story beat, the UC functions, Genie's query results, the
dashboard, the app/Genie parity and both served agents (answers, tool calls, latency). See [platform/tests/README.md](platform/tests/README.md).

### Change the data or the AI/BI assets

```bash
python platform/src/data/generate_data.py          # deterministic; about 700 rows into src/data/raw/
python platform/src/genie/build_genie_space.py     # writes the .geniespace.json
python platform/src/dashboards/build_dashboard.py  # writes the .lvdash.json
```

Then redeploy the bundle and rerun the setup job.

---

## Screenshots

| | |
|---|---|
| ![Bottava thread](images/02-bottava-thread.png) | ![Supply Chain Agent](images/03-supply-chain-agent.png) |
| Bottava Robot: one recalled motor puts 38 surgeries at risk | Supply Chain Agent: compares three options and recommends flying a motor from Brazil |
| ![Threadafix thread](images/04-threadafix-thread.png) | ![Command Center](images/01-command-center.png) |
| Threadafix Sutures: humid resin is making weak sutures on Line 3 | Command Center: two findings waiting for a person to approve |
