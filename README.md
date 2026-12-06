# Medtech Digital Thread Intelligence

![Command Center](images/01-command-center.png)

A demo of one governed digital thread on Databricks that connects five stages for every product:
**Supply → Manufacturing → Distribution → Clinical → Quality**. Two agents watch the thread, find a
problem early, and propose a fix. A named person approves every action.

| Product | What goes wrong | What the agent recommends |
|---|---|---|
| **Bottava Robot** (surgical robot) | A supplier recalls VX-40 motor Lot-552. Only Robot 17, arm 3, at Lakeshore Medical Center in Chicago carries it, and 38 surgeries are booked in the next 2 weeks. The first is in 3 days. Ocean freight from Penang takes about 36 days because ships are going around the Cape of Good Hope. | **Supply Chain Agent:** fly a certified spare from Campinas, Brazil (2 days, $9K, no surgery cancelled). Needs approval from the Service Logistics Lead. |
| **Threadafix Sutures** (barbed sutures, Plant 03, Puerto Rico) | A tropical storm tripped the dehumidifier 2 days ago. Resin storage humidity hit 64%, and resin Lot-318 lost viscosity. Line 3's Lot-891 has deep barbs and fails tensile strength. It is due to ship to the Memphis distribution center (DC) tomorrow. | **Quality Agent:** pause Line 3, hold Lot-891 and fix the dehumidifier ($31K, no weak sutures shipped). Needs approval from the Plant 03 Quality Lead. |

> **Demo only. All data is synthetic.** Weather, news and the options simulator are hard-coded, so the
> story plays the same way every time. All times are relative ("in 3 days", "2 days ago").

The leave-behind is [medtech-digital-thread-solution-brief.pdf](medtech-digital-thread-solution-brief.pdf).

---

## What is in the repo

| Folder | What it is |
|---|---|
| `app/` | The presenter app (React + Vite). It has a Command Center, a per-product digital thread, an agent replay with approval, work orders, Ask Genie, a knowledge graph and a guided walkthrough. It runs on mock data in the browser; its agent replay and Ask Genie are canned so they repeat exactly. Ask Genie uses the same questions, SQL and results as the live Genie space, so you can ask the same thing in Genie itself. |
| `platform/` | The real Databricks build, deployed as one Databricks Asset Bundle (DAB). It has the data, the gold metric views, the agent tools, a Unity AI Gateway model service, the LangChain agent, an AI/BI dashboard, a Genie space and the tests. |
| `images/` | Screenshots used here and in the solution brief |
| `inputs/`, `estimates/` | Discovery notes and the cost estimate the demo was shaped from |

---

## Architecture

### The whole solution

```mermaid
flowchart LR
  subgraph SRC["Source systems (synthetic CSVs)"]
    S1["Supplier and recall data (SAP)"]
    S2["Build records and line sensors (MES)"]
    S3["Shipments"]
    S4["Surgery schedules"]
    S5["Quality events (QMS)"]
  end

  subgraph UC["Unity Catalog · bldemos.medtech_digital_thread"]
    B["Bronze<br/>*_bronze"] --> SV["Silver<br/>*_silver<br/>primary keys"]
    SV --> G["Gold<br/>6 metric views"]
    SV --> F["6 UC functions<br/>(agent tools)"]
  end

  subgraph AI["AI"]
    GW["Unity AI Gateway<br/>digital_thread_llm<br/>→ Claude Sonnet 5.5"]
    AG["Digital Thread Agent<br/>LangChain ResponsesAgent<br/>on Model Serving"]
    MK["Mock tools<br/>check_weather · search_news<br/>simulate_options"]
  end

  subgraph BI["AI/BI"]
    D["Dashboard"]
    GN["Genie space"]
  end

  SRC --> B
  G --> D
  G --> GN
  SV --> GN
  AG --> F
  AG --> MK
  AG --> GW
  AG --> P(["Recommendation<br/>+ named approver"])
```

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

  a2 & c2 --> M1[[sc_recall_exposure_metrics]]
  g2 & c2 & a2 --> M2[[cl_surgery_risk_metrics]]
  d2 & a2 --> M3[[mf_line_quality_metrics]]
  e2 --> M4[[mf_plant_environment_metrics]]
  f2 --> M5[[ds_shipment_metrics]]
  h2 --> M6[[qa_quality_event_metrics]]
