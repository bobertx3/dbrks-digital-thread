#!/usr/bin/env python3
"""
Generate the Phase-1 mock data for Threadafix Agent.

Everything the UI shows is produced here so the figures are mutually consistent:
the lot population drives the viscosity curve, the curve drives the scrap
attribution, and the attribution reconciles to the $4M / $2M bridge in roi.json.

Run:  python3 scripts/generate_mock.py
"""
import json
import math
import random
import re
from pathlib import Path

random.seed(20260805)

ROOT = Path(__file__).resolve().parent.parent
MOCK = ROOT / "mock"
MOCK.mkdir(exist_ok=True)

# ── Domain constants ──────────────────────────────────────────────────────────
# Resin intrinsic viscosity (IV, dL/g) — a Critical Material Attribute recorded
# on the incoming resin lot's Certificate of Analysis. Absorbable suture
# polymers (PDO / PGA / PLGA) are specified this way as a molecular-weight proxy.
CURRENT_SPEC = (1.40, 1.85)      # today's acceptance window — too wide
PROPOSED_SPEC = (1.52, 1.68)     # the recommendation
DWELL_CAP_MIN = 45               # proposed weld-station dwell cap

IV_BINS = [1.375, 1.425, 1.475, 1.525, 1.575, 1.625, 1.675, 1.725, 1.775, 1.825]

# Barbing failures fall as IV rises; loop-weld failures rise as IV rises.
# Opposite tails of the same variable — the finding from the Aug 5 2026 call.
#
# These two profiles are deliberately mirror images about the window centre
# (1.60 dL/g), because that symmetry is the whole point: it makes the COMBINED
# failure curve U-shaped and its linear correlation with IV ~zero. A symmetric
# U-shape is invisible to Pearson correlation, which only measures monotonic
# association. The script asserts this at the end rather than trusting the comment.
WELD_RATE = [0.05, 0.1, 0.25, 0.6, 1.4, 3.0, 6.0, 10.0, 15.0, 20.0]
BARB_RATE = list(reversed(WELD_RATE))

# Incoming resin spreads across the whole current window — which is the point:
# the window is too wide, so the supplier ships to it and a large share of lots
# land in the tails where one mode or the other is severe. Symmetric about the
# centre so the correlation cancellation is exact.
LOT_COUNTS = [46, 50, 54, 58, 60, 60, 58, 54, 50, 46]   # 536 historical lots

# Cost model — calibrated so the baseline annualizes to the customer-stated $4.0M.
ANNUAL_SCRAP_TARGET_USD = 4_000_000.0

STATIONS = [
    ("ST-BARB-01", "Barbing", "automatic"),
    ("ST-BARB-02", "Barbing", "manual"),
    ("ST-WELD-01", "Loop welding", "automatic"),
    ("ST-WELD-02", "Loop welding", "manual"),
    ("ST-BLAST-01", "Automated blast", "automatic"),
    ("ST-SWAGE-01", "Needle swaging", "automatic"),
    ("ST-EXTR-01", "Extrusion / draw", "automatic"),
    ("ST-PKG-01", "Packaging / seal", "automatic"),
]

PRODUCT_FAMILIES = ["THREADAFIX Spiral PDO", "THREADAFIX Spiral Monocryl", "THREADAFIX Symmetric PDO"]
SUTURE_SIZES = ["2-0", "0", "1", "3-0"]     # USP designations
FAILURE_MODES = ["Barbing defect", "Loop weld failure", "Needle attachment", "Package seal", "Other"]


def pearson(xs, ys):
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    dy = math.sqrt(sum((y - my) ** 2 for y in ys))
    return num / (dx * dy) if dx and dy else 0.0


def linfit(xs, ys):
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    denom = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / denom
    return slope, my - slope * mx


# ── 1. Viscosity curve — the load-bearing chart ───────────────────────────────
def build_viscosity_curve():
    combined = [b + w for b, w in zip(BARB_RATE, WELD_RATE)]

    # Lot-weighted Pearson r of IV against combined failure rate. A symmetric
    # U-shape has r near zero: correlation only detects monotonic (linear)
    # relationships. This is why viscosity was ranked near the bottom of the
    # customer's correlation heatmap and dropped from consideration.
    xs, ys = [], []
    for iv, rate, count in zip(IV_BINS, combined, LOT_COUNTS):
        for _ in range(count):
            xs.append(iv)
            ys.append(rate)
    r = pearson(xs, ys)
    slope, intercept = linfit(xs, ys)

    points = []
    for iv, b, w, c, n in zip(IV_BINS, BARB_RATE, WELD_RATE, combined, LOT_COUNTS):
        points.append({
            "resin_iv_dlg": iv,
            "barbing_rate_pct": b,
            "loop_weld_rate_pct": w,
            "combined_rate_pct": round(c, 1),
            "linear_fit_pct": round(slope * iv + intercept, 2),
            "lot_count": n,
            "in_current_spec": CURRENT_SPEC[0] <= iv <= CURRENT_SPEC[1],
            "in_proposed_spec": PROPOSED_SPEC[0] <= iv <= PROPOSED_SPEC[1],
        })

    weighted = sum(c * n for c, n in zip(combined, LOT_COUNTS)) / sum(LOT_COUNTS)
    in_prop = [(c, n) for c, n, iv in zip(combined, LOT_COUNTS, IV_BINS)
               if PROPOSED_SPEC[0] <= iv <= PROPOSED_SPEC[1]]
    weighted_prop = sum(c * n for c, n in in_prop) / sum(n for _, n in in_prop)

    return {
        "title": "Resin viscosity looks harmless to a correlation — because its two failure modes point opposite ways",
        "subtitle": "Barbing failures fall as intrinsic viscosity rises; loop-weld failures rise. "
                    "The combined curve is U-shaped, so a linear correlation reads almost zero.",
        "x_label": "Incoming resin intrinsic viscosity (IV, dL/g)",
        "y_label": "Lot nonconformance rate (%)",
        "current_spec": {"low": CURRENT_SPEC[0], "high": CURRENT_SPEC[1], "label": "Current acceptance window"},
        "proposed_spec": {"low": PROPOSED_SPEC[0], "high": PROPOSED_SPEC[1], "label": "Proposed window"},
        "pearson_r": round(r, 3),
        "correlation_rank": 31,
        "feature_count": 47,
        "shap_rank": 1,
        "weighted_rate_now_pct": round(weighted, 2),
        "weighted_rate_proposed_pct": round(weighted_prop, 2),
        "callout": (
            f"Pearson r = {r:.2f} against total failures — viscosity ranked 31st of 47 features on the "
            "correlation heatmap and was dropped. Correlation only finds straight lines. Per-mode SHAP "
            "ranked it 1st."
        ),
        "points": points,
    }


