# Medtech Digital Thread · Databricks build

One bundle (`databricks.yml`) deploys everything into `bldemos.medtech_digital_thread`.

```bash
cd platform
databricks bundle deploy --profile DEFAULT
databricks bundle run medtech_thread_setup --profile DEFAULT   # ~2 min: data → gold → agent tools
python src/agent/local_check.py  # (see below) check both agents locally first
databricks bundle run medtech_thread_agent --profile DEFAULT   # test, evaluate, register, deploy both agents
databricks bundle run medtech_thread_app --profile DEFAULT     # the presenter app (build app/ into src/app_server/dist first)
```

## What gets built

| Layer | Objects |
|---|---|
| Bronze → silver, by domain | `sc_component_lots`, `sc_spare_inventory` · `mf_robot_builds`, `mf_suture_lots`, `mf_plant_sensors` · `ds_shipments` · `cl_procedures` · `qa_quality_events` (each `_bronze` and `_silver`) |
| Gold (metric views) | `sc_recall_exposure_metric_view`, `mf_line_quality_metric_view`, `mf_plant_environment_metric_view`, `ds_shipment_metric_view`, `cl_surgery_risk_metric_view`, `qa_quality_event_metric_view` |
| Agent tools (UC functions) | one-call briefings `recall_briefing`, `lot_briefing`; detail `get_open_quality_events`, `trace_lineage`, `get_surgeries`, `get_spare_inventory`, `check_line_spec`, `plant_sensors` |
| Other tools | `system.ai.web_search` (managed MCP, live) · Python mocks `check_weather`, `simulate_options` (same answers every run) |
| Unity AI Gateway | `supply_chain_llm` → OpenAI GPT-5.4 · `quality_llm` → Google Gemini 3.8 Flash (each with its own inference table) |
| Agents | `supply_chain_agent`, `quality_agent` (LangChain tool-calling `ResponsesAgent`s on a shared `agent_core.py`), each registered in UC, served on Model Serving, traced to its own `<agent>_traces` tables |
| App | Databricks App `medtech-digital-thread` (`src/app_server`): serves the React app and streams both agents |
| Conversation history | Agent Memory session store `medtech-thread-sessions` (Beta, managed, on Lakebase): each agent run is one conversation (question, tool calls, answer, follow-ups, approve/reject). The Agent tab's **Conversations** view lists them like a chat sidebar; follow-ups reload them. Nothing carries into the next run. Labeled by product (`bottova`, `threadafix`). Created by the setup job's `session_store` task, which grants the app WRITE. A workspace admin must turn on **Agent Memory Sessions** under Previews. Optional: without it, runs work as before. |
| AI/BI | dashboard **Medtech Digital Thread** · Genie space **Medtech Digital Thread** |

Lineage: bronze → silver (CTAS) → gold metric views, which join across domains
(e.g. `cl_surgery_risk_metric_view` reads procedures + robot builds + component lots).

## Sample data

About 700 rows, generated deterministically by `src/data/generate_data.py` into `src/data/raw/<domain>/*.csv`
(committed). Time is relative (`*_days_from_today`, `hours_ago`), so the story reads the same whenever the demo runs.

## Configuration

`databricks.yml` variables: `catalog`, `schema`, `warehouse_id`, `session_store` (keep in step with `src/app_server/app.yaml`), `supply_chain_llm_destination`, `quality_llm_destination`, and each agent's own
service principal for gateway calls: `supply_chain_secret_scope` / `supply_chain_sp_application_id` (supply-chain-agent-sp)
and `quality_secret_scope` / `quality_sp_application_id` (quality-agent-sp). Model Serving auth passthrough does not cover
model services, so each SP gets EXECUTE on its own model service only.

Regenerate the Genie space or dashboard JSON after editing their builders:
`python src/genie/build_genie_space.py`, `python src/dashboards/build_dashboard.py`.

## Tests

`tests/` has 81 tests: offline (data generator, mock tools, dashboard definition) and workspace (data quality rules,
UC functions, dashboard, Genie, the served agent). The setup job also ends with `data_quality_checks`, which fails the run if any data quality rule breaks. See [tests/README.md](tests/README.md).
