"""Writes medtech_digital_thread.lvdash.json (AI/BI dashboard deployed by the bundle).

    python platform/src/dashboards/build_dashboard.py

Queries use bare names; the bundle sets dataset_catalog / dataset_schema.
"""
import json
from pathlib import Path


def ds(name, display, sql):
    return {"name": name, "displayName": display, "queryLines": [l + "\n" for l in sql.strip().splitlines()]}


datasets = [
    ds("kpis", "Headline KPIs", """
SELECT (SELECT MEASURE(surgeries_at_risk) FROM cl_surgery_risk_metric_view) AS surgeries_at_risk,
       (SELECT MEASURE(first_surgery_at_risk_days) FROM cl_surgery_risk_metric_view) AS first_surgery_days,
       (SELECT MEASURE(robots_affected) FROM sc_recall_exposure_metric_view) AS robots_affected,
       (SELECT MEASURE(robots_in_service) FROM sc_recall_exposure_metric_view) AS robots_in_service,
       (SELECT MEASURE(units_out_of_spec) FROM mf_line_quality_metric_view) AS weak_sutures,
       (SELECT MEASURE(critical_open_events) FROM qa_quality_event_metric_view) AS critical_open_events,
       (SELECT MEASURE(open_events) FROM qa_quality_event_metric_view WHERE product = 'Bottava Robot') AS bottava_open_events,
       (SELECT MEASURE(open_events) FROM qa_quality_event_metric_view WHERE product = 'Threadafix Sutures') AS threadafix_open_events,
       (SELECT MEASURE(hours_out_of_spec) FROM mf_plant_environment_metric_view
        WHERE metric = 'Relative humidity' AND area = 'Resin storage') AS humidity_hours_out"""),
    ds("surgeries", "Surgeries booked, next 14 days", """
SELECT scheduled_date,
       CASE WHEN has_recalled_part THEN 'Robot 17 · recalled motor' ELSE 'Other robots' END AS robot_group,
       MEASURE(surgeries_booked) AS surgeries
FROM cl_surgery_risk_metric_view
GROUP BY ALL"""),
    ds("humidity", "Plant 03 humidity, last 72 hours", """
SELECT reading_hour, area AS series, MEASURE(avg_value) AS humidity_pct
FROM mf_plant_environment_metric_view
WHERE metric = 'Relative humidity' AND area <> 'Outdoor'
GROUP BY ALL
UNION ALL
SELECT DISTINCT reading_hour, 'Limit (40%)', 40.0
FROM mf_plant_environment_metric_view"""),
    ds("thread", "Recalled lot, traced", "SELECT stage, node, detail FROM trace_lineage('Lot-552')"),
    ds("spares", "VX-40 spares", """
SELECT site_name, city, country, qty_on_hand, condition, ship_mode, transit_days, freight_cost_usd
FROM sc_spare_inventory_silver
WHERE part_number = 'VX-40'
ORDER BY qty_on_hand = 0, transit_days"""),
    ds("lots", "Suture lots, last 7 days", """
SELECT lot_id, line_id, resin_lot_id, made_days_from_today, resin_viscosity_dl_g, barb_depth_mm,
       tensile_strength_n, status
FROM mf_suture_lots_silver
ORDER BY made_days_from_today DESC, line_id DESC"""),
    ds("events", "Open quality events", """
SELECT severity, product, event_type, lot_id, title, opened_days_from_today
FROM qa_quality_events_silver
WHERE status = 'Open' AND product = 'Threadafix Sutures'
ORDER BY CASE severity WHEN 'Critical' THEN 0 WHEN 'Major' THEN 1 ELSE 2 END"""),
]


def text(name, lines, x, y, w, h):
    return {"widget": {"name": name, "multilineTextboxSpec": {"lines": lines}}, "position": {"x": x, "y": y, "width": w, "height": h}}


