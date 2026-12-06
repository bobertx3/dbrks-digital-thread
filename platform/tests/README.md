# Tests

```bash
cd platform
# offline only (no workspace): data generator + mock tools
uv run --no-project --with-requirements tests/requirements.txt pytest tests/test_generated_data.py tests/test_mock_tools.py
# everything, against the workspace (choose the profile explicitly)
DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements tests/requirements.txt pytest tests
```

Workspace tests skip unless `DATABRICKS_CONFIG_PROFILE` is set. Overrides: `TARGET_CATALOG`, `TARGET_SCHEMA`,
`WAREHOUSE_ID`, `GENIE_SPACE_ID`, `AGENT_ENDPOINT`. Last full run: **84 passed** in about 2.5 minutes.

| File | Where | What it proves |
|---|---|---|
| `test_generated_data.py` (6) | offline | The generator is deterministic (regenerating gives identical CSVs); the data is small (< 1,000 rows); there are no calendar-date columns; R-17 has 38 surgeries with the first in 3 days; only R-17 arm 3 has Lot-552; Lot-891 is the only weak lot |
| `test_mock_tools.py` (9) | offline | `check_weather`: the Plant 03 storm 2 days ago, calm elsewhere, the same answer every call. `search_news`: Cape of Good Hope reroute, Voltaro recall notice, nothing for unrelated queries. `simulate_options`: recommends Brazil by air ($9K, 0 surgeries delayed) and pausing Line 3 ($31K, 0 weak sutures shipped), and copes with a missing or fuzzy scenario |
| `test_data_narrative.py` (23) | workspace | Every story beat, checked on the deployed silver tables and gold metric views. See `src/validate/narrative_checks.py` (B = Bottava, T = Threadafix, L = thread integrity) |
| `test_uc_functions.py` (8) | workspace | Each agent tool returns the story: `trace_lineage` walks Lot-552 to R-17 arm 3, then 38 surgeries, then the recall event, and walks Lot-891 back to resin Lot-318 and forward to shipment SH-9001; `get_surgeries` totals 38; `get_spare_inventory` lists Brazil first; `check_line_spec` fails Lot-891 on all 3 checks and passes a good lot; `plant_sensors` shows 9 hours at 64% |
| `test_genie.py` (9) | workspace | The Genie space answers the 9 demo questions. Each test checks the values in Genie's **query result** (R-17/Arm 3, 38, Campinas/2 days, Lot-891/Lot-318, 9 hours, day 3 = 5 surgeries, SH-9002 in 35 days, SH-9001 to Memphis DC, QE-2042/QE-2043), not just its prose |
| `test_app_genie_parity.py` (11) | offline + workspace | The app's canned Ask Genie uses the same questions, in the same order, with the same SQL as the Genie space's examples, and that SQL on the deployed tables returns exactly the rows the app shows |
| `test_dashboard.py` (15) | offline + workspace | The definition is well formed: every widget field maps to a dataset column, spec versions are right, queries use bare table names, and the layout fits 12 columns with no overlaps. The deployed copy matches the repo, targets `bldemos.medtech_digital_thread` and is published. All 7 dataset queries return rows; the KPIs read 38 / 3 days / 1 / 31 / 2,400 / 2; the bar chart puts all 38 surgeries on Robot 17 |
| `test_agent_endpoint.py` (3) | workspace | The served agent tells both stories with the key facts, with no tool errors. Answers are 130 words or fewer, have no calendar dates and no tool names, and the right recommendation appears only in the right story; a simple question gets a direct answer with no recommendation |

## Also run automatically

- **Setup job → `validate_narrative` task:** runs the same 23 narrative checks after every data load, and fails the job if any story beat breaks.
- **Agent job → evaluation:** `mlflow.genai.evaluate` on 5 cases in `src/agent/agent_deploy.py`. Correctness checks expected facts; LLM judges (Claude Sonnet 5.5) check that the answer leads with the insight, stays short and plain, uses relative time only, and has no internals or chit-chat. Results for the current agent (v3) are in the MLflow experiment `medtech_digital_thread_agent`.
