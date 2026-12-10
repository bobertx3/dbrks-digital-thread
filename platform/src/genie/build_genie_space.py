"""Writes medtech_digital_thread.geniespace.json (the serialized Genie space the bundle deploys).

    python platform/src/genie/build_genie_space.py

Kept as code so ids are stable and lists are sorted the way the Genie API requires.
"""
import json
from pathlib import Path

FQ = "bldemos.medtech_digital_thread"
_n = iter(range(1, 1000))


def gid(prefix: str) -> str:
    return f"{prefix}{next(_n):0{32 - len(prefix)}x}"


TABLES = ["cl_procedures_silver", "ds_shipments_silver", "mf_plant_sensors_silver", "mf_robot_builds_silver",
          "mf_suture_lots_silver", "qa_quality_events_silver", "sc_component_lots_silver", "sc_spare_inventory_silver"]
METRIC_VIEWS = ["cl_surgery_risk_metric_view", "ds_shipment_metric_view", "mf_line_quality_metric_view",
                "mf_plant_environment_metric_view", "qa_quality_event_metric_view", "sc_recall_exposure_metric_view"]

# The demo questions, in the order the app shows them (the app shows the first 2 per product).
# The app's canned Ask Genie answers (app/src/medtech/data.ts) use these exact questions and SQL;
# tests/test_app_genie_parity.py keeps the two in step.
DEMO = {
    "bottava": [
        ("Which robots carry a recalled part, and in which arm?",
         f"SELECT robot_id, position, lot_id, supplier, MEASURE(positions_affected) AS recalled_positions\n"
         f"FROM {FQ}.sc_recall_exposure_metric_view\nWHERE is_recalled\nGROUP BY ALL\nORDER BY robot_id"),
        ("Where are VX-40 spare motors, and how fast can each reach Chicago?",
         f"SELECT site_name, city, country, qty_on_hand, condition, ship_mode, transit_days, freight_cost_usd\n"
         f"FROM {FQ}.sc_spare_inventory_silver\nWHERE part_number = 'VX-40' AND qty_on_hand > 0\nORDER BY transit_days"),
        ("Surgeries booked on Robot R-17 by day",
         f"SELECT days_from_today, MEASURE(surgeries_booked) AS surgeries\nFROM {FQ}.cl_surgery_risk_metric_view\n"
         f"WHERE robot_id = 'R-17'\nGROUP BY ALL\nORDER BY days_from_today"),
        ("Which Bottava shipments are in transit, and when do they arrive?",
         f"SELECT shipment_id, lot_id, mode, origin, destination, arrival_days_from_today, note\n"
         f"FROM {FQ}.ds_shipments_silver\nWHERE product = 'Bottava Robot' AND status = 'In transit'\nORDER BY arrival_days_from_today"),
    ],
    "threadafix": [
        ("How many hours was resin storage humidity above 40% in the last 3 days?",
         f"SELECT area, MEASURE(hours_out_of_spec) AS hours_above_40_pct, MEASURE(max_value) AS max_humidity_pct\n"
         f"FROM {FQ}.mf_plant_environment_metric_view\nWHERE metric = 'Relative humidity' AND area = 'Resin storage'\nGROUP BY ALL"),
        ("Which suture lots are out of spec, and which resin lot were they made from?",
         f"SELECT lot_id, line_id, resin_lot_id, MEASURE(units_out_of_spec) AS weak_sutures, MEASURE(avg_viscosity) AS viscosity,\n"
         f"       MEASURE(avg_receipt_viscosity) AS viscosity_at_receipt, MEASURE(min_tensile) AS tensile_n\n"
         f"FROM {FQ}.mf_line_quality_metric_view\nWHERE is_out_of_spec\nGROUP BY ALL"),
        ("Where is Lot-891 scheduled to ship?",
         f"SELECT shipment_id, mode, origin, destination, ship_days_from_today, arrival_days_from_today, status, note\n"
         f"FROM {FQ}.ds_shipments_silver\nWHERE lot_id = 'Lot-891'"),
        ("Which Threadafix quality events are open?",
         f"SELECT event_id, event_type, severity, lot_id, title, opened_days_from_today\n"
         f"FROM {FQ}.qa_quality_events_silver\nWHERE product = 'Threadafix Sutures' AND status = 'Open'\nORDER BY severity, event_id"),
    ],
}
EXTRA = [  # also in the space, not in the app
    ("How many surgeries are booked on robots with a recalled part in the next 2 weeks?",
     f"SELECT robot_id, hospital_name, MEASURE(surgeries_at_risk) AS surgeries_at_risk,\n"
     f"       MEASURE(first_surgery_at_risk_days) AS first_surgery_in_days\n"
     f"FROM {FQ}.cl_surgery_risk_metric_view\nWHERE has_recalled_part\nGROUP BY ALL"),
]
EXAMPLES = [qs for p in ("bottava", "threadafix") for qs in DEMO[p]] + EXTRA
QUESTIONS = [q for q, _ in EXAMPLES]

TEXT = """This space covers one digital thread across five stages for two products.
Stages and table prefixes: Supply (sc_), Manufacturing (mf_), Distribution (ds_), Clinical (cl_), Quality (qa_).
Products: Bottava Robot (surgical robot; arms 1-3 each have a VX-40 servo motor) and Threadafix Sutures (made at Plant 03, San Lorenzo, Puerto Rico, Lines 1-3).
Prefer the metric views (*_metric_view) for counts and KPIs; use MEASURE(<measure>) and GROUP BY ALL.
Time is relative: columns named *_days_from_today are days from today (negative = past); hours_ago is hours before now. Show relative time ("in 3 days") unless the user asks for dates.
Joins: mf_robot_builds_silver.lot_id = sc_component_lots_silver.lot_id; cl_procedures_silver.robot_id = mf_robot_builds_silver.robot_id; mf_suture_lots_silver.resin_lot_id = sc_component_lots_silver.lot_id; ds_shipments_silver.lot_id = mf_suture_lots_silver.lot_id; qa_quality_events_silver.lot_id = any lot_id.
A robot is "at risk" when any of its positions has a lot with is_recalled = true. "Weak sutures" = suture lots with is_out_of_spec = true.
Specs: resin viscosity 1.52-1.68 dL/g, barb depth <= 0.20 mm, tensile >= 22 N, resin storage humidity <= 40%.
All data is synthetic demo data."""


space = {
    "version": 2,
    "config": {"sample_questions": sorted([{"id": gid("a"), "question": [q]} for q in QUESTIONS], key=lambda x: x["id"])},
    "data_sources": {
        "tables": sorted([{"identifier": f"{FQ}.{t}"} for t in TABLES], key=lambda x: x["identifier"]),
        "metric_views": sorted([{"identifier": f"{FQ}.{m}"} for m in METRIC_VIEWS], key=lambda x: x["identifier"]),
    },
    "instructions": {
        "text_instructions": [{"id": gid("b"), "content": [TEXT]}],
        "example_question_sqls": sorted([{"id": gid("c"), "question": [q], "sql": [s]} for q, s in EXAMPLES],
                                        key=lambda x: x["id"]),
    },
}
out = Path(__file__).parent / "medtech_digital_thread.geniespace.json"
out.write_text(json.dumps(space, indent=1, ensure_ascii=False) + "\n")
print("wrote", out)