def counter(name, dataset, field, title, desc, x, y):
    return {"widget": {"name": name,
                       "queries": [{"name": "main_query", "query": {"datasetName": dataset,
                                    "fields": [{"name": field, "expression": f"`{field}`"}], "disaggregated": True}}],
                       "spec": {"version": 2, "widgetType": "counter",
                                "encodings": {"value": {"fieldName": field, "displayName": title}},
                                "frame": {"showTitle": True, "title": title, "showDescription": True, "description": desc}}},
            "position": {"x": x, "y": y, "width": 3, "height": 3}}


def table(name, dataset, cols, title, x, y, w, h):
    return {"widget": {"name": name,
                       "queries": [{"name": "main_query", "query": {"datasetName": dataset,
                                    "fields": [{"name": c, "expression": f"`{c}`"} for c, _ in cols], "disaggregated": True}}],
                       "spec": {"version": 2, "widgetType": "table",
                                "encodings": {"columns": [{"fieldName": c, "displayName": d} for c, d in cols]},
                                "frame": {"showTitle": True, "title": title}}},
            "position": {"x": x, "y": y, "width": w, "height": h}}


CORAL, SLATE, BLUE, AMBER, GREEN = "#EB4A33", "#5B6B75", "#7AAAE6", "#F0B652", "#4CC38A"

SUB = "Synthetic demo data; days are relative to today. Every number comes from the gold metric views in Unity Catalog."

bottava = [
    text("h_bottava", ["## Bottava Robot · a recalled motor\n", "\n",
                       "Voltaro recalled VX-40 Lot-552. The thread matches it to arm 3 of Robot 17, which has 38 surgeries booked. " + SUB],
         0, 0, 12, 2),
    counter("kpi_surgeries", "kpis", "surgeries_at_risk", "Surgeries at risk", "Booked on a robot with a recalled part · next 14 days", 0, 2),
    counter("kpi_first", "kpis", "first_surgery_days", "First surgery at risk", "Days from today", 3, 2),
    counter("kpi_robots", "kpis", "robots_affected", "Robots affected", "Of 31 in service", 6, 2),
    counter("kpi_b_events", "kpis", "bottava_open_events", "Open quality events", "Bottava Robot", 9, 2),
    {"widget": {"name": "surgeries_chart",
                "queries": [{"name": "main_query", "query": {"datasetName": "surgeries", "fields": [
                    {"name": "scheduled_date", "expression": "`scheduled_date`"},
                    {"name": "robot_group", "expression": "`robot_group`"},
                    {"name": "sum(surgeries)", "expression": "SUM(`surgeries`)"}], "disaggregated": False}}],
                "spec": {"version": 3, "widgetType": "bar",
                         "encodings": {"x": {"fieldName": "scheduled_date", "scale": {"type": "temporal"}, "displayName": "Day"},
                                       "y": {"fieldName": "sum(surgeries)", "scale": {"type": "quantitative"}, "displayName": "Surgeries"},
                                       "color": {"fieldName": "robot_group", "scale": {"type": "categorical", "mappings": [
                                           {"value": "Robot 17 · recalled motor", "color": CORAL},
                                           {"value": "Other robots", "color": "#B8C2C8"}]}, "displayName": "Robot"}},
                         "frame": {"showTitle": True, "title": "Surgeries booked over the next 14 days",
                                   "showDescription": True, "description": "Coral = surgeries on Robot 17, which carries the recalled motor"}}},
     "position": {"x": 0, "y": 5, "width": 7, "height": 6}},
    table("thread_table", "thread", [("stage", "Stage"), ("node", "Where"), ("detail", "Detail")],
          "Lot-552, traced across the thread", 7, 5, 5, 6),
    table("spares_table", "spares", [("site_name", "Site"), ("city", "City"), ("country", "Country"), ("qty_on_hand", "On hand"),
                                     ("condition", "Condition"), ("ship_mode", "Mode"), ("transit_days", "Days to Chicago"),
                                     ("freight_cost_usd", "Freight ($)")],
          "Where to get a VX-40 motor", 0, 11, 12, 4),
]

