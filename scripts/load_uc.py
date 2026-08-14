#!/usr/bin/env python3
"""
Phase 2 loader — medallion build of the digital thread in Unity Catalog.

Why medallion: UC captures table/column lineage from CREATE TABLE AS SELECT /
INSERT ... SELECT that read other UC tables. A flat `INSERT ... VALUES` load has
no upstream, so it shows no lineage. Here the raw sources land in `bronze_*`
(VALUES), are conformed in `silver_*` (CTAS), and served from `gold_*` (CTAS) —
so the lineage graph draws the digital thread: materials + processes + specs +
quality all converge into `silver_digital_thread` and flow to `gold_lot_thread`.

    python3 scripts/load_uc.py

Auth: DEFAULT CLI profile via the SDK credential provider (no tokens on argv).

Serving layer (what the app / Genie / Lakebase read):
  gold_feature_lot_wide, gold_resin_lots, gold_shap_values, gold_nonconformances  (Genie)
  gold_lots, gold_lot_thread, gold_lot_thread_meta                                (app via Lakebase)
"""
import hashlib
import json
import os
import random
from pathlib import Path

from databricks import sql
from databricks.sdk.core import Config

CATALOG = "bldemos"
SCHEMA = "digital_thread"
FQ = f"{CATALOG}.{SCHEMA}"
# Warehouse + profile are overridable so the medallion build is portable across
# workspaces (deploy/provision/ensure_data.py injects the ensured warehouse).
WAREHOUSE_HTTP_PATH = os.environ.get(
    "THREADAFIX_WAREHOUSE_HTTP_PATH", "/sql/1.0/warehouses/35670cdf44904d28"
)
PROFILE = os.environ.get("DATABRICKS_CONFIG_PROFILE", "DEFAULT")
MOCK = Path(__file__).resolve().parent.parent / "mock"

# Flat tables from the pre-medallion build — dropped so the catalog is clean.
LEGACY = ["feature_lot_wide", "nonconformances", "shap_values", "resin_lots",
          "lots", "lot_thread", "lot_thread_meta"]


def load(name):
    return json.loads((MOCK / name).read_text())