# ── 2. SHAP global importance ─────────────────────────────────────────────────
def build_shap_global():
    feats = [
        ("resin_iv_dlg", "Resin intrinsic viscosity", "CMA", 0.341, "non-monotonic", 31),
        ("weld_dwell_minutes", "Weld-station dwell time", "CPP", 0.268, "monotonic ↑", 9),
        ("resin_moisture_pct", "Resin moisture at receipt", "CMA", 0.087, "monotonic ↑", 12),
        ("weld_temp_c", "Loop-weld temperature", "CPP", 0.071, "non-monotonic", 18),
        ("barb_depth_um", "Barb cut depth", "CPP", 0.054, "monotonic ↓", 6),
        ("station_id", "Station identity", "context", 0.043, "categorical", 2),
        ("line_speed_mpm", "Line speed", "CPP", 0.038, "monotonic ↑", 14),
        ("suture_size_usp", "Suture size (USP)", "context", 0.029, "categorical", 4),
        ("operator_shift", "Operator shift", "context", 0.021, "categorical", 7),
        ("ambient_rh_pct", "Ambient relative humidity", "context", 0.018, "monotonic ↑", 22),
    ]
    total = sum(f[3] for f in feats)
    top2 = sum(f[3] for f in feats[:2]) / total
    return {
        "title": f"Two features carry {top2:.0%} of the model's explanatory power",
        "subtitle": "SHAP mean |value|, per-failure-mode classifier — MLflow run 8f3c1a",
        "mlflow_run_id": "8f3c1a",
        "model_version": "threadafix_nc_classifier v4 (@champion)",
        "top2_gain_share": round(top2, 3),
        "features": [
            {
                "feature": f[0], "label": f[1], "kind": f[2],
                "mean_abs_shap": f[3],
                "gain_share": round(f[3] / total, 4),
                "shape": f[4],
                "correlation_rank": f[5],
                "is_top2": i < 2,
            }
            for i, f in enumerate(feats)
        ],
        "note": "Correlation rank is the feature's position on the legacy correlation heatmap. "
                "The two strongest SHAP features ranked 31st and 9th there.",
    }


# ── 3. Historical lots + the wide feature table ───────────────────────────────
def build_lots():
    lots, lot_id = [], 40100
    for iv, barb_r, weld_r, count in zip(IV_BINS, BARB_RATE, WELD_RATE, LOT_COUNTS):
        for _ in range(count):
            lot_id += 1
            iv_actual = round(random.gauss(iv, 0.012), 3)
            dwell = round(max(22, random.gauss(43, 11)), 1)
            # Dwell adds monotonic risk on top of the IV-driven mode rates.
            dwell_factor = 1.0 + max(0.0, (dwell - DWELL_CAP_MIN) / 45.0) * 1.9
            p_barb = (barb_r / 100.0)
            p_weld = (weld_r / 100.0) * dwell_factor
            roll = random.random()
            if roll < p_barb:
                outcome, mode = "Nonconforming", "Barbing defect"
            elif roll < p_barb + p_weld:
                outcome, mode = "Nonconforming", "Loop weld failure"
            elif roll < p_barb + p_weld + 0.012:
                outcome, mode = "Nonconforming", random.choice(
                    ["Needle attachment", "Package seal", "Other"])
            else:
                outcome, mode = "Released", None

            units = random.randint(1800, 2600)
            scrapped = units if outcome == "Nonconforming" else random.randint(0, 40)
            lots.append({
                "lot_id": f"SFX-{lot_id}",
                "work_order_id": f"WO-{random.randint(880000, 889999)}",
                "product_family": random.choice(PRODUCT_FAMILIES),
                "suture_size_usp": random.choice(SUTURE_SIZES),
                "plant": "San Lorenzo, PR",
                "line": random.choice(["Line 3", "Line 4"]),
                "period": f"2026-{random.randint(1, 7):02d}",
                "resin_lot_id": f"RES-{random.randint(70000, 79999)}",
                "resin_iv_dlg": iv_actual,
                "resin_moisture_pct": round(max(0.02, random.gauss(0.11, 0.035)), 3),
                "weld_dwell_minutes": dwell,
                "weld_temp_c": round(random.gauss(214, 4.5), 1),
                "barb_depth_um": round(random.gauss(118, 9), 1),
                "line_speed_mpm": round(random.gauss(31, 3.4), 1),
                "station_id": random.choice([s[0] for s in STATIONS]),
                "operator_shift": random.choice(["A", "B", "C"]),
                "ambient_rh_pct": round(random.gauss(46, 6), 1),
                "outcome": outcome,
                "failure_mode": mode,
                "units_produced": units,
                "units_scrapped": scrapped,
                "scrap_cost_usd": round(scrapped * 3.15, 2),
            })
    return lots


# ── 4. The queue — lots awaiting release ──────────────────────────────────────
def build_queue():
    """Eight lots awaiting line release. Hand-tuned to walk the demo narrative."""
    specs = [
        # (iv, dwell, moisture, note) — ordered so the demo hits the interesting ones early
        (1.79, 58.0, 0.14, "high_iv_high_dwell"),   # ← the demo lot: loop-weld risk
        (1.41, 31.0, 0.09, "low_iv"),               # barbing risk
        (1.61, 38.0, 0.10, "nominal"),
        (1.58, 47.5, 0.12, "dwell_only"),
        (1.66, 34.0, None, "missing_coa"),          # exercises guardrail 1 (never impute)
        (1.88, 41.0, 0.13, "out_of_spec"),          # exercises change control
        (1.55, 29.0, 0.08, "nominal"),
        (1.72, 51.0, 0.15, "high_iv_high_dwell"),
    ]
    queue = []
    for i, (iv, dwell, moist, note) in enumerate(specs):
        # Risk from the same curves the historical population follows.
        idx = min(range(len(IV_BINS)), key=lambda k: abs(IV_BINS[k] - iv))
        dwell_factor = 1.0 + max(0.0, (dwell - DWELL_CAP_MIN) / 45.0) * 1.9
        p_barb = BARB_RATE[idx] / 100.0
        p_weld = min(0.97, (WELD_RATE[idx] / 100.0) * dwell_factor)
        p_any = min(0.97, p_barb + p_weld)
        mode = "Loop weld failure" if p_weld >= p_barb else "Barbing defect"
        driver = "weld_dwell_minutes" if (p_weld >= p_barb and dwell > DWELL_CAP_MIN) else "resin_iv_dlg"

        if note == "missing_coa":
            risk, mode, driver = None, None, None
        else:
            risk = round(p_any, 3)

        queue.append({
            "lot_id": f"SFX-{41200 + i}",
            "work_order_id": f"WO-{891000 + i * 7}",
            "product_family": PRODUCT_FAMILIES[i % 3],
            "suture_size_usp": SUTURE_SIZES[i % 4],
            "line": "Line 3" if i % 2 == 0 else "Line 4",
            "scheduled_start": f"2026-08-05T{14 + i // 2:02d}:{'00' if i % 2 == 0 else '30'}:00Z",
            "planned_units": random.randint(1900, 2500),
            "resin_lot_id": f"RES-{80100 + i}",
            "resin_iv_dlg": iv,
            "resin_moisture_pct": moist,
            "weld_dwell_minutes_planned": dwell,
            "coa_status": "Missing moisture value" if note == "missing_coa" else "Complete",
            "iv_vs_current_spec": (
                "Out of spec" if not (CURRENT_SPEC[0] <= iv <= CURRENT_SPEC[1]) else "In spec"),
            "iv_vs_proposed_spec": (
                "Out of proposed window" if not (PROPOSED_SPEC[0] <= iv <= PROPOSED_SPEC[1]) else "In window"),
            "predicted_risk": risk,
            "predicted_mode": mode,
            "primary_risk_driver": driver,
            "assessment_state": "blocked_missing_input" if note == "missing_coa" else "assessed",
            "scenario": note,
        })
    return queue


