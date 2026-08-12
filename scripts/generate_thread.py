#!/usr/bin/env python3
"""
Generate mock/lot_threads.json — the per-lot digital thread.

The thread is spec-vs-actual by design: every stage carries the SPECIFICATION
(the target/range from the master recipe — the Device Master Record), the ACTUAL
recorded for the lot that ran (the Device History Record), the equipment that
produced it, and the lineage it inherited or passed downstream. The deviation
between spec and actual is what the RCA agent reasons over.

The hero lot L-26-0891 (FAILED) and its reference good lot L-26-0890 (PASSED)
carry the exact demo numbers: barb depth spec 108–116 µm, actual 128.7 vs 111.4;
spindle-4 vibration spec ≤ 2.4 mm/s, actual 2.8 vs 2.1; tensile spec ≥ 22 N,
actual 19.0 vs 24.1. Everything else is seeded noise inside spec.
"""
import hashlib
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MOCK = ROOT / "mock"

STAGES = [
    {"id": "material", "name": "Material", "label": "Resin receiving", "icon": "database"},
    {"id": "extrusion", "name": "Extrusion", "label": "Extrusion & draw", "icon": "layers"},
    {"id": "barbing", "name": "Barbing", "label": "Rotary barbing", "icon": "wrench"},
    {"id": "welding", "name": "Welding", "label": "Loop welding", "icon": "target"},
    {"id": "inspection", "name": "Inspection", "label": "Vision & tensile", "icon": "activity"},
    {"id": "packaging", "name": "Packaging", "label": "Tray seal & pack", "icon": "shield"},
]

# Specification (target/range) per stage headline signal — the master recipe.
SPEC = {
    "material": "1.40–1.85",
    "extrusion": "40–44",
    "barbing": "108–116",
    "welding": "3.2–3.6",
    "inspection": "≥ 22",
    "packaging": "150–160",
}
VIB_SPEC = "≤ 2.4"


def seeded(lot_id, key, lo, hi):
    h = hashlib.md5(f"{lot_id}:{key}".encode()).hexdigest()
    return lo + (int(h[:8], 16) / 0xFFFFFFFF) * (hi - lo)


def item(label, value, flag=None, spec=None):
    d = {"label": label, "value": value}
    if spec:
        d["spec"] = spec
    if flag:
        d["flag"] = flag
    return d


def group(name, items):
    return {"group": name, "items": items}


def headline(label, value, unit, flag, stage):
    return {"label": label, "value": value, "unit": unit, "flag": flag, "spec": SPEC[stage]}


