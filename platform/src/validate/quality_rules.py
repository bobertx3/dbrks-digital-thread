"""Data quality rules for the digital thread: business rules the silver tables and gold metric views must satisfy.

Each rule is (id, rule, SQL returning ONE row, expected values for that row).
`{fq}` is replaced with catalog.schema. Used by the setup job (data_quality_checks task) and by
tests/test_data_quality.py, so a data change that breaks a rule fails both.
"""

CHECKS = [
    # ── Bottava Robot · recalled motor ──────────────────────────────────────────────
    ("B1", "Supplier recalled VX-40 motor Lot-552 (and only that lot)",
     "SELECT count_if(is_recalled), max_by(lot_id, is_recalled), max_by(supplier, is_recalled) FROM {fq}.sc_component_lots_silver",
     [1, "Lot-552", "Voltaro Motion"]),
    ("B2", "31 robots in service; arms 1–3 each have a VX-40 motor",
     "SELECT count(DISTINCT robot_id), count_if(part_number = 'VX-40') FROM {fq}.mf_robot_builds_silver",
     [31, 93]),
    ("B3", "Only one robot is affected: arm 3 of Robot 17",
     "SELECT MEASURE(robots_affected), MEASURE(positions_affected) FROM {fq}.sc_recall_exposure_metric_view",
     [1, 1]),
    ("B4", "The recalled position is R-17 · Arm 3; arms 1–2 use another lot",
     "SELECT max_by(concat(robot_id, ' · ', position), lot_id = 'Lot-552'), "
     "count_if(robot_id = 'R-17' AND part_number = 'VX-40' AND lot_id <> 'Lot-552') FROM {fq}.mf_robot_builds_silver",
     ["R-17 · Arm 3", 2]),
    ("B5", "Robot 17 is at Lakeshore Medical Center, Chicago",
     "SELECT first(hospital_name), first(city) FROM {fq}.cl_procedures_silver WHERE robot_id = 'R-17'",
     ["Lakeshore Medical Center", "Chicago"]),
    ("B6", "38 surgeries at risk over the next 14 days; the first in 3 days",
     "SELECT MEASURE(surgeries_at_risk), MEASURE(first_surgery_at_risk_days), MEASURE(hospitals_at_risk) FROM {fq}.cl_surgery_risk_metric_view",
     [38, 3, 1]),
    ("B7", "All surgeries fall inside the 2-week window",
     "SELECT min(scheduled_days_from_today) >= 0 AND max(scheduled_days_from_today) <= 13 FROM {fq}.cl_procedures_silver",
     [True]),
    ("B8", "New motors are in Penang: ocean, ~36 days (around Africa)",
     "SELECT qty_on_hand, ship_mode, transit_days FROM {fq}.sc_spare_inventory_silver WHERE site_id = 'S-PEN' AND part_number = 'VX-40'",
     [40, "Ocean", 36]),
    ("B9", "Brazil has 6 certified spares: air, 2 days, $9K",
     "SELECT qty_on_hand, condition, transit_days, freight_cost_usd FROM {fq}.sc_spare_inventory_silver WHERE site_id = 'S-CAM' AND part_number = 'VX-40'",
     [6, "Certified spare", 2, 9000]),
    ("B10", "Brazil is the fastest site with stock (beats the first surgery)",
     "SELECT first(city) FROM (SELECT city FROM {fq}.sc_spare_inventory_silver WHERE part_number = 'VX-40' AND qty_on_hand > 0 ORDER BY transit_days LIMIT 1)",
     ["Campinas"]),
    ("B11", "The recall is an open, critical quality event",
     "SELECT severity, status, event_type FROM {fq}.qa_quality_events_silver WHERE lot_id = 'Lot-552'",
     ["Critical", "Open", "Supplier recall"]),
    # ── Threadafix Sutures · humid resin on Line 3 ──────────────────────────────────
    ("T1", "Only Lot-891 is out of spec: Line 3, 2,400 sutures",
     "SELECT MEASURE(lots_made) , MEASURE(units_out_of_spec) FROM {fq}.mf_line_quality_metric_view WHERE is_out_of_spec",
     [1, 2400]),
    ("T2", "Lot-891 fails viscosity 1.38, barb 0.24 mm, tensile 19.0 N; made today on Line 3",
     "SELECT line_id, resin_viscosity_dl_g, barb_depth_mm, tensile_strength_n, made_days_from_today FROM {fq}.mf_suture_lots_silver WHERE lot_id = 'Lot-891'",
     ["Line 3", 1.38, 0.24, 19.0, 0]),
    ("T3", "Lot-891 was made from resin Lot-318, which arrived in spec (1.61)",
     "SELECT s.resin_lot_id, r.receipt_viscosity_dl_g FROM {fq}.mf_suture_lots_silver s JOIN {fq}.sc_component_lots_silver r ON s.resin_lot_id = r.lot_id WHERE s.lot_id = 'Lot-891'",
     ["Lot-318", 1.61]),
    ("T4", "Every other lot passes all checks",
     "SELECT count_if(is_out_of_spec AND lot_id <> 'Lot-891') FROM {fq}.mf_suture_lots_silver",
     [0]),
    ("T5", "Resin storage humidity hit 64% for 9 hours, ~2 days ago",
     "SELECT max(value), count_if(is_out_of_spec), max(hours_ago) FILTER (WHERE is_out_of_spec) FROM {fq}.mf_plant_sensors_silver WHERE sensor_id = 'P03-RS-HUM'",
     [64.0, 9, 48]),
    ("T6", "The dehumidifier was tripped for the same 9 hours and runs now",
     "SELECT count_if(value = 0), max_by(value, -hours_ago) FROM {fq}.mf_plant_sensors_silver WHERE sensor_id = 'P03-RS-DHU'",
     [9, 1.0]),
    ("T7", "The extrusion room stayed in spec (the cause is storage, not the line)",
     "SELECT count_if(is_out_of_spec) FROM {fq}.mf_plant_sensors_silver WHERE sensor_id = 'P03-EX-HUM'",
     [0]),
    ("T8", "Lot-891 ships to Memphis DC tomorrow, filling 3 hospitals",
     "SELECT destination, ship_days_from_today, status, note FROM {fq}.ds_shipments_silver WHERE lot_id = 'Lot-891'",
     ["Memphis DC", 1, "Scheduled", "Fills 3 hospitals"]),
    ("T9", "Two critical open quality events in total (the recall and Lot-891)",
     "SELECT MEASURE(critical_open_events) FROM {fq}.qa_quality_event_metric_view",
     [2]),
    # ── Thread integrity: every silver key joins ─────────────────────────────────────
    ("L1", "Every built-in lot exists in supply",
     "SELECT count(1) FROM {fq}.mf_robot_builds_silver b LEFT ANTI JOIN {fq}.sc_component_lots_silver l ON b.lot_id = l.lot_id",
     [0]),
    ("L2", "Every booked robot exists in manufacturing",
     "SELECT count(1) FROM {fq}.cl_procedures_silver p LEFT ANTI JOIN {fq}.mf_robot_builds_silver b ON p.robot_id = b.robot_id",
     [0]),
    ("L3", "Bronze and silver row counts match for every entity",
     "SELECT count(1) FROM (" + " UNION ALL ".join(
         f"SELECT (SELECT count(1) FROM {{fq}}.{t}_bronze) = (SELECT count(1) FROM {{fq}}.{t}_silver) AS ok"
         for t in ("sc_component_lots", "sc_spare_inventory", "mf_robot_builds", "mf_suture_lots", "mf_plant_sensors",
                   "ds_shipments", "cl_procedures", "qa_quality_events")) + ") WHERE NOT ok",
     [0]),
]


def normalize(v):
    """Statement API returns strings; coerce to compare with expected values."""
    if v is None:
        return None
    if isinstance(v, (bool, int, float)):
        return v
    s = str(v)
    if s.lower() in ("true", "false"):
        return s.lower() == "true"
    try:
        f = float(s)
        return int(f) if f.is_integer() and "." not in s else f
    except ValueError:
        return s


def run_check(execute, fq: str, check) -> tuple[str, str, bool, list, list]:
    """execute(sql) -> first row as a list. Returns (id, rule, ok, expected, actual)."""
    cid, rule, sql, expected = check
    try:
        actual = [normalize(v) for v in execute(sql.format(fq=fq))]
    except Exception as e:  # report, don't stop
        actual = [f"ERROR: {e}"]
    ok = len(actual) == len(expected) and all(
        (abs(a - e) < 1e-6 if isinstance(e, float) and isinstance(a, (int, float)) else a == e)
        for a, e in zip(actual, expected))
    return cid, rule, ok, expected, actual


def run_checks(execute, fq: str) -> list[tuple[str, str, bool, list, list]]:
    return [run_check(execute, fq, c) for c in CHECKS]