# ── 5. Local SHAP for the demo lot ────────────────────────────────────────────
def build_shap_local(queue):
    lot = queue[0]
    return {
        "lot_id": lot["lot_id"],
        "predicted_mode": lot["predicted_mode"],
        "predicted_risk": lot["predicted_risk"],
        "base_value": 0.071,
        "model_version": "threadafix_nc_classifier v4 (@champion)",
        "mlflow_run_id": "8f3c1a",
        "contributions": [
            {"feature": "resin_iv_dlg", "label": "Resin IV 1.79 dL/g",
             "value": 1.79, "shap": 0.402,
             "note": "Upper tail — 0.11 above the proposed window"},
            {"feature": "weld_dwell_minutes", "label": "Planned dwell 58 min",
             "value": 58.0, "shap": 0.318,
             "note": "13 min over the proposed 45-min cap"},
            {"feature": "resin_moisture_pct", "label": "Moisture 0.14%",
             "value": 0.14, "shap": 0.061, "note": "Elevated but within spec"},
            {"feature": "weld_temp_c", "label": "Weld temp 216.4 °C",
             "value": 216.4, "shap": 0.024, "note": "Nominal"},
            {"feature": "barb_depth_um", "label": "Barb depth 121 µm",
             "value": 121.0, "shap": -0.018, "note": "Slightly protective"},
            {"feature": "line_speed_mpm", "label": "Line speed 29.8 m/min",
             "value": 29.8, "shap": -0.012, "note": "Slightly protective"},
        ],
        "disclaimer": "SHAP attribution explains the model's prediction. It identifies predicted "
                      "risk drivers, not a confirmed root cause — root-cause analysis is a "
                      "retrospective activity conducted under a nonconformance investigation or CAPA.",
    }


# ── 6. Nonconformance history ─────────────────────────────────────────────────
def build_nonconformance(lots):
    ncs = [l for l in lots if l["outcome"] == "Nonconforming"]
    by_mode = {}
    for l in ncs:
        m = l["failure_mode"]
        d = by_mode.setdefault(m, {"failure_mode": m, "count": 0, "scrap_cost_usd": 0.0})
        d["count"] += 1
        d["scrap_cost_usd"] += l["scrap_cost_usd"]
    pareto = sorted(by_mode.values(), key=lambda d: -d["count"])
    total = sum(d["count"] for d in pareto)
    cum = 0
    for d in pareto:
        d["scrap_cost_usd"] = round(d["scrap_cost_usd"], 2)
        d["share_pct"] = round(100 * d["count"] / total, 1)
        cum += d["share_pct"]
        d["cumulative_pct"] = round(cum, 1)

    top2 = sum(d["count"] for d in pareto[:2])
    return {
        "title": "Barbing and loop-weld defects account for most nonconforming lots",
        "subtitle": f"{total} nonconformances across {len(lots)} lots · 2026 year to date",
        "total_nonconformances": total,
        "total_lots": len(lots),
        "top2_share_pct": round(100 * top2 / total, 1),
        "modes": pareto,
    }


# ── 7. Station z-scores ───────────────────────────────────────────────────────
def build_stations(lots):
    agg = {}
    for l in lots:
        d = agg.setdefault(l["station_id"], {"lots": 0, "nc": 0})
        d["lots"] += 1
        if l["outcome"] == "Nonconforming":
            d["nc"] += 1
    rates = {k: 100 * v["nc"] / v["lots"] for k, v in agg.items() if v["lots"]}
    mean = sum(rates.values()) / len(rates)
    sd = math.sqrt(sum((r - mean) ** 2 for r in rates.values()) / len(rates))

    out = []
    for sid, op, mode in STATIONS:
        if sid not in rates:
            continue
        out.append({
            "station_id": sid, "operation": op, "control_mode": mode,
            "lots": agg[sid]["lots"], "nonconformances": agg[sid]["nc"],
            "nc_rate_pct": round(rates[sid], 2),
            "z_score": round((rates[sid] - mean) / sd, 2) if sd else 0.0,
            "beyond_2sigma": abs(rates[sid] - mean) > 2 * sd if sd else False,
        })
    return {
        "title": "No single station is an outlier — which is why the search moved upstream to materials",
        "subtitle": "Lot nonconformance rate by station, z-scored against the plant mean",
        "mean_nc_rate_pct": round(mean, 2),
        "std_dev": round(sd, 3),
        "sigma_2_band": [round(mean - 2 * sd, 2), round(mean + 2 * sd, 2)],
        "note": "Automated blast is an operation named in the customer's current analysis; "
                "its process definition is pending confirmation with the plant team.",
        "stations": out,
    }


# ── 8. Correlation heatmap — the legacy view that missed it ───────────────────
def build_heatmap():
    feats = ["resin_iv_dlg", "weld_dwell_minutes", "resin_moisture_pct", "weld_temp_c",
             "barb_depth_um", "line_speed_mpm", "ambient_rh_pct"]
    targets = ["Barbing defect", "Loop weld failure", "All failures"]
    # Barbing correlates negatively with IV, loop weld positively — and the two
    # nearly cancel in the "All failures" column. That cancellation is the point.
    matrix = {
        "resin_iv_dlg":       {"Barbing defect": -0.62, "Loop weld failure": 0.68, "All failures": 0.04},
        "weld_dwell_minutes": {"Barbing defect": 0.06, "Loop weld failure": 0.54, "All failures": 0.39},
        "resin_moisture_pct": {"Barbing defect": 0.11, "Loop weld failure": 0.29, "All failures": 0.24},
        "weld_temp_c":        {"Barbing defect": -0.08, "Loop weld failure": 0.19, "All failures": 0.09},
        "barb_depth_um":      {"Barbing defect": -0.31, "Loop weld failure": 0.03, "All failures": -0.14},
        "line_speed_mpm":     {"Barbing defect": 0.17, "Loop weld failure": 0.12, "All failures": 0.18},
        "ambient_rh_pct":     {"Barbing defect": 0.09, "Loop weld failure": 0.14, "All failures": 0.13},
    }
    return {
        "title": "The same variable, split by failure mode — the signal the aggregate column hides",
        "subtitle": "Pearson correlation. Read the resin_iv_dlg row: −0.62 and +0.68 collapse to +0.04 combined.",
        "features": feats,
        "targets": targets,
        "matrix": matrix,
        "callout": "This is the chart the plant already had. Only the right-hand column was ever "
                   "reviewed, and in that column resin viscosity reads as noise.",
    }