# ── Hero lots — crafted to the demo numbers ─────────────────────────────────────
def hero_nodes(failed):
    barb = "128.7" if failed else "111.4"
    barb_flag = "alarm" if failed else "ok"
    vib = "2.8" if failed else "2.1"
    vib_flag = "alarm" if failed else "ok"
    tensile = "19.0" if failed else "24.1"
    tensile_flag = "alarm" if failed else "ok"
    iv = "1.38" if failed else "1.37"
    out = "4,820" if failed else "4,905"
    self_lot = "L-26-0891" if failed else "L-26-0890"

    return [
        {
            "stage": "material",
            "time": "08:12:04–08:20:41",
            "status": "watch",
            "headline": headline("Resin IV", iv, "dL/g", "watch", "material"),
            "evidence": [
                group("Material", [
                    item("Resin lot", "RES-2318" if failed else "RES-2317"),
                    item("Supplier", "Supplier A"),
                    item("Intrinsic viscosity", f"{iv} dL/g", "watch", spec="1.40–1.85 dL/g"),
                    item("Moisture", "0.14%", spec="≤ 0.20%"),
                ]),
                group("Recipe", [item("Acceptance window", "1.40–1.85 dL/g")]),
                group("Environment", [item("Dock temp", "21 °C"), item("Humidity", "58%")]),
                group("Operator", [item("Inspector", "2291")]),
                group("Lineage", [
                    item("Consumed by", "L-26-0891 · L-26-0893"),
                    item("Downstream", "2 suture lots"),
                ]),
                group("Quality", [item("Disposition", "Accepted — low IV", "watch")]),
            ],
        },
        {
            "stage": "extrusion",
            "time": "09:41:55–11:02:13",
            "status": "ok",
            "headline": headline("Line speed", "42.3" if failed else "42.1", "m/min", "ok", "extrusion"),
            "evidence": [
                group("Machine", [item("Extruder", "EXT-02"), item("Draw ratio", "5.8×", spec="5.6–6.0×")]),
                group("Recipe", [item("Barrel temp", "228 °C", spec="222–232 °C"), item("Speed set", "42 m/min", spec="40–44")]),
                group("Environment", [item("Humidity", "60%")]),
                group("Operator", [item("Operator", "3310")]),
                group("Sensors", [item("Diameter", "0.302 mm", spec="0.298–0.306"), item("Tension", "nominal")]),
                group("Quality", [item("In-line check", "pass")]),
            ],
        },
        {
            "stage": "barbing",
            "time": "14:03:22–14:11:08",
            "status": "alarm" if failed else "ok",
            "headline": headline("Barb depth", barb, "µm", barb_flag, "barbing"),
            "evidence": [
                group("Machine", [item("Machine", "BARB-03"), item("Spindle", "4 of 6")]),
                group("Recipe", [item("Recipe", "SUT-PDO-2.0-v17"), item("Barb depth target", f"{barb} µm", barb_flag, spec="108–116 µm")]),
                group("Environment", [item("Humidity", "63%" if failed else "58%", "watch" if failed else None, spec="≤ 60%")]),
                group("Operator", [item("Operator", "4837")]),
                group("Sensors", [
                    item("Barb depth", f"{barb} µm", barb_flag, spec="108–116 µm"),
                    item("Spindle-4 vibration", f"{vib} mm/s", vib_flag, spec=f"{VIB_SPEC} mm/s"),
                ]),
                group("Maintenance", [item("Cutter installed", "17 days ago" if failed else "3 days ago", "watch" if failed else None, spec="≤ 14 days")]),
                group("Lineage", [
                    item("Input lot", self_lot),
                    item("Output units", out),
                    item("Cutter also ran", "L-26-0888 (held)" if failed else "—", "watch" if failed else None),
                ]),
            ],
        },
        {
            "stage": "welding",
            "time": "15:22:40–16:04:19",
            "status": "ok",
            "headline": headline("Weld dwell", "3.45" if failed else "3.44", "min", "ok", "welding"),
            "evidence": [
                group("Machine", [item("Welder", "WLD-01")]),
                group("Recipe", [item("Dwell target", "3.4 min", spec="3.2–3.6 min"), item("Weld temp", "214 °C", spec="208–218 °C")]),
                group("Environment", [item("Humidity", "61%")]),
                group("Operator", [item("Operator", "4837")]),
                group("Sensors", [item("Bond force", "nominal"), item("Dwell", f'{"3.45" if failed else "3.44"} min', "ok", spec="3.2–3.6 min")]),
                group("Quality", [item("Weld check", "pass")]),
            ],
        },
        {
            "stage": "inspection",
            "time": "16:40:02–17:15:33",
            "status": "alarm" if failed else "ok",
            "headline": headline("Knot-pull tensile", tensile, "N", tensile_flag, "inspection"),
            "evidence": [
                group("Machine", [item("Tester", "TENSILE-04"), item("Sample", "1 in 50")]),
                group("Recipe", [item("Spec minimum", "≥ 22 N")]),
                group("Operator", [item("QC analyst", "1180")]),
                group("Sensors", [
                    item("Knot-pull tensile", f"{tensile} N", tensile_flag, spec="≥ 22 N"),
                    item("Vision defects", "3.1%" if failed else "0.4%", "alarm" if failed else "ok", spec="≤ 1.0%"),
                ]),
                group("Quality", [
                    item("Result", "Flagged — pending QA" if failed else "PASS", tensile_flag),
                    item("Predicted P(fail)" if failed else "Failure rate", "18.7%" if failed else "1.1%", tensile_flag),
                ]),
            ],
        },
        {
            "stage": "packaging",
            "time": "18:02:11–18:44:50",
            "status": "ok",
            "headline": headline("Seal temp", "156.2" if failed else "155.9", "°C", "ok", "packaging"),
            "evidence": [
                group("Machine", [item("Sealer", "SEAL-02"), item("Cavities", "10")]),
                group("Recipe", [item("Seal temp target", "156 °C", spec="150–160 °C")]),
                group("Environment", [item("Cleanroom", "ISO 7")]),
                group("Operator", [item("Operator", "2044")]),
                group("Sensors", [item("Seal integrity", "pass"), item("Leak test", "pass")]),
                group("Quality", [item("Held for QC", "yes" if failed else "released")]),
            ],
        },
    ]