threadafix = [
    text("h_threadafix", ["## Threadafix Sutures · humid resin on Line 3\n", "\n",
                          "A storm tripped the resin storage dehumidifier 2 days ago. Humidity hit 64% for 9 hours, and Line 3 is making weak sutures. " + SUB],
         0, 0, 12, 2),
    counter("kpi_sutures", "kpis", "weak_sutures", "Weak sutures", "Out-of-spec units on Line 3", 0, 2),
    counter("kpi_humidity", "kpis", "humidity_hours_out", "Hours above 40% humidity", "Resin storage · last 72 hours", 3, 2),
    counter("kpi_events", "kpis", "critical_open_events", "Critical quality events", "Open now, both products", 6, 2),
    counter("kpi_t_events", "kpis", "threadafix_open_events", "Open quality events", "Threadafix Sutures", 9, 2),
    {"widget": {"name": "humidity_chart",
                "queries": [{"name": "main_query", "query": {"datasetName": "humidity", "fields": [
                    {"name": "reading_hour", "expression": "`reading_hour`"},
                    {"name": "series", "expression": "`series`"},
                    {"name": "avg(humidity_pct)", "expression": "AVG(`humidity_pct`)"}], "disaggregated": False}}],
                "spec": {"version": 3, "widgetType": "line",
                         "encodings": {"x": {"fieldName": "reading_hour", "scale": {"type": "temporal"}, "displayName": "Hour"},
                                       "y": {"fieldName": "avg(humidity_pct)", "scale": {"type": "quantitative"}, "displayName": "Humidity (%)"},
                                       "color": {"fieldName": "series", "scale": {"type": "categorical", "mappings": [
                                           {"value": "Resin storage", "color": CORAL},
                                           {"value": "Extrusion room", "color": BLUE},
                                           {"value": "Limit (40%)", "color": SLATE}]}, "displayName": "Area"}},
                         "frame": {"showTitle": True, "title": "Plant 03 humidity, last 72 hours",
                                   "showDescription": True, "description": "Resin storage must stay at or below 40%"}}},
     "position": {"x": 0, "y": 5, "width": 7, "height": 6}},
    table("events_table", "events", [("severity", "Severity"), ("event_type", "Type"),
                                     ("lot_id", "Lot"), ("title", "Event"), ("opened_days_from_today", "Opened (days)")],
          "Open quality events · Threadafix", 7, 5, 5, 6),
    table("lots_table", "lots", [("lot_id", "Lot"), ("line_id", "Line"), ("resin_lot_id", "Resin lot"),
                                 ("made_days_from_today", "Made (days)"), ("resin_viscosity_dl_g", "Viscosity (dL/g)"),
                                 ("barb_depth_mm", "Barb depth (mm)"), ("tensile_strength_n", "Tensile (N)"), ("status", "Status")],
          "Suture lots, last 7 days · spec: viscosity 1.52–1.68, barb ≤ 0.20 mm, tensile ≥ 22 N", 0, 11, 12, 6),
]

dash = {
    "datasets": datasets,
    "pages": [{"name": "bottava", "displayName": "Bottava Robot", "pageType": "PAGE_TYPE_CANVAS", "layout": bottava},
              {"name": "threadafix", "displayName": "Threadafix Sutures", "pageType": "PAGE_TYPE_CANVAS", "layout": threadafix}],
    "uiSettings": {"theme": {
        "canvasBackgroundColor": {"light": "#F7F4EE", "dark": "#1F2E37"},
        "widgetBackgroundColor": {"light": "#FFFFFF", "dark": "#26363F"},
        "widgetBorderColor": {"light": "#FFFFFF", "dark": "#26363F"},
        "fontColor": {"light": "#1F2E37", "dark": "#F3EFE7"},
        "selectionColor": {"light": "#2272B4", "dark": "#8ACAFF"},
        "visualizationColors": [CORAL, BLUE, AMBER, GREEN, "#C084FC", SLATE, "#4FD1A5"],
        "widgetHeaderAlignment": "LEFT", "fontFamily": "DM Sans", "widgetCornerRadius": 10}},
}
out = Path(__file__).parent / "medtech_digital_thread.lvdash.json"
out.write_text(json.dumps(dash, indent=1, ensure_ascii=False) + "\n")
print("wrote", out)