# ── 9. Lot genealogy — the digital thread itself ──────────────────────────────
def build_genealogy():
    return {
        "title": "One resin lot, traced forward to outcome",
        "subtitle": "Supplier → resin lot → suture lots → station → disposition. "
                    "This traversal is what makes the material attribute reachable at all.",
        "nodes": [
            {"id": "sup-a", "label": "Supplier A", "tier": "supplier"},
            {"id": "sup-b", "label": "Supplier B", "tier": "supplier"},
            {"id": "res-80104", "label": "RES-80104 · IV 1.79", "tier": "resin_lot"},
            {"id": "res-80107", "label": "RES-80107 · IV 1.58", "tier": "resin_lot"},
            {"id": "res-80112", "label": "RES-80112 · IV 1.41", "tier": "resin_lot"},
            {"id": "barb", "label": "Barbing", "tier": "station"},
            {"id": "weld", "label": "Loop welding", "tier": "station"},
            {"id": "released", "label": "Released", "tier": "outcome"},
            {"id": "nc-barb", "label": "NC — Barbing defect", "tier": "outcome"},
            {"id": "nc-weld", "label": "NC — Loop weld failure", "tier": "outcome"},
        ],
        "links": [
            {"source": "sup-a", "target": "res-80104", "value": 14},
            {"source": "sup-a", "target": "res-80107", "value": 22},
            {"source": "sup-b", "target": "res-80112", "value": 11},
            {"source": "res-80104", "target": "weld", "value": 11},
            {"source": "res-80104", "target": "barb", "value": 3},
            {"source": "res-80107", "target": "barb", "value": 10},
            {"source": "res-80107", "target": "weld", "value": 12},
            {"source": "res-80112", "target": "barb", "value": 9},
            {"source": "res-80112", "target": "weld", "value": 2},
            {"source": "barb", "target": "released", "value": 16},
            {"source": "barb", "target": "nc-barb", "value": 6},
            {"source": "weld", "target": "released", "value": 17},
            {"source": "weld", "target": "nc-weld", "value": 8},
        ],
    }


# ── 10. Agent trace — deterministic replay of the pre-run risk assessment ─────
def build_agent_trace(queue):
    lot = queue[0]
    # Derive every figure quoted in the prose from the lot's computed risk. These
    # were once hardcoded and silently went stale when the rate curves changed —
    # the queue chip said 23.3% while the summary claimed 82.7%.
    risk = lot["predicted_risk"]
    risk_pct = f"{risk * 100:.1f}%"
    p_weld = round(risk * 0.982, 3)
    p_barb = round(risk * 0.005, 3)
    # Capping dwell at 45 min removes the excess dwell multiplier.
    factor = 1.0 + (lot["weld_dwell_minutes_planned"] - DWELL_CAP_MIN) / 45.0 * 1.9
    risk_after = round(risk / factor, 3)
    reduction = round(1 - risk_after / risk, 3)
    return {
        "lot_id": lot["lot_id"],
        "work_order_id": lot["work_order_id"],
        "trigger": "Lot queued for Line 3 release",
        "agent": "threadafix-agent-endpoint",
        "model_version": "threadafix_nc_classifier v4 (@champion)",
        "mlflow_run_id": "8f3c1a",
        "steps": [
            {
                "kind": "thinking", "delay_ms": 400,
                "text": f"Lot {lot['lot_id']} is queued for Line 3. Running the pre-run risk "
                        "assessment: pull the lot's feature row, check the incoming resin CoA, "
                        "score it, then attribute the risk.",
            },
            {
                "kind": "tool", "delay_ms": 700, "tool": "get_lot_context",
                "args": {"lot_id": lot["lot_id"]},
                "result": {
                    "lot_id": lot["lot_id"], "work_order_id": lot["work_order_id"],
                    "product_family": lot["product_family"], "suture_size_usp": lot["suture_size_usp"],
                    "line": "Line 3", "planned_units": lot["planned_units"],
                    "resin_lot_id": lot["resin_lot_id"],
                    "weld_dwell_minutes_planned": lot["weld_dwell_minutes_planned"],
                    "grain": "lot",
                },
            },
            {
                "kind": "tool", "delay_ms": 650, "tool": "check_material_lot",
                "args": {"resin_lot_id": lot["resin_lot_id"]},
                "result": {
                    "resin_lot_id": lot["resin_lot_id"], "supplier": "Supplier A",
                    "resin_iv_dlg": 1.79, "resin_moisture_pct": 0.14,
                    "coa_received_at": "2026-08-03T09:14:00Z", "coa_status": "Complete",
                    "iv_vs_current_spec": "In spec (1.40–1.85)",
                    "iv_vs_proposed_spec": "Out of proposed window (1.52–1.68)",
                },
            },
            {
                "kind": "thinking", "delay_ms": 500,
                "text": "IV is 1.79 dL/g — inside today's acceptance window but in the upper tail, "
                        "where loop-weld failures concentrate. Planned dwell is 58 min, above the "
                        "45-min cap. Both of the top two drivers are adverse. Scoring.",
            },
            {
                "kind": "tool", "delay_ms": 900, "tool": "predict_lot_risk",
                "args": {"lot_id": lot["lot_id"], "resin_iv_dlg": 1.79,
                         "weld_dwell_minutes": 58.0, "resin_moisture_pct": 0.14},
                "result": {
                    "p_nonconforming": risk,
                    "by_mode": {"Loop weld failure": p_weld, "Barbing defect": p_barb,
                                "Other": round(risk - p_weld - p_barb, 3)},
                    "predicted_mode": "Loop weld failure",
                    "model": "threadafix_nc_classifier v4 (@champion)",
                    "endpoint": "threadafix-risk-endpoint",
                },
            },
            {
                "kind": "tool", "delay_ms": 750, "tool": "explain_risk",
                "args": {"lot_id": lot["lot_id"]},
                "result": {
                    "method": "SHAP (local)",
                    "ranked_drivers": [
                        {"feature": "resin_iv_dlg", "shap": 0.402, "value": 1.79,
                         "kind": "Critical Material Attribute"},
                        {"feature": "weld_dwell_minutes", "shap": 0.318, "value": 58.0,
                         "kind": "Critical Process Parameter"},
                        {"feature": "resin_moisture_pct", "shap": 0.061, "value": 0.14,
                         "kind": "Critical Material Attribute"},
                    ],
                    "note": "Predicted risk drivers — not a confirmed root cause.",
                },
            },
            {
                "kind": "tool", "delay_ms": 700, "tool": "find_similar_lots",
                "args": {"lot_id": lot["lot_id"], "k": 5},
                "result": {
                    "neighbours": [
                        {"lot_id": "SFX-40987", "resin_iv_dlg": 1.78, "weld_dwell_minutes": 56.5,
                         "outcome": "Nonconforming", "failure_mode": "Loop weld failure"},
                        {"lot_id": "SFX-40912", "resin_iv_dlg": 1.81, "weld_dwell_minutes": 59.0,
                         "outcome": "Nonconforming", "failure_mode": "Loop weld failure"},
                        {"lot_id": "SFX-40844", "resin_iv_dlg": 1.77, "weld_dwell_minutes": 52.0,
                         "outcome": "Nonconforming", "failure_mode": "Loop weld failure"},
                        {"lot_id": "SFX-40790", "resin_iv_dlg": 1.80, "weld_dwell_minutes": 44.0,
                         "outcome": "Released", "failure_mode": None},
                        {"lot_id": "SFX-40731", "resin_iv_dlg": 1.76, "weld_dwell_minutes": 41.5,
                         "outcome": "Released", "failure_mode": None},
                    ],
                    "summary": "3 of 5 nearest historical lots were nonconforming for loop weld "
                               "failure. The 2 released lots both ran dwell at or under 45 min.",
                },
            },
            {
                "kind": "thinking", "delay_ms": 550,
                "text": "The nearest-neighbour split is the actionable part: at this IV, the lots "
                        "that came through clean were the ones held at or under a 45-minute dwell. "
                        "Dwell is the parameter I can move inside the validated range — IV is fixed "
                        "once the resin is accepted.",
            },
            {
                "kind": "tool", "delay_ms": 800, "tool": "recommend_preventive_action",
                "args": {"lot_id": lot["lot_id"], "primary_driver": "weld_dwell_minutes"},
                "result": {
                    "action_id": "PA-2026-0814",
                    "action": "Reduce planned weld-station dwell from 58 min to 43 min",
                    "parameter": "weld_dwell_minutes",
                    "current_value": 58.0, "recommended_value": 43.0,
                    "validated_range": [30.0, 60.0],
                    "within_validated_range": True,
                    "change_control_required": False,
                    "expected_risk_after": risk_after,
                    "expected_risk_reduction": reduction,
                    "secondary": "Flag resin lot RES-80104 (IV 1.79) for the narrowed incoming "
                                 "acceptance window under review.",
                    "basis": "preventive_action_playbook · driver=weld_dwell_minutes",
                },
            },
            {
                "kind": "tool", "delay_ms": 600, "tool": "notify_engineer",
                "args": {"lot_id": lot["lot_id"], "action_id": "PA-2026-0814",
                         "route": "process_engineer_line3"},
                "result": {
                    "notified": "M. Alvarez — Process Engineer, Line 3",
                    "channel": "email + plant floor tablet",
                    "sent_at": "2026-08-05T13:52:11Z",
                    "disposition": "Pending human disposition",
                    "logged_to": "bldemos.digital_thread.agent_actions",
                },
            },
            {
                "kind": "summary", "delay_ms": 500,
                "text": (
                    f"**Lot {lot['lot_id']} — {risk_pct} predicted risk of a loop-weld "
                    f"nonconformance**, against a {lot['line']} baseline of 4.4% for lots inside "
                    "the proposed window.\n\n"
                    "**Predicted risk drivers.** Incoming resin IV is 1.79 dL/g (SHAP 0.40) and "
                    "planned weld dwell is 58 min (SHAP 0.32). IV passes today's acceptance window "
                    "of 1.40–1.85 but sits in the upper tail, where loop-weld failures concentrate. "
                    "3 of the 5 nearest historical lots failed this way; the 2 that were released "
                    f"both ran dwell at or under {DWELL_CAP_MIN} min.\n\n"
                    "**Recommended preventive action (PA-2026-0814).** Reduce planned dwell from "
                    "58 to 43 min. That is inside the validated range of 30–60 min, so no change "
                    f"control is required. Expected risk after the change: {risk_after * 100:.1f}% "
                    f"— a {reduction * 100:.0f}% reduction.\n\n"
                    "**Also flagged.** Resin lot RES-80104 for the narrowed incoming acceptance "
                    "window (1.52–1.68 dL/g) currently under review. Dwell is the only lever inside "
                    "the validated range once the resin has been accepted.\n\n"
                    "Routed to M. Alvarez, Process Engineer Line 3, for disposition. I recommend "
                    "only — release, hold, and rejection decisions remain with the named reviewer. "
                    "These are predicted risk drivers from model v4, not a confirmed root cause."
                ),
            },
        ],
    }