HERO_RCA = {
    "confidence": 0.91,
    "evidence_count": 14,
    "systems": 4,
    "recommended_action": "Inspect / replace the Spindle 4 cutter on BARB-03",
    "root_cause": "Spindle 4 cutter wear drove barb depth out of spec (128.7 µm actual vs a 108–116 µm spec), which is strongly associated with the knot-pull tensile failures.",
    "steps": [
        {"n": 1, "title": "Risk flagged at inspection", "detail": "Knot-pull tensile read 19.0 N against a ≥ 22 N spec — flagged at 18.7% predicted P(fail), pending disposition.", "focus": "inspection"},
        {"n": 2, "title": "Tracing upstream process history", "detail": "Walking the thread back: inspection → welding → barbing → extrusion → material.", "focus": "barbing", "trace": ["inspection", "welding", "barbing", "extrusion", "material"]},
        {"n": 3, "title": "Comparing against passing lots", "detail": "L-26-0890 and L-26-0892 passed on the same resin and recipe. Resin IV actual matched (1.37 vs 1.38, both within the low tail) — material is not the differentiator.", "focus": None},
        {"n": 4, "title": "Spec deviation isolated", "detail": "Barb depth actual = 128.7 µm against a 108–116 µm spec (+12.7 over max). The passing lot ran 111.4 µm — in spec.", "focus": "barbing"},
        {"n": 5, "title": "Looking for why the actual drifted", "detail": "Spindle-4 vibration actual 2.8 mm/s vs a ≤ 2.4 spec; cutter 17 days in service against a ≤ 14-day limit; recipe SUT-PDO-2.0-v17 unchanged.", "focus": "barbing"},
        {"n": 6, "title": "Probable root cause", "detail": "Spindle 4 cutter wear pushed barb depth out of spec, strongly associated with the tensile failures.", "focus": "barbing", "culprit": True},
    ],
}

HERO_COMPARE = {
    "good_lot": "L-26-0890",
    "rows": [
        {"signal": "Resin viscosity", "spec": "1.40–1.85", "good": "1.37", "bad": "1.38", "unit": "dL/g", "delta": False},
        {"signal": "Extrusion speed", "spec": "40–44", "good": "42.1", "bad": "42.3", "unit": "m/min", "delta": False},
        {"signal": "Barb depth", "spec": "108–116", "good": "111.4", "bad": "128.7", "unit": "µm", "delta": True},
        {"signal": "Spindle-4 vibration", "spec": VIB_SPEC, "good": "2.1", "bad": "2.8", "unit": "mm/s", "delta": True},
        {"signal": "Weld time", "spec": "3.2–3.6", "good": "3.44", "bad": "3.45", "unit": "min", "delta": False},
        {"signal": "Knot-pull tensile", "spec": "≥ 22", "good": "24.1", "bad": "19.0", "unit": "N", "delta": True},
    ],
}


# ── Other RCA-eligible lots (failed / hold) — distinct root causes ──────────────
def apply_overrides(nodes, overrides):
    for n in nodes:
        o = overrides.get(n["stage"])
        if not o:
            continue
        n["status"] = o["status"]
        n["headline"]["value"] = o["value"]
        n["headline"]["flag"] = o["flag"]
        if "evidence" in o:
            n["evidence"] = o["evidence"]
    return nodes