def lit(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def jstr(obj):
    """Nested detail as a JSON STRING (VARIANT can't sync to Lakebase; STRING can)."""
    return "NULL" if obj is None else "'" + json.dumps(obj).replace("'", "''") + "'"


def supplier_for(rid):
    return ["Supplier A", "Supplier B", "Supplier C"][int(hashlib.md5(rid.encode()).hexdigest(), 16) % 3]


class Loader:
    def __init__(self, cur):
        self.cur = cur

    def bronze(self, table, ddl_cols, cols, rows, comment, batch=100):
        self.cur.execute(f"DROP TABLE IF EXISTS {FQ}.{table}")
        self.cur.execute(f"CREATE TABLE {FQ}.{table} ({ddl_cols}) COMMENT '{comment}'")
        collist = ", ".join(cols)
        for i in range(0, len(rows), batch):
            chunk = rows[i : i + batch]
            values = ",\n".join("(" + ", ".join(r) + ")" for r in chunk)
            self.cur.execute(f"INSERT INTO {FQ}.{table} ({collist}) VALUES\n{values}")
        return len(rows)

    def derive(self, table, select_sql, comment):
        """silver_/gold_ via CTAS — this is what registers lineage."""
        self.cur.execute(
            f"CREATE OR REPLACE TABLE {FQ}.{table} COMMENT '{comment}' AS\n{select_sql}"
        )
        n = self.cur.execute(f"SELECT COUNT(*) AS n FROM {FQ}.{table}").fetchall()[0]["n"]
        return n


# ── BRONZE builders (raw landings — lineage roots) ────────────────────────────
def bronze_resin_receipts(ld):
    seen = {}
    for f in load("lot_features.json")["lots"]:
        rid = f["resin_lot_id"]
        seen.setdefault(rid, (rid, supplier_for(rid), f["resin_iv_dlg"], f["resin_moisture_pct"], "Consumed"))
    for q in load("lot_queue.json")["lots"]:
        rid = q["resin_lot_id"]
        seen[rid] = (rid, supplier_for(rid), q["resin_iv_dlg"], q.get("resin_moisture_pct"), "Available")
    rng = random.Random(2026)
    for i in range(16):
        rid = f"RES-{80200 + i}"
        seen[rid] = (rid, supplier_for(rid), round(rng.gauss(1.60, 0.11), 3),
                     round(max(0.03, rng.gauss(0.10, 0.03)), 3), "Available")
    rows = [tuple(lit(v) for v in r) for r in seen.values()]
    return ld.bronze("bronze_resin_receipts",
                     "resin_lot_id STRING, supplier STRING, resin_iv_dlg DOUBLE, resin_moisture_pct DOUBLE, status STRING",
                     ["resin_lot_id", "supplier", "resin_iv_dlg", "resin_moisture_pct", "status"],
                     rows, "RAW materials: resin lot receipts")


def bronze_process_signals(ld):
    cols = ["lot_id", "work_order_id", "product_family", "suture_size_usp", "plant", "line", "period",
            "resin_lot_id", "weld_dwell_minutes", "weld_temp_c", "barb_depth_um", "line_speed_mpm",
            "station_id", "operator_shift", "ambient_rh_pct", "units_produced"]
    rows = [tuple(lit(f.get(c)) for c in cols) for f in load("lot_features.json")["lots"]]
    ddl = ("lot_id STRING, work_order_id STRING, product_family STRING, suture_size_usp STRING, "
           "plant STRING, line STRING, period STRING, resin_lot_id STRING, weld_dwell_minutes DOUBLE, "
           "weld_temp_c DOUBLE, barb_depth_um DOUBLE, line_speed_mpm DOUBLE, station_id STRING, "
           "operator_shift STRING, ambient_rh_pct DOUBLE, units_produced INT")
    return ld.bronze("bronze_process_signals", ddl, cols, rows, "RAW process: per-lot stage signals")


def bronze_qc_events(ld):
    cols = ["lot_id", "outcome", "failure_mode", "units_scrapped", "scrap_cost_usd"]
    rows = [tuple(lit(f.get(c)) for c in cols) for f in load("lot_features.json")["lots"]]
    return ld.bronze("bronze_qc_events",
                     "lot_id STRING, outcome STRING, failure_mode STRING, units_scrapped INT, scrap_cost_usd DOUBLE",
                     cols, rows, "RAW quality: per-lot QC outcome")


def bronze_specifications(ld):
    # (parameter, stage, unit, kind, spec_lower, spec_upper, proposed_lower, proposed_upper, spec_text, note)
    specs = [
        ("resin_iv_dlg", "material", "dL/g", "CMA", 1.40, 1.85, 1.52, 1.68, "1.40-1.85", "Proposed window tightens acceptance"),
        ("resin_moisture_pct", "material", "%", "CMA", 0.0, 0.20, 0.0, 0.15, "<=0.20", ""),
        ("line_speed_mpm", "extrusion", "m/min", "CPP", 40.0, 44.0, 40.0, 44.0, "40-44", ""),
        ("barb_depth_um", "barbing", "um", "CPP", 108.0, 116.0, 108.0, 116.0, "108-116", ""),
        ("weld_dwell_minutes", "welding", "min", "CPP", 22.0, 60.0, 22.0, 45.0, "proposed cap 45", "Loop-weld risk rises with dwell"),
        ("weld_temp_c", "welding", "C", "CPP", 205.0, 220.0, 205.0, 220.0, "205-220", ""),
        ("knot_pull_tensile_n", "inspection", "N", "CQA", 22.0, None, 22.0, None, ">=22", ""),
        ("seal_temp_c", "packaging", "C", "CPP", 150.0, 165.0, 150.0, 165.0, "150-165", ""),
    ]
    cols = ["parameter", "stage", "unit", "kind", "spec_lower", "spec_upper",
            "proposed_lower", "proposed_upper", "spec_text", "note"]
    rows = [tuple(lit(v) for v in s) for s in specs]
    ddl = ("parameter STRING, stage STRING, unit STRING, kind STRING, spec_lower DOUBLE, "
           "spec_upper DOUBLE, proposed_lower DOUBLE, proposed_upper DOUBLE, spec_text STRING, note STRING")
    return ld.bronze("bronze_specifications", ddl, cols, rows, "RAW specs: parameter windows (CMA/CPP/CQA)")


def bronze_shap_values(ld):
    g = load("shap_global.json")
    gmap = {f["feature"]: f for f in g["features"]}

    def meta(feat):
        f = gmap.get(feat, {})
        return f.get("label"), f.get("kind"), f.get("shape")

    rows = []
    for f in g["features"]:
        rows.append((f["feature"], f.get("label"), f.get("kind"), "All failures", "global",
                     f["mean_abs_shap"], f["gain_share"], f.get("shape"), None))
    barbing = [("resin_iv_dlg", 0.388), ("barb_depth_um", 0.142), ("line_speed_mpm", 0.081),
               ("resin_moisture_pct", 0.066), ("station_id", 0.052), ("weld_dwell_minutes", 0.021)]
    loopweld = [("weld_dwell_minutes", 0.311), ("resin_iv_dlg", 0.289), ("resin_moisture_pct", 0.072),
                ("weld_temp_c", 0.058), ("station_id", 0.041), ("barb_depth_um", 0.019)]
    for mode, prof in [("Barbing defect", barbing), ("Loop weld failure", loopweld)]:
        tot = sum(v for _, v in prof)
        for feat, v in prof:
            lb, kd, sh = meta(feat)
            rows.append((feat, lb, kd, mode, "global", v, round(v / tot, 4), sh, None))
    loc = load("shap_local.json")
    tot = sum(abs(c["shap"]) for c in loc["contributions"])
    for c in loc["contributions"]:
        lb, kd, sh = meta(c["feature"])
        rows.append((c["feature"], lb, kd, loc["predicted_mode"], "local",
                     round(abs(c["shap"]), 4), round(abs(c["shap"]) / tot, 4), sh, loc["lot_id"]))
    cols = ["feature", "label", "kind", "failure_mode", "scope", "mean_abs_shap", "gain_share", "shape", "lot_id"]
    ddl = ("feature STRING, label STRING, kind STRING, failure_mode STRING, scope STRING, "
           "mean_abs_shap DOUBLE, gain_share DOUBLE, shape STRING, lot_id STRING")
    return ld.bronze("bronze_shap_values", ddl, cols, [tuple(lit(x) for x in r) for r in rows],
                     "RAW model attribution (SHAP)")


def bronze_thread_nodes(ld):
    threads = load("lot_threads.json")["threads"]
    cols = ["lot_id", "product", "resin_lot", "outcome", "pfail", "reference_good_lot",
            "nodes", "rca", "compare", "lineage"]
    rows = []
    for t in threads.values():
        rows.append((lit(t["lot_id"]), lit(t.get("product")), lit(t.get("resin_lot")), lit(t.get("outcome")),
                     lit(t.get("pfail")), lit(t.get("reference_good_lot")),
                     jstr(t.get("nodes")), jstr(t.get("rca")), jstr(t.get("compare")), jstr(t.get("lineage"))))
    ddl = ("lot_id STRING, product STRING, resin_lot STRING, outcome STRING, pfail DOUBLE, "
           "reference_good_lot STRING, nodes STRING, rca STRING, compare STRING, lineage STRING")
    return ld.bronze("bronze_thread_nodes", ddl, cols, rows, "RAW digital-thread nested nodes (L-26 lots)", batch=4)


def bronze_thread_lots(ld):
    cols = ["lot_id", "size_usp", "polymer", "stage", "stage_tag", "pfail", "qc"]
    rows = [tuple(lit(l.get(c)) for c in cols) for l in load("digital_thread.json")["lots"]]
    return ld.bronze("bronze_thread_lots",
                     "lot_id STRING, size_usp STRING, polymer STRING, stage STRING, stage_tag STRING, pfail DOUBLE, qc STRING",
                     cols, rows, "RAW digital-thread lot queue")


def bronze_thread_stages(ld):
    d = load("lot_threads.json")
    row = [(lit("default"), lit(d.get("tagline")), lit(d.get("spec_note")), jstr(d.get("stages")))]
    return ld.bronze("bronze_thread_stages",
                     "id STRING, tagline STRING, spec_note STRING, stages STRING",
                     ["id", "tagline", "spec_note", "stages"], row, "RAW thread stage definitions")


# ── SILVER + GOLD (CTAS — registers lineage) ──────────────────────────────────
NODE_SCHEMA = ("array<struct<stage:string,status:string,time:string,"
               "headline:struct<label:string,value:string,unit:string,flag:string,spec:string>>>")


def build_silver_gold(ld):
    counts = {}
    B = FQ  # tables are all in FQ

    # -- analytical silver --
    counts["silver_materials"] = ld.derive(
        "silver_materials",
        f"""SELECT r.resin_lot_id, r.supplier, r.resin_iv_dlg, r.resin_moisture_pct, r.status,
                   (r.resin_iv_dlg BETWEEN s.spec_lower AND s.spec_upper) AS in_current_spec,
                   (r.resin_iv_dlg BETWEEN s.proposed_lower AND s.proposed_upper) AS in_proposed_window
            FROM {B}.bronze_resin_receipts r
            CROSS JOIN (SELECT spec_lower, spec_upper, proposed_lower, proposed_upper
                        FROM {B}.bronze_specifications WHERE parameter='resin_iv_dlg') s""",
        "SILVER materials: resin master + spec-window flags")

    counts["silver_process"] = ld.derive(
        "silver_process",
        f"""SELECT p.*, (p.weld_dwell_minutes > c.proposed_upper) AS dwell_over_proposed_cap
            FROM {B}.bronze_process_signals p
            CROSS JOIN (SELECT proposed_upper FROM {B}.bronze_specifications
                        WHERE parameter='weld_dwell_minutes') c""",
        "SILVER process: signals + spec-deviation flag")

    counts["silver_lot_quality"] = ld.derive(
        "silver_lot_quality",
        f"""SELECT lot_id, outcome, failure_mode, units_scrapped, scrap_cost_usd,
                   (outcome='Nonconforming') AS is_nonconforming
            FROM {B}.bronze_qc_events""",
        "SILVER quality: conformed QC events")

    counts["silver_shap_values"] = ld.derive(
        "silver_shap_values", f"SELECT * FROM {B}.bronze_shap_values", "SILVER model attribution")

    # feature_lot = materials + process + quality (three-way convergence)
    counts["silver_feature_lot"] = ld.derive(
        "silver_feature_lot",
        f"""SELECT p.lot_id, p.work_order_id, p.product_family, p.suture_size_usp, p.plant, p.line,
                   p.period, p.resin_lot_id, m.resin_iv_dlg, m.resin_moisture_pct, p.weld_dwell_minutes,
                   p.weld_temp_c, p.barb_depth_um, p.line_speed_mpm, p.station_id, p.operator_shift,
                   p.ambient_rh_pct, q.outcome, q.failure_mode, p.units_produced, q.units_scrapped,
                   q.scrap_cost_usd
            FROM {B}.silver_process p
            JOIN {B}.silver_materials m ON p.resin_lot_id = m.resin_lot_id
            JOIN {B}.silver_lot_quality q ON p.lot_id = q.lot_id""",
        "SILVER wide feature table: materials + process + quality")

    # -- thread silver (decompose the nested nodes) --
    counts["silver_thread_process"] = ld.derive(
        "silver_thread_process",
        f"""SELECT b.lot_id, n.stage, n.status, n.headline.label AS metric, n.headline.value AS actual,
                   n.headline.unit AS unit, n.headline.spec AS spec, n.headline.flag AS flag
            FROM {B}.bronze_thread_nodes b
            LATERAL VIEW explode(from_json(b.nodes, '{NODE_SCHEMA}')) t AS n""",
        "SILVER thread process: one row per lot x stage")

    counts["silver_thread_materials"] = ld.derive(
        "silver_thread_materials",
        f"""SELECT b.lot_id, b.product, b.resin_lot, n.headline.value AS resin_iv_text,
                   n.headline.spec AS iv_spec
            FROM {B}.bronze_thread_nodes b
            LATERAL VIEW explode(from_json(b.nodes, '{NODE_SCHEMA}')) t AS n
            WHERE n.stage = 'material'""",
        "SILVER thread materials: resin per thread lot")

    counts["silver_thread_quality"] = ld.derive(
        "silver_thread_quality",
        f"""SELECT b.lot_id, b.outcome, b.pfail, l.size_usp, l.polymer, l.stage, l.stage_tag, l.qc
            FROM {B}.bronze_thread_nodes b
            JOIN {B}.bronze_thread_lots l ON b.lot_id = l.lot_id""",
        "SILVER thread quality: outcome + queue state")

    # THE CONVERGENCE: materials + process + specs + quality -> the thread
    counts["silver_digital_thread"] = ld.derive(
        "silver_digital_thread",
        f"""SELECT b.lot_id, m.product, m.resin_lot, q.outcome, q.pfail, q.size_usp, q.polymer,
                   q.stage, q.stage_tag, q.qc, b.reference_good_lot,
                   p.stages_out_of_spec, s.spec_count,
                   b.nodes, b.rca, b.compare, b.lineage
            FROM {B}.bronze_thread_nodes b
            JOIN {B}.silver_thread_materials m ON b.lot_id = m.lot_id
            JOIN {B}.silver_thread_quality q ON b.lot_id = q.lot_id
            LEFT JOIN (SELECT lot_id, SUM(CASE WHEN flag <> 'ok' THEN 1 ELSE 0 END) AS stages_out_of_spec
                       FROM {B}.silver_thread_process GROUP BY lot_id) p ON b.lot_id = p.lot_id
            CROSS JOIN (SELECT COUNT(*) AS spec_count FROM {B}.bronze_specifications) s""",
        "SILVER digital thread: materials + process + specs + quality converge here")

    # -- gold (serving) --
    counts["gold_feature_lot_wide"] = ld.derive(
        "gold_feature_lot_wide", f"SELECT * FROM {B}.silver_feature_lot",
        "GOLD: Genie feature table (one row per lot x stage signals)")

    counts["gold_resin_lots"] = ld.derive(
        "gold_resin_lots",
        f"SELECT resin_lot_id, supplier, resin_iv_dlg, resin_moisture_pct, status FROM {B}.silver_materials",
        "GOLD: resin material master (proposed IV window 1.52-1.68 dL/g)")

    counts["gold_shap_values"] = ld.derive(
        "gold_shap_values", f"SELECT * FROM {B}.silver_shap_values",
        "GOLD: SHAP predicted risk drivers (not root causes)")

    counts["gold_nonconformances"] = ld.derive(
        "gold_nonconformances",
        f"""WITH nc AS (
                SELECT failure_mode, COUNT(*) AS cnt, SUM(scrap_cost_usd) AS scrap
                FROM {B}.silver_lot_quality
                WHERE is_nonconforming AND failure_mode IS NOT NULL
                GROUP BY failure_mode),
             tot AS (SELECT SUM(cnt) AS t FROM nc)
            SELECT failure_mode, cnt AS count, ROUND(scrap, 2) AS scrap_cost_usd,
                   ROUND(100.0 * cnt / (SELECT t FROM tot), 1) AS share_pct,
                   ROUND(100.0 * SUM(cnt) OVER (ORDER BY cnt DESC) / (SELECT t FROM tot), 1) AS cumulative_pct
            FROM nc ORDER BY cnt DESC""",
        "GOLD: nonconformance Pareto")

    counts["gold_lots"] = ld.derive(
        "gold_lots",
        f"SELECT lot_id, size_usp, polymer, stage, stage_tag, pfail, qc FROM {B}.silver_digital_thread",
        "GOLD: digital-thread lot queue (elevation view)")

    counts["gold_lot_thread"] = ld.derive(
        "gold_lot_thread",
        f"""SELECT lot_id, product, resin_lot, outcome, pfail, reference_good_lot,
                   nodes, rca, compare, lineage
            FROM {B}.silver_digital_thread""",
        "GOLD: the digital thread, one row per lot (nested detail as JSON string)")

    counts["gold_lot_thread_meta"] = ld.derive(
        "gold_lot_thread_meta", f"SELECT * FROM {B}.bronze_thread_stages",
        "GOLD: digital-thread stage definitions")

    return counts


def main():
    cfg = Config(profile=PROFILE)
    host = cfg.host.replace("https://", "").rstrip("/")
    print(f"Connecting to {host} {WAREHOUSE_HTTP_PATH} ...")
    conn = sql.connect(server_hostname=host, http_path=WAREHOUSE_HTTP_PATH,
                       credentials_provider=lambda: cfg.authenticate)
    try:
        cur = conn.cursor()
        cur.execute(f"CREATE SCHEMA IF NOT EXISTS {FQ}")
        ld = Loader(cur)

        print("dropping legacy flat tables ...")
        for t in LEGACY:
            cur.execute(f"DROP TABLE IF EXISTS {FQ}.{t}")

        print("BRONZE (raw landings) ...")
        for name, fn in [
            ("bronze_resin_receipts", bronze_resin_receipts),
            ("bronze_process_signals", bronze_process_signals),
            ("bronze_qc_events", bronze_qc_events),
            ("bronze_specifications", bronze_specifications),
            ("bronze_shap_values", bronze_shap_values),
            ("bronze_thread_nodes", bronze_thread_nodes),
            ("bronze_thread_lots", bronze_thread_lots),
            ("bronze_thread_stages", bronze_thread_stages),
        ]:
            print(f"  ✓ {name:26s} {fn(ld):>4} rows")

        print("SILVER + GOLD (CTAS — lineage) ...")
        for name, n in build_silver_gold(ld).items():
            print(f"  ✓ {name:26s} {n:>4} rows")

        cur.close()
    finally:
        conn.close()
    print("Done.")


if __name__ == "__main__":
    main()