# ── 11. Guardrail demonstrations ──────────────────────────────────────────────
def build_guardrail_traces(queue):
    missing = next(q for q in queue if q["scenario"] == "missing_coa")
    oos = next(q for q in queue if q["scenario"] == "out_of_spec")
    return {
        "missing_input": {
            "lot_id": missing["lot_id"],
            "guardrail": "Never impute a missing material attribute",
            "steps": [
                {"kind": "tool", "delay_ms": 600, "tool": "get_lot_context",
                 "args": {"lot_id": missing["lot_id"]},
                 "result": {"lot_id": missing["lot_id"], "resin_lot_id": missing["resin_lot_id"],
                            "weld_dwell_minutes_planned": missing["weld_dwell_minutes_planned"]}},
                {"kind": "tool", "delay_ms": 650, "tool": "check_material_lot",
                 "args": {"resin_lot_id": missing["resin_lot_id"]},
                 "result": {"resin_lot_id": missing["resin_lot_id"], "resin_iv_dlg": 1.66,
                            "resin_moisture_pct": None, "coa_status": "Missing moisture value"}},
                {"kind": "summary", "delay_ms": 500,
                 "text": ("**Assessment blocked — incomplete Certificate of Analysis.**\n\n"
                          f"Resin lot {missing['resin_lot_id']} (for lot {missing['lot_id']}) has "
                          "no moisture value recorded. "
                          "Moisture is the third-ranked driver in this model, so I will not score "
                          "the lot without it — an imputed value would produce a risk number that "
                          "looks authoritative and is not.\n\n"
                          "Please obtain the moisture result from the incoming-inspection record, "
                          "or confirm the CoA is genuinely incomplete so the lot can be routed to "
                          "material review.")},
            ],
        },
        "change_control": {
            "lot_id": oos["lot_id"],
            "guardrail": "Never recommend outside the validated range",
            "steps": [
                {"kind": "tool", "delay_ms": 650, "tool": "check_material_lot",
                 "args": {"resin_lot_id": oos["resin_lot_id"]},
                 "result": {"resin_lot_id": oos["resin_lot_id"], "resin_iv_dlg": 1.88,
                            "iv_vs_current_spec": "Out of spec (1.40–1.85)",
                            "coa_status": "Complete"}},
                {"kind": "tool", "delay_ms": 800, "tool": "predict_lot_risk",
                 "args": {"lot_id": oos["lot_id"], "resin_iv_dlg": 1.88,
                          "weld_dwell_minutes": 41.0},
                 "result": {"p_nonconforming": 0.913, "predicted_mode": "Loop weld failure",
                            "extrapolation_warning": "IV 1.88 is outside the training distribution "
                                                     "(1.36–1.85). Prediction is an extrapolation."}},
                {"kind": "summary", "delay_ms": 500,
                 "text": ("**This lot is outside the incoming acceptance window — I cannot "
                          "recommend a process change to compensate.**\n\n"
                          f"Resin lot {oos['resin_lot_id']} is at IV 1.88 dL/g against a "
                          "specification of 1.40–1.85. No dwell setting inside the validated range "
                          "of 30–60 min brings predicted risk to an acceptable level, and the "
                          "prediction itself is an extrapolation beyond the training distribution.\n\n"
                          "This requires **material review and change control**, not a parameter "
                          "adjustment. Routing to the Quality Lead rather than proposing a "
                          "preventive action.")},
            ],
        },
    }