# L-26-0887 · FAILED · loop-weld failure driven by excess dwell on high-IV resin
OV_0887 = {
    "material": {"status": "watch", "value": "1.79", "flag": "watch", "evidence": [
        group("Material", [item("Resin lot", "RES-2291"), item("Intrinsic viscosity", "1.79 dL/g", "watch", spec="1.40–1.85 dL/g")]),
        group("Quality", [item("Disposition", "Accepted — high IV", "watch")]),
    ]},
    "welding": {"status": "alarm", "value": "3.72", "flag": "alarm", "evidence": [
        group("Machine", [item("Welder", "WLD-01")]),
        group("Recipe", [item("Dwell target", "3.4 min", spec="3.2–3.6 min")]),
        group("Sensors", [item("Weld dwell", "3.72 min", "alarm", spec="3.2–3.6 min"), item("Weld temp", "201 °C", "watch", spec="208–218 °C")]),
        group("Lineage", [item("Input lot", "L-26-0887"), item("Output units", "4,610")]),
        group("Quality", [item("Weld check", "FAIL", "alarm")]),
    ]},
    "inspection": {"status": "alarm", "value": "14.2", "flag": "alarm", "evidence": [
        group("Machine", [item("Tester", "TENSILE-04"), item("Sample", "1 in 50")]),
        group("Sensors", [item("Knot-pull tensile", "14.2 N", "alarm", spec="≥ 22 N")]),
        group("Quality", [item("Result", "NONCONFORMING", "alarm"), item("Failure rate", "18.7%", "alarm")]),
    ]},
}
RCA_0887 = {
    "confidence": 0.87, "evidence_count": 12, "systems": 3,
    "recommended_action": "Cap weld-station dwell at 3.5 min for high-IV resin lots; re-inspect the L-26-0887 weld population.",
    "root_cause": "Excess weld-station dwell on a high-IV resin lot over-processed the loop weld, which failed knot-pull.",
    "steps": [
        {"n": 1, "title": "Failure detected", "detail": "Knot-pull tensile actual 14.2 N against a ≥ 22 N spec — the lot was scrapped.", "focus": "inspection"},
        {"n": 2, "title": "Tracing upstream process history", "detail": "Walking the thread back: inspection → welding → barbing → material.", "focus": "welding", "trace": ["inspection", "welding", "barbing", "material"]},
        {"n": 3, "title": "Comparing against passing lots", "detail": "Passing lots on the same recipe held weld dwell inside 3.2–3.6 min. Barbing was in spec, so the failure is at the weld.", "focus": None},
        {"n": 4, "title": "Spec deviation isolated", "detail": "Weld dwell actual 3.72 min vs a 3.2–3.6 min spec (over the ceiling), on resin at the high IV tail (1.79 dL/g).", "focus": "welding"},
        {"n": 5, "title": "Looking for why the actual drifted", "detail": "High-IV resin needs less dwell, not more; the station ran a fixed recipe and over-processed the weld.", "focus": "welding"},
        {"n": 6, "title": "Probable root cause", "detail": "Excess weld dwell at high resin IV over-processed the loop weld, causing the knot-pull failure.", "focus": "welding", "culprit": True},
    ],
}

# L-26-0888 · HOLD · marginal barbing, early cutter wear (not yet failing)
OV_0888 = {
    "barbing": {"status": "watch", "value": "117.4", "flag": "watch", "evidence": [
        group("Machine", [item("Machine", "BARB-03"), item("Spindle", "4 of 6")]),
        group("Recipe", [item("Recipe", "SUT-PDO-2.0-v17"), item("Barb depth target", "117.4 µm", "watch", spec="108–116 µm")]),
        group("Sensors", [item("Barb depth", "117.4 µm", "watch", spec="108–116 µm"), item("Spindle-4 vibration", "2.5 mm/s", "watch", spec="≤ 2.4 mm/s")]),
        group("Maintenance", [item("Cutter installed", "12 days ago", spec="≤ 14 days")]),
    ]},
    "inspection": {"status": "watch", "value": "21.4", "flag": "watch", "evidence": [
        group("Machine", [item("Tester", "TENSILE-04"), item("Sample", "1 in 50")]),
        group("Sensors", [item("Knot-pull tensile", "21.4 N", "watch", spec="≥ 22 N")]),
        group("Quality", [item("Result", "HELD", "watch"), item("Failure rate", "6.1%", "watch")]),
    ]},
}
RCA_0888 = {
    "confidence": 0.74, "evidence_count": 9, "systems": 2,
    "recommended_action": "Schedule the Spindle 4 cutter inspection before the next lot; hold L-26-0888 for QA disposition.",
    "root_cause": "Early Spindle 4 cutter wear nudged barb depth just over spec; the tensile margin is thin but the lot has not failed.",
    "steps": [
        {"n": 1, "title": "Held above threshold", "detail": "Predicted failure 6.1%; knot-pull margin is only 0.9 N above the ≥ 22 N spec.", "focus": "inspection"},
        {"n": 2, "title": "Tracing upstream process history", "detail": "Walking the thread back: inspection → barbing.", "focus": "barbing", "trace": ["inspection", "barbing"]},
        {"n": 3, "title": "Comparing against passing lots", "detail": "Passing lots run barb depth inside 108–116 µm; this lot is at 117.4.", "focus": None},
        {"n": 4, "title": "Spec deviation isolated", "detail": "Barb depth actual 117.4 µm, just over the 116 µm ceiling; spindle-4 vibration 2.5 vs ≤ 2.4 mm/s.", "focus": "barbing"},
        {"n": 5, "title": "Looking for why the actual drifted", "detail": "Cutter is 12 days in service — early wear trend, not yet at the 14-day limit.", "focus": "barbing"},
        {"n": 6, "title": "Probable root cause", "detail": "Early Spindle 4 cutter wear pushed barb depth marginally out of spec; thin tensile margin, not yet failing.", "focus": "barbing", "culprit": True},
    ],
}


