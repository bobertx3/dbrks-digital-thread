# Medtech Digital Thread · Databricks build

One bundle (`databricks.yml`) deploys everything into `bldemos.medtech_digital_thread`.

```bash
cd platform
databricks bundle deploy --profile DEFAULT
databricks bundle run medtech_thread_setup --profile DEFAULT   # ~2 min: data → gold → agent tools
databricks bundle run medtech_thread_agent --profile DEFAULT   # test, evaluate, register, deploy the agent
```

## What gets built

| Layer | Objects |
|---|---|
| Bronze → silver, by domain | `sc_component_lots`, `sc_spare_inventory` · `mf_robot_builds`, `mf_suture_lots`, `mf_plant_sensors` · `ds_shipments` · `cl_procedures` · `qa_quality_events` (each `_bronze` and `_silver`) |
| Gold (metric views) | `sc_recall_exposure_metrics`, `mf_line_quality_metrics`, `mf_plant_environment_metrics`, `ds_shipment_metrics`, `cl_surgery_risk_metrics`, `qa_quality_event_metrics` |
| Agent tools (UC functions) | `get_open_quality_events`, `trace_lineage`, `get_surgeries`, `get_spare_inventory`, `check_line_spec`, `plant_sensors` |
| Mock tools (Python, hard-coded) | `check_weather`, `search_news`, `simulate_options` — same answers every run |
| Unity AI Gateway | model service `digital_thread_llm` → Claude Sonnet 5.5 (inference table `digital_thread_llm_payload`) |
| Agent | `digital_thread_agent` (LangChain tool-calling `ResponsesAgent`), registered in UC and served on Model Serving |
| AI/BI | dashboard **Medtech Digital Thread** · Genie space **Medtech Digital Thread** |

Lineage: bronze → silver (CTAS) → gold metric views, which join across domains
(e.g. `cl_surgery_risk_metrics` reads procedures + robot builds + component lots).

## Sample data

About 700 rows, generated deterministically by `src/data/generate_data.py` into `src/data/raw/<domain>/*.csv`
(committed). Time is relative (`*_days_from_today`, `hours_ago`), so the story reads the same whenever the demo runs.

## Configuration

`databricks.yml` variables: `catalog`, `schema`, `warehouse_id`, `llm_destination`, and the service principal the
served agent uses for gateway calls (`llm_secret_scope`, `llm_sp_application_id`, reusing the WeatherWise demo's
`weatherwise-agent-llm-sp`; Model Serving auth passthrough does not cover model services).

Regenerate the Genie space or dashboard JSON after editing their builders:
`python src/genie/build_genie_space.py`, `python src/dashboards/build_dashboard.py`.

## Tests

`tests/` has 70 tests: offline (data generator, mock tools, dashboard definition) and workspace (narrative checks,
UC functions, dashboard, Genie, the served agent). The setup job also ends with `validate_narrative`, which fails the run if the data stops telling
the story. See [tests/README.md](tests/README.md).