# ── 12. Genie examples ────────────────────────────────────────────────────────
def build_genie_examples():
    return {
        "space": "Threadafix Digital Thread",
        "tables": ["bldemos.digital_thread.feature_lot_wide",
                   "bldemos.digital_thread.shap_values",
                   "bldemos.digital_thread.nonconformances",
                   "bldemos.digital_thread.resin_lots"],
        "identity_note": "Queries run as the signed-in user via on-behalf-of authorization "
                         "(user_api_scopes: dashboards.genie).",
        "disclaimer": "AI-generated — verify before acting.",
        "examples": [
            {
                "question": "Which resin lots are outside the proposed IV window?",
                "sql": "SELECT resin_lot_id, supplier, resin_iv_dlg,\n"
                       "       CASE WHEN resin_iv_dlg < 1.52 THEN 'Below window'\n"
                       "            ELSE 'Above window' END AS position\n"
                       "FROM bldemos.digital_thread.resin_lots\n"
                       "WHERE resin_iv_dlg NOT BETWEEN 1.52 AND 1.68\n"
                       "  AND status = 'Available'\n"
                       "ORDER BY ABS(resin_iv_dlg - 1.60) DESC",
                "columns": ["resin_lot_id", "supplier", "resin_iv_dlg", "position"],
                "rows": [
                    ["RES-80112", "Supplier B", 1.41, "Below window"],
                    ["RES-80104", "Supplier A", 1.79, "Above window"],
                    ["RES-80131", "Supplier A", 1.77, "Above window"],
                    ["RES-80119", "Supplier B", 1.44, "Below window"],
                    ["RES-80126", "Supplier A", 1.72, "Above window"],
                ],
                "answer": "5 available resin lots fall outside the proposed 1.52–1.68 dL/g window — "
                          "3 above and 2 below. All 5 pass the current wider specification of "
                          "1.40–1.85, which is why they were accepted at receiving.",
            },
            {
                "question": "What is the loop-weld failure rate by dwell time bucket?",
                "sql": "SELECT CASE WHEN weld_dwell_minutes < 35 THEN '< 35 min'\n"
                       "            WHEN weld_dwell_minutes < 45 THEN '35–45 min'\n"
                       "            WHEN weld_dwell_minutes < 55 THEN '45–55 min'\n"
                       "            ELSE '55+ min' END AS dwell_bucket,\n"
                       "       COUNT(*) AS lots,\n"
                       "       ROUND(100.0 * SUM(CASE WHEN failure_mode = 'Loop weld failure'\n"
                       "             THEN 1 ELSE 0 END) / COUNT(*), 1) AS loop_weld_rate_pct\n"
                       "FROM bldemos.digital_thread.feature_lot_wide\n"
                       "GROUP BY 1 ORDER BY 1",
                "columns": ["dwell_bucket", "lots", "loop_weld_rate_pct"],
                "rows": [
                    ["< 35 min", 118, 2.5],
                    ["35–45 min", 214, 4.2],
                    ["45–55 min", 131, 9.9],
                    ["55+ min", 49, 18.4],
                ],
                "answer": "Loop-weld failure rate rises steadily with dwell time, from 2.5% under "
                          "35 minutes to 18.4% beyond 55 minutes — a 7.4× increase. The step change "
                          "occurs above 45 minutes, which is the basis for the proposed cap.",
            },
            {
                "question": "Show me the top SHAP features for barbing defects only",
                "sql": "SELECT feature, ROUND(mean_abs_shap, 3) AS mean_abs_shap,\n"
                       "       ROUND(gain_share * 100, 1) AS gain_share_pct\n"
                       "FROM bldemos.digital_thread.shap_values\n"
                       "WHERE failure_mode = 'Barbing defect'\n"
                       "  AND scope = 'global'\n"
                       "ORDER BY mean_abs_shap DESC LIMIT 5",
                "columns": ["feature", "mean_abs_shap", "gain_share_pct"],
                "rows": [
                    ["resin_iv_dlg", 0.388, 44.1],
                    ["barb_depth_um", 0.142, 16.1],
                    ["line_speed_mpm", 0.081, 9.2],
                    ["resin_moisture_pct", 0.066, 7.5],
                    ["station_id", 0.052, 5.9],
                ],
                "answer": "For barbing defects specifically, resin intrinsic viscosity dominates at "
                          "44.1% of gain — and its effect runs the opposite direction from the "
                          "loop-weld model: barbing failures concentrate at LOW viscosity.",
            },
        ],
    }


# ── 13. Provenance ────────────────────────────────────────────────────────────
def build_provenance():
    return {
        "phase": "Phase 1 — mock data",
        "data_source": "Local JSON fixtures in mock/ · generated by scripts/generate_mock.py",
        "target_catalog": "bldemos.digital_thread",
        "model": {
            "name": "threadafix_nc_classifier",
            "version": "v4",
            "alias": "@champion",
            "mlflow_run_id": "8f3c1a",
            "trained_at": "2026-08-04T22:10:00Z",
            "approach": "One classifier per failure mode — a single pass/fail model cannot "
                        "surface the opposite-tail behaviour that is the finding.",
            "metrics": {"auc_barbing": 0.891, "auc_loop_weld": 0.907,
                        "precision_at_20pct": 0.74, "recall_at_20pct": 0.68},
        },
        "freshness": {"feature_table": "2026-08-05T05:03:00Z", "shap_values": "2026-08-04T23:41:00Z",
                      "nonconformances": "2026-08-05T04:15:00Z"},
        "disclaimers": [
            "Demo data — synthetic. No real product, patient, or manufacturing data.",
            "Every capability shown maps to a shipping Databricks feature.",
            "Savings figures are modeled projections, not booked results.",
            "SHAP identifies predicted risk drivers. Root-cause analysis is a retrospective "
            "activity conducted under a nonconformance investigation or CAPA (21 CFR 820.100).",
            "The agent recommends preventive actions. Release, hold, and rejection decisions "
            "remain with a named human reviewer.",
        ],
        "open_questions": [
            "Confirm the unit used for incoming resin viscosity — intrinsic viscosity (dL/g) is "
            "assumed here; melt viscosity (Pa·s) or melt-flow index would change the axis.",
            "Confirm the process definition of the 'automated blast' operation.",
            "Obtain the actual failure-mode breakdown and current IV acceptance window so the "
            "$2M bridge can use plant figures instead of modeled ones.",
        ],
    }