# ── Filler lots — seeded noise inside spec ──────────────────────────────────────
def filler_nodes(lot_id):
    barb = seeded(lot_id, "barb", 108, 116)
    vib = seeded(lot_id, "vib", 1.9, 2.3)
    tensile = seeded(lot_id, "tensile", 22.5, 25.5)
    iv = seeded(lot_id, "iv", 1.55, 1.66)
    speed = seeded(lot_id, "speed", 41.4, 42.8)
    dwell = seeded(lot_id, "dwell", 3.38, 3.52)
    seal = seeded(lot_id, "seal", 154.5, 157.5)
    op = str(int(seeded(lot_id, "op", 3000, 4999)))

    def n(stage, label, val, unit, ev):
        return {"stage": stage, "time": "—", "status": "ok",
                "headline": headline(label, val, unit, "ok", stage), "evidence": ev}

    return [
        n("material", "Resin IV", f"{iv:.2f}", "dL/g", [
            group("Material", [item("Resin lot", f"RES-{int(seeded(lot_id,'res',2300,2399))}"), item("Intrinsic viscosity", f"{iv:.2f} dL/g", spec="1.40–1.85 dL/g")]),
            group("Quality", [item("Disposition", "Accepted")]),
        ]),
        n("extrusion", "Line speed", f"{speed:.1f}", "m/min", [
            group("Machine", [item("Extruder", "EXT-02")]),
            group("Sensors", [item("Line speed", f"{speed:.1f} m/min", "ok", spec="40–44"), item("Diameter", "0.301 mm", spec="0.298–0.306")]),
        ]),
        n("barbing", "Barb depth", f"{barb:.1f}", "µm", [
            group("Machine", [item("Machine", "BARB-03"), item("Recipe", "SUT-PDO-2.0-v17")]),
            group("Sensors", [item("Barb depth", f"{barb:.1f} µm", "ok", spec="108–116 µm"), item("Spindle vibration", f"{vib:.1f} mm/s", "ok", spec=f"{VIB_SPEC} mm/s")]),
            group("Operator", [item("Operator", op)]),
        ]),
        n("welding", "Weld dwell", f"{dwell:.2f}", "min", [
            group("Machine", [item("Welder", "WLD-01")]),
            group("Sensors", [item("Dwell", f"{dwell:.2f} min", "ok", spec="3.2–3.6 min")]),
        ]),
        n("inspection", "Knot-pull tensile", f"{tensile:.1f}", "N", [
            group("Machine", [item("Tester", "TENSILE-04")]),
            group("Sensors", [item("Knot-pull tensile", f"{tensile:.1f} N", "ok", spec="≥ 22 N")]),
            group("Quality", [item("Result", "PASS")]),
        ]),
        n("packaging", "Seal temp", f"{seal:.1f}", "°C", [
            group("Machine", [item("Sealer", "SEAL-02")]),
            group("Sensors", [item("Seal temp", f"{seal:.1f} °C", "ok", spec="150–160 °C")]),
            group("Quality", [item("Held for QC", "released")]),
        ]),
    ]


# ── Lineage — materials, equipment (blast radius), and downstream per lot ───────
SUPPLIER = "Supplier A"

# Cross-lot links chosen to tell the blast-radius story: the RES-2318 resin fed
# 0891 + 0893; the BARB-03 spindle-4 cutter also ran 0888 (held); the WLD-01
# welder also ran 0887 (failed).
LINEAGE_CFG = {
    "L-26-0891": {
        "siblings": ["L-26-0893"],
        "equipment": [
            ("BARB-03 · Spindle 4", "barbing", [("L-26-0888", "hold")]),
            ("WLD-01", "loop welding", [("L-26-0887", "failed")]),
            ("EXT-02", "extrusion", [("L-26-0893", "in-process")]),
        ],
        "downstream": [("Sterilization batch", "STE-2209", "pending — lot on QA hold")],
    },
    "L-26-0887": {
        "siblings": [],
        "equipment": [
            ("WLD-01", "loop welding", [("L-26-0891", "at-risk")]),
            ("BARB-03", "barbing", [("L-26-0888", "hold")]),
        ],
        "downstream": [("Nonconformance", "NC-0341", "quarantined — CAPA opened")],
    },
    "L-26-0888": {
        "siblings": [],
        "equipment": [
            ("BARB-03 · Spindle 4", "barbing", [("L-26-0891", "at-risk")]),
            ("WLD-01", "loop welding", []),
        ],
        "downstream": [("Disposition", "—", "held — pending QA")],
    },
    "L-26-0890": {
        "siblings": ["L-26-0886"],
        "equipment": [
            ("BARB-03", "barbing", [("L-26-0891", "at-risk")]),
            ("WLD-01", "loop welding", []),
        ],
        "downstream": [("Sterilization batch", "STE-2207", "released"), ("Shipment", "SH-4468", "DC East")],
    },
}
DEFAULT_EQUIPMENT = [("BARB-03", "barbing", []), ("WLD-01", "loop welding", []), ("TENSILE-04", "vision & tensile", [])]