```

Bronze tables are named `<table>_bronze`. The diagram drops the suffix to save space.

### The setup job

`medtech-digital-thread-setup` runs the five domains in parallel, then builds gold, then the agent tools,
then checks that the data still tells the story. The run takes about 2 minutes on serverless.

```mermaid
flowchart LR
  sc[supply_chain] & mf[manufacturing] & ds[distribution] & cl[clinical] & qa[quality] --> gold[gold_metric_views]
  gold --> fn[agent_uc_functions]
  fn --> v[validate_narrative<br/>23 story checks]
```

### How the agent answers

```mermaid
sequenceDiagram
  actor U as Presenter
  participant A as Digital Thread Agent<br/>(Model Serving)
  participant G as Unity AI Gateway<br/>digital_thread_llm
  participant T as Tools
  U->>A: "A supplier recalled a motor lot. What is at risk?"
  A->>G: plan (Claude Sonnet 5.5)
  G-->>A: call tools
  par in parallel
    A->>T: get_open_quality_events · trace_lineage(Lot-552)
    A->>T: get_surgeries(R-17) · get_spare_inventory(VX-40)
    A->>T: search_news("ocean freight Asia US") (mock)
  end
  A->>T: simulate_options("robot_recall") (mock)
  T-->>A: results (UC functions run on the SQL warehouse)
  A->>G: write the answer
  A-->>U: Insight, 3 bullets, "Recommended: fly from Brazil, $9K. Needs approval from the Service Logistics Lead."
```

| Agent tool | Type | What it returns |
|---|---|---|
| `get_open_quality_events` | UC function | Open recalls and quality events |
| `trace_lineage(lot)` | UC function | The lot across all five stages: supplier, build, shipments, surgeries, quality events |
| `get_surgeries(robot)` | UC function | Surgeries booked in the next 14 days |
| `get_spare_inventory(part)` | UC function | Spares by site, transport mode, transit days and cost |
| `check_line_spec(lot)` | UC function | Station checks against spec (viscosity, barb depth, tensile strength) |
| `plant_sensors(hours)` | UC function | Plant 03 humidity and dehumidifier readings |
| `check_weather(place)` | Python (mock) | The San Lorenzo storm 2 days ago; calm everywhere else |
| `search_news(query)` | Python (mock) | Cape of Good Hope reroute, air cargo capacity, the Voltaro recall, resin news |
| `simulate_options(scenario)` | Python (mock) | Options with cost and impact, and which one is recommended |

The served agent calls the AI Gateway as a service principal. Its credentials come from a secret scope,
because Model Serving auth passthrough does not cover model services. Traces and evaluation results go to
the MLflow experiment `medtech_digital_thread_agent`.

---

## Install

### Prerequisites

- Databricks CLI v1.23 or later, logged in to the target workspace: `databricks auth login --profile DEFAULT`
- A workspace with Unity Catalog, serverless jobs, a SQL warehouse, Model Serving, Unity AI Gateway model
  services, Genie and AI/BI dashboards
- A service principal with a secret scope that holds `sp-client-id` and `sp-client-secret`. The agent uses
  it to call the gateway.
- Node 20 or later (for the app), and [uv](https://docs.astral.sh/uv/) (for the tests)

### 1 · Configure

Set the variables in [`platform/databricks.yml`](platform/databricks.yml):

| Variable | Default |
|---|---|
| `catalog` / `schema` | `bldemos` / `medtech_digital_thread` |
| `warehouse_id` | the SQL warehouse used by the functions, the dashboard and Genie |
| `llm_destination` | `system.ai.databricks-claude-sonnet-5-5` |
| `llm_secret_scope` / `llm_sp_application_id` | the service principal the served agent uses |

Set the workspace URL under `targets.dev.workspace.host`.

### 2 · Deploy and load the data

```bash
cd platform
databricks bundle validate --profile DEFAULT
databricks bundle deploy   --profile DEFAULT   # jobs, model service, dashboard, Genie space
databricks bundle run medtech_thread_setup --profile DEFAULT   # ~2 min: bronze → silver → gold → tools → checks
```

### 3 · Build and serve the agent

```bash
databricks bundle run medtech_thread_agent --profile DEFAULT
```

This job tests the gateway and runs both stories. It then logs the agent with its Unity Catalog
resources, evaluates it with LLM judges, registers it to Unity Catalog and deploys it to Model Serving
(scale to zero). The first deploy takes about 20 minutes. The endpoint name is
`agents_bldemos-medtech_digital_thread-digital_thread_agent`.

### 4 · Run the presenter app

```bash
cd app
npm install
npm run dev        # http://localhost:5273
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

There are 84 tests. They cover the data, every story beat, the UC functions, Genie's query results, the
dashboard and the served agent. See [platform/tests/README.md](platform/tests/README.md).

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