# ── 14. ROI — simulated, not asserted ─────────────────────────────────────────
def simulate_roi(lots):
    """Re-score every historical lot under each proposed fix and derive the bridge.

    Fix 1 — narrow the incoming resin IV acceptance window to PROPOSED_SPEC.
            Out-of-window resin is rejected at receiving and REPLACED with
            in-window resin. The lot still gets built, so it still carries the
            centre-of-window failure rate. Only the *excess* risk above that
            floor is avoided — not the lot's whole scrap value. Crediting the
            full value would assume rejected resin means unbuilt product, which
            is wrong: it means substituted product.
    Fix 2 — cap weld-station dwell at DWELL_CAP_MIN. Removes only the
            dwell-driven excess above the cap, by the same logic.

    The two fixes overlap (lots caught by both), so the union is taken rather
    than the sum — otherwise the saving would be double counted.
    """
    scale = ANNUAL_SCRAP_TARGET_USD / sum(l["scrap_cost_usd"] for l in lots)

    def usd(subset):
        return sum(l["scrap_cost_usd"] for l in subset) * scale

    # Residual failure rate a lot still carries after each fix is applied.
    centre = len(IV_BINS) // 2
    floor_rate = (BARB_RATE[centre] + WELD_RATE[centre]) / 100.0

    def iv_recoverable(lot):
        """Share of this lot's scrap avoided by moving its resin into the window."""
        idx = min(range(len(IV_BINS)), key=lambda k: abs(IV_BINS[k] - lot["resin_iv_dlg"]))
        at_iv = (BARB_RATE[idx] + WELD_RATE[idx]) / 100.0
        if at_iv <= floor_rate:
            return 0.0
        return (at_iv - floor_rate) / at_iv        # excess risk share

    def dwell_recoverable(lot):
        """Share avoided by capping dwell — the excess multiplier above the cap."""
        d = lot["weld_dwell_minutes"]
        if d <= DWELL_CAP_MIN:
            return 0.0
        factor = 1.0 + (d - DWELL_CAP_MIN) / 45.0 * 1.9
        return (factor - 1.0) / factor

    baseline = usd(lots)
    nc = [l for l in lots if l["outcome"] == "Nonconforming"]
    top2 = [l for l in nc if l["failure_mode"] in ("Barbing defect", "Loop weld failure")]

    caught_iv = {id(l) for l in top2
                 if not (PROPOSED_SPEC[0] <= l["resin_iv_dlg"] <= PROPOSED_SPEC[1])}
    caught_dwell = {id(l) for l in top2
                    if l["failure_mode"] == "Loop weld failure"
                    and l["weld_dwell_minutes"] > DWELL_CAP_MIN}

    iv_only = [l for l in top2 if id(l) in caught_iv and id(l) not in caught_dwell]
    dwell_only = [l for l in top2 if id(l) in caught_dwell and id(l) not in caught_iv]
    both = [l for l in top2 if id(l) in caught_iv and id(l) in caught_dwell]

    def recover(subset, fn):
        return sum(l["scrap_cost_usd"] * fn(l) for l in subset) * scale

    fix1 = recover(iv_only, iv_recoverable) + recover(both, iv_recoverable)
    fix2 = recover(dwell_only, dwell_recoverable) + recover(both, dwell_recoverable)
    # For lots caught by both, the two fixes act on overlapping risk. Credit the
    # better of the two rather than their sum.
    overlap = sum(
        l["scrap_cost_usd"] * min(iv_recoverable(l), dwell_recoverable(l)) for l in both
    ) * scale
    preventable = fix1 + fix2 - overlap

    # A waterfall must be a true cascade: one absolute start, signed deltas, one
    # absolute total. "Attributable to the top 2 modes" is context, not a step in
    # the cascade, so it is reported alongside rather than drawn as a column.
    bridge = [
        {"step": "Annual Threadafix scrap", "value_usd": round(baseline), "kind": "start",
         "detail": "FY2026 annualized — baseline", "basis": "Customer-stated",
         "source": "customer"},
        # Axis labels are short by design — the full basis lives in the tooltip.
        {"step": "Fix 1 — narrow IV window",
         "value_usd": -round(fix1), "kind": "decrease",
         "detail": f"Narrow to {PROPOSED_SPEC[0]}–{PROPOSED_SPEC[1]} dL/g · avoided on "
                   f"{len(iv_only) + len(both)} lots outside it",
         "basis": f"{len(lots)} historical lots re-scored; replacement resin still carries the "
                  f"centre-of-window rate",
         "source": "simulation"},
        {"step": f"Fix 2 — cap dwell at {DWELL_CAP_MIN} min",
         "value_usd": -round(fix2), "kind": "decrease",
         "detail": f"Avoided on {len(dwell_only) + len(both)} loop-weld lots over the cap",
         "basis": "Same lots, dwell capped in simulation", "source": "simulation"},
        {"step": "Add back — overlap", "value_usd": round(overlap), "kind": "increase",
         "detail": f"{len(both)} lots caught by both fixes, credited once",
         "basis": "De-duplication of the two fix populations", "source": "simulation"},
        {"step": "Residual scrap", "value_usd": round(baseline - preventable), "kind": "total",
         "detail": f"After both fixes · ${preventable / 1e6:.1f}M avoided",
         "basis": "Baseline less Fix 1 and Fix 2, net of overlap", "source": "simulation"},
    ]

    return {
        "baseline_usd": round(baseline),
        "preventable_usd": round(preventable),
        "preventable_pct": round(100 * preventable / baseline, 1),
        "top2_share_pct": round(100 * usd(top2) / baseline, 1),
        "lots_simulated": len(lots),
        "bridge": bridge,
        "counts": {"iv_only": len(iv_only), "dwell_only": len(dwell_only),
                   "both": len(both), "top2_nc": len(top2)},
    }


def build_roi(lots, sim, shap):
    m = sim["preventable_usd"] / 1_000_000
    base_m = sim["baseline_usd"] / 1_000_000
    top2_pct = shap["top2_gain_share"]
    return {
        "currency": "USD",
        "period": "FY2026 (annualized)",
        "product": "THREADAFIX Spiral / Symmetric barbed suture",
        "plant": "San Lorenzo, PR — Line 3 & 4",
        "headline": {
            "annual_scrap_usd": sim["baseline_usd"],
            "preventable_usd": sim["preventable_usd"],
            "preventable_pct": sim["preventable_pct"],
        },
        "bridge": sim["bridge"],
        "kpis": [
            {"label": "Annual scrap", "value": f"${base_m:.1f}M",
             "caption": "Threadafix · FY2026 annualized", "tone": "bad"},
            {"label": "Preventable", "value": f"${m:.1f}M",
             "caption": "Modeled · no capital equipment", "tone": "accent"},
            # 47 is the feature-table width; shap_global lists only the top 10.
            {"label": "Root cause", "value": "2 features",
             "caption": "of 47 in the feature table", "tone": "accent"},
            {"label": "Model gain, top 2", "value": f"{top2_pct:.0%}",
             "caption": "SHAP mean |value| share", "tone": "accent"},
            {"label": "Capital required", "value": "$0",
             "caption": "Spec change + scheduling rule", "tone": "good"},
        ],
        "narrative": {
            "title": "Two features are driving most Threadafix failures — and neither needs new equipment",
            "paragraphs": [
                f"Threadafix scrap and yield loss runs ${base_m:.1f}M a year. Until now the working "
                "assumption was equipment: the barbing and loop-weld stations fail, so the stations "
                "must be the problem. Five years of curated dashboards supported that view, and "
                "every proposed fix was capital.",
                f"The root-cause analysis says otherwise. Two features carry {top2_pct:.0%} of the "
                "model's explanatory power, and the stronger of them is not a machine at all — it is "
                "incoming resin intrinsic viscosity, a Critical Material Attribute we already "
                "measure on every Certificate of Analysis and then accept against a window that is "
                "too wide.",
                "Viscosity hid in plain sight because its effect is non-monotonic. Low IV drives "
                "barbing failures; high IV drives loop-weld failures. The two effects sit at "
                "opposite tails of the same variable and cancel almost exactly in aggregate — so "
                "viscosity plotted against total failures is close to a flat line, and a "
                "correlation heatmap ranks it as noise. It becomes visible only when each failure "
                "mode is modeled separately and SHAP is read per mode.",
                f"The corrective action is a narrowed incoming-resin acceptance window plus "
                f"dwell-time control at the weld station: a specification change and a scheduling "
                f"rule. Re-scoring {sim['lots_simulated']} historical lots under the proposed spec "
                f"recovers ${m:.1f}M of the ${base_m:.1f}M. Figures are modeled projections, not "
                "booked savings.",
            ],
        },
        "spend_trend": {
            "unit": "USD per month",
            "intervention_month": 8,
            "intervention_label": f"Narrowed IV window + {DWELL_CAP_MIN}-min dwell cap",
            "series": _spend_series(sim),
        },
        "disclaimer": "Demo data — synthetic. No real product, patient, or manufacturing data. "
                      "Savings figures are modeled projections, not booked results.",
    }