def default_downstream(outcome):
    if outcome == "passed":
        return [("Sterilization batch", "STE-2210", "released"), ("Shipment", "SH-4472", "DC East")]
    if outcome == "failed":
        return [("Nonconformance", "NC-0350", "quarantined — CAPA opened")]
    return [("Disposition", "—", "pending")]


def build_lineage(lid, resin, outcome):
    cfg = LINEAGE_CFG.get(lid, {})
    equip = cfg.get("equipment", DEFAULT_EQUIPMENT)
    down = cfg.get("downstream") or default_downstream(outcome)
    return {
        "material": {"resin_lot": resin, "supplier": SUPPLIER, "siblings": cfg.get("siblings", [])},
        "equipment": [
            {"id": e[0], "role": e[1], "also_ran": [{"lot": r[0], "status": r[1]} for r in e[2]]}
            for e in equip
        ],
        "downstream": [{"label": d[0], "id": d[1], "status": d[2]} for d in down],
    }


def build():
    thread = json.loads((MOCK / "digital_thread.json").read_text())
    threads = {}

    for lot in thread["lots"]:
        lid = lot["lot_id"]
        qc = lot["qc"]
        product = f'{lot["size_usp"]} · {lot["polymer"]}'

        if lid == "L-26-0891":
            nodes, rca, compare, resin = hero_nodes(True), HERO_RCA, HERO_COMPARE, "RES-2318"
            outcome, ref = "at-risk", "L-26-0890"
        elif lid == "L-26-0890":
            nodes, rca, compare, resin = hero_nodes(False), None, None, "RES-2317"
            outcome, ref = "passed", None
        elif lid == "L-26-0887":
            nodes = apply_overrides(filler_nodes(lid), OV_0887)
            rca, compare, resin = RCA_0887, None, "RES-2291"
            outcome, ref = "failed", None
        elif lid == "L-26-0888":
            nodes = apply_overrides(filler_nodes(lid), OV_0888)
            rca, compare, resin = RCA_0888, None, "RES-2360"
            outcome, ref = "hold", None
        else:
            nodes = filler_nodes(lid)
            rca, compare, ref = None, None, None
            resin = f"RES-{int(seeded(lid, 'res', 2300, 2399))}"
            outcome = {"failed": "failed", "hold": "hold", "released": "passed",
                       "at-risk": "in-process", "in-process": "in-process",
                       "awaiting-qc": "awaiting", "awaiting-line": "awaiting"}[qc]

        threads[lid] = {
            "lot_id": lid, "product": product, "resin_lot": resin,
            "outcome": outcome, "pfail": lot["pfail"], "reference_good_lot": ref,
            "nodes": nodes, "rca": rca, "compare": compare,
            "lineage": build_lineage(lid, resin, outcome),
        }

    out = {
        "tagline": "The twin shows the process · the thread tells the story · the agent explains why.",
        "spec_note": "Every stage carries the specification and the recorded actual. The deviation between them is the thread.",
        "stages": STAGES,
        "threads": threads,
    }
    (MOCK / "lot_threads.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")

    hero = threads["L-26-0891"]
    print(f"✓ wrote mock/lot_threads.json — {len(threads)} threads, {len(STAGES)} stages")
    print(f"  hero L-26-0891: barbing spec {SPEC['barbing']} µm vs actual "
          f"{[n for n in hero['nodes'] if n['stage']=='barbing'][0]['headline']['value']} µm; "
          f"RCA {hero['rca']['confidence']:.0%}, {sum(r['delta'] for r in hero['compare']['rows'])} deltas")


if __name__ == "__main__":
    build()