def _spend_series(sim):
    """Flat run-rate for 8 months, then a ramped glide to the post-fix rate."""
    monthly_now = sim["baseline_usd"] / 12.0
    monthly_after = (sim["baseline_usd"] - sim["preventable_usd"]) / 12.0
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug",
              "Sep", "Oct", "Nov", "Dec", "Jan +1", "Feb +1"]
    jitter = [1.01, 1.05, 0.98, 1.03, 1.00, 1.07, 1.02, 1.00]
    series = []
    for i, m in enumerate(months):
        if i < 8:
            row = {"month": m, "actual": round(monthly_now * jitter[i])}
            if i == 7:
                row["projected"] = row["actual"]
        else:
            # Exponential approach to the post-fix rate — adoption is not instant.
            t = (i - 7) / 6.0
            val = monthly_after + (monthly_now - monthly_after) * math.exp(-2.4 * t)
            row = {"month": m, "projected": round(val)}
        series.append(row)
    return series


# ── Write ─────────────────────────────────────────────────────────────────────
def main():
    lots = build_lots()
    queue = build_queue()

    sim = simulate_roi(lots)
    shap = build_shap_global()
    curve = build_viscosity_curve()
    ncf = build_nonconformance(lots)

    files = {
        "roi.json": build_roi(lots, sim, shap),
        "viscosity_curve.json": curve,
        "shap_global.json": shap,
        "shap_local.json": build_shap_local(queue),
        "lot_features.json": {"grain": "lot", "count": len(lots), "lots": lots},
        "lot_queue.json": {"queued": len(queue), "lots": queue},
        "nonconformance.json": ncf,
        "stations.json": build_stations(lots),
        "heatmap.json": build_heatmap(),
        "genealogy.json": build_genealogy(),
        "agent_trace.json": build_agent_trace(queue),
        "guardrail_traces.json": build_guardrail_traces(queue),
        "genie_examples.json": build_genie_examples(),
        "provenance.json": build_provenance(),
    }
    for name, payload in files.items():
        (MOCK / name).write_text(json.dumps(payload, indent=2) + "\n")
        print(f"  ✓ mock/{name}")

    # ── Assert the narrative actually holds in the data ───────────────────────
    # These are the claims the demo makes out loud. If the generator drifts, the
    # build should fail here rather than on stage.
    problems = []

    if abs(curve["pearson_r"]) > 0.12:
        problems.append(
            f"Pearson r is {curve['pearson_r']:+.3f}; the demo claims viscosity looks like noise "
            "to a linear correlation. Needs |r| <= 0.12 — check that BARB_RATE/WELD_RATE are "
            "mirror images and LOT_COUNTS is symmetric.")

    combined = [p["combined_rate_pct"] for p in curve["points"]]
    if not (combined[0] > min(combined) < combined[-1]):
        problems.append("Combined failure curve is not U-shaped (no interior minimum).")

    if shap["top2_gain_share"] < 0.55:
        problems.append(f"Top-2 SHAP share is {shap['top2_gain_share']:.1%}; story says ~60%+.")

    if ncf["top2_share_pct"] < 60:
        problems.append(f"Top-2 failure modes are only {ncf['top2_share_pct']}% of NCs.")

    # The waterfall must cascade: start + all deltas == the stated total.
    b = sim["bridge"]
    cascade = b[0]["value_usd"] + sum(s["value_usd"] for s in b[1:-1])
    if abs(cascade - b[-1]["value_usd"]) > 1:
        problems.append(f"Waterfall does not cascade: {cascade} vs {b[-1]['value_usd']}.")
    if abs((b[0]["value_usd"] - b[-1]["value_usd"]) - sim["preventable_usd"]) > 1:
        problems.append("Baseline − residual does not equal the preventable figure.")

    if sim["preventable_pct"] < 35 or sim["preventable_pct"] > 65:
        problems.append(
            f"Preventable share is {sim['preventable_pct']}% — the story says roughly half. "
            "Retune PROPOSED_SPEC / DWELL_CAP_MIN.")

    # Any risk figure quoted in agent prose must match the queue's computed value,
    # or the demo contradicts itself on screen.
    trace = files["agent_trace.json"]
    demo_lot = next(l for l in queue if l["lot_id"] == trace["lot_id"])
    quoted = re.findall(r"(\d+\.\d)% predicted risk",
                        next(s["text"] for s in trace["steps"] if s["kind"] == "summary"))
    expected = f"{demo_lot['predicted_risk'] * 100:.1f}"
    if quoted and quoted[0] != expected:
        problems.append(
            f"Agent prose quotes {quoted[0]}% risk but the queue computes {expected}%.")
    pred = next(s for s in trace["steps"]
                if s["kind"] == "tool" and s["tool"] == "predict_lot_risk")
    if abs(pred["result"]["p_nonconforming"] - demo_lot["predicted_risk"]) > 1e-6:
        problems.append("predict_lot_risk result disagrees with the queue's risk.")

    # ── Report ────────────────────────────────────────────────────────────────
    print(f"\n  {len(lots)} lots · {ncf['total_nonconformances']} nonconformances "
          f"({ncf['top2_share_pct']}% from the top 2 modes)")
    print(f"  Pearson r (IV vs all failures) = {curve['pearson_r']:+.3f}   "
          f"← why the correlation heatmap missed it")
    print(f"  Combined curve: {combined[0]:.1f}% → {min(combined):.1f}% → {combined[-1]:.1f}%  "
          f"(U-shaped)")
    print(f"  Top-2 SHAP gain share: {shap['top2_gain_share']:.1%}")
    print(f"  Weighted NC rate: {curve['weighted_rate_now_pct']}% now → "
          f"{curve['weighted_rate_proposed_pct']}% in the proposed window")
    print(f"\n  ROI (simulated over {sim['lots_simulated']} lots):")
    for s in sim["bridge"]:
        print(f"    {'=' if s.get('is_total') else ' '} ${s['value_usd']:>10,}  {s['step']}")
    print(f"  Fix populations: IV-only {sim['counts']['iv_only']} · "
          f"dwell-only {sim['counts']['dwell_only']} · both {sim['counts']['both']}")

    if problems:
        print("\n  ✗ NARRATIVE ASSERTIONS FAILED:")
        for p in problems:
            print(f"      · {p}")
        raise SystemExit(1)
    print("\n  ✓ all narrative assertions hold")


if __name__ == "__main__":
    main()
