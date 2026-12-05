"""
Generate the small, deterministic sample data for the Medtech Digital Thread demo.

    python platform/src/data/generate_data.py

Writes one CSV per source system into platform/src/data/raw/<domain>/. The CSVs are
committed so the setup job is repeatable; re-running this script yields the same files.

Time is relative: every date column is a `*_day_offset` (days from "today", negative =
past) or `hours_ago`, so the story reads the same whenever the demo runs. Silver turns
offsets into real dates against current_date().

The story the data tells (matches the app):
  Bottava Robot  — supplier Voltaro recalls VX-40 motor Lot-552. The thread matches it to
                   arm 3 of Robot 17 (Lakeshore Medical Center, Chicago), which has 38
                   surgeries booked over the next 14 days, the first in 3 days. New motors
                   are in Penang (ocean, ~36 days around Africa); Campinas, Brazil has 6
                   certified spares (air, 2 days).
  Threadafix     — a tropical storm tripped the resin-storage dehumidifier at Plant 03
                   (San Lorenzo, PR) 2 days ago. Storage humidity hit 64% for 9 hours,
                   resin Lot-318 viscosity dropped 1.61 → 1.38 dL/g, and Line 3 is making
                   weak sutures (Lot-891, 2,400 units, tensile 19.0 N vs ≥ 22 N) that are
                   due to ship to Memphis DC tomorrow.
"""
from __future__ import annotations

import csv
import random
from pathlib import Path

OUT = Path(__file__).parent / "raw"
rng = random.Random(17)


def write(domain: str, name: str, rows: list[dict]) -> None:
    path = OUT / domain / f"{name}.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)
    print(f"{path.relative_to(OUT.parent)}  {len(rows)} rows")


# ── Hospitals (39) — Lakeshore hosts Robot 17 ─────────────────────────────────────────
HOSPITALS = [
    ("H-01", "Lakeshore Medical Center", "Chicago", "IL", 41.8955, -87.6188),
    ("H-02", "Northshore University Hospital", "Evanston", "IL", 42.0640, -87.6830),
    ("H-03", "Rush Valley Hospital", "Chicago", "IL", 41.8743, -87.6690),
    ("H-04", "Mercy Gateway Hospital", "St. Louis", "MO", 38.6270, -90.1994),
    ("H-05", "Baptist Riverside", "Memphis", "TN", 35.1495, -90.0490),
    ("H-06", "Methodist Heart Institute", "Houston", "TX", 29.7100, -95.3990),
    ("H-07", "Bayside General", "Tampa", "FL", 27.9506, -82.4572),
    ("H-08", "Peachtree Regional", "Atlanta", "GA", 33.7490, -84.3880),
    ("H-09", "Harbor View Medical", "Seattle", "WA", 47.6062, -122.3321),
    ("H-10", "Golden Gate Surgical", "San Francisco", "CA", 37.7749, -122.4194),
    ("H-11", "Desert Sun Medical", "Phoenix", "AZ", 33.4484, -112.0740),
    ("H-12", "Front Range Hospital", "Denver", "CO", 39.7392, -104.9903),
    ("H-13", "Twin Lakes Medical", "Minneapolis", "MN", 44.9778, -93.2650),
    ("H-14", "Great Lakes Surgical", "Detroit", "MI", 42.3314, -83.0458),
    ("H-15", "Buckeye Health", "Columbus", "OH", 39.9612, -82.9988),
    ("H-16", "Liberty Bell Hospital", "Philadelphia", "PA", 39.9526, -75.1652),
    ("H-17", "Hudson Valley Medical", "New York", "NY", 40.7128, -74.0060),
    ("H-18", "Charles River Hospital", "Boston", "MA", 42.3601, -71.0589),
    ("H-19", "Capitol Surgical", "Washington", "DC", 38.9072, -77.0369),
    ("H-20", "Music City Medical", "Nashville", "TN", 36.1627, -86.7816),
]
for i in range(21, 40):  # smaller community hospitals: suture customers, no robot
    city, st, lat, lon = rng.choice([("Memphis", "TN", 35.15, -90.05), ("Jackson", "MS", 32.30, -90.18),
                                     ("Little Rock", "AR", 34.75, -92.29), ("Birmingham", "AL", 33.52, -86.80),
                                     ("Louisville", "KY", 38.25, -85.76), ("Dallas", "TX", 32.78, -96.80)])
    HOSPITALS.append((f"H-{i:02d}", f"{city} Community Hospital {i}", city, st, lat, lon))

# ══ SUPPLY CHAIN ══════════════════════════════════════════════════════════════════════
component_lots = [
    # lot_id, part_number, part_name, product, supplier, supplier_site, received_day_offset, qty, viscosity_dl_g, supplier_status
    ("Lot-548", "VX-40", "VX-40 servo motor", "Bottava Robot", "Voltaro Motion", "Penang, Malaysia", -420, 120, None, "Released"),
    ("Lot-552", "VX-40", "VX-40 servo motor", "Bottava Robot", "Voltaro Motion", "Penang, Malaysia", -390, 40, None, "Recalled"),
    ("Lot-561", "VX-40", "VX-40 servo motor", "Bottava Robot", "Voltaro Motion", "Penang, Malaysia", -300, 60, None, "Released"),
    ("Lot-570", "VX-40", "VX-40 servo motor", "Bottava Robot", "Voltaro Motion", "Penang, Malaysia", 36, 40, None, "In transit"),
    ("Lot-C12", "CAM-4K", "4K stereo camera", "Bottava Robot", "Lumen Optics", "Rochester, NY", -410, 40, None, "Released"),
    ("Lot-D07", "DRV-2", "Arm drive controller", "Bottava Robot", "Kinetiq Controls", "Austin, TX", -405, 40, None, "Released"),
    ("Lot-E03", "ENG-1", "Energy module", "Bottava Robot", "Arcwell Medical", "Galway, Ireland", -400, 40, None, "Released"),
    ("Lot-309", "PDO-R", "Absorbable PDO resin", "Threadafix Sutures", "Kestrel Polymers", "Wilmington, DE", -12, 800, 1.60, "Released"),
    ("Lot-318", "PDO-R", "Absorbable PDO resin", "Threadafix Sutures", "Kestrel Polymers", "Wilmington, DE", -5, 800, 1.61, "Released"),
    ("Lot-322", "PDO-R", "Absorbable PDO resin", "Threadafix Sutures", "Kestrel Polymers", "Wilmington, DE", 4, 800, 1.59, "Ordered"),
    ("Lot-N41", "NDL-26", "Swaged needle 26 mm", "Threadafix Sutures", "Sharpline Steel", "Juncos, PR", -20, 20000, None, "Released"),
]
write("supply_chain", "sc_component_lots", [
    dict(lot_id=a, part_number=b, part_name=c, product=d, supplier=e, supplier_site=f,
         received_day_offset=g, quantity=h, receipt_viscosity_dl_g="" if i is None else i, supplier_status=j)
    for a, b, c, d, e, f, g, h, i, j in component_lots
])

write("supply_chain", "sc_spare_inventory", [
    dict(site_id=a, site_name=b, city=c, country=d, latitude=e, longitude=f, part_number=g, qty_on_hand=h,
         condition=i, ship_mode=j, route=k, transit_days=l, freight_cost_usd=m)
    for a, b, c, d, e, f, g, h, i, j, k, l, m in [
        ("S-PEN", "Voltaro plant", "Penang", "Malaysia", 5.4141, 100.3288, "VX-40", 40, "New", "Ocean", "Penang → Cape of Good Hope → Chicago", 36, 1800),
        ("S-CAM", "Bottava service center", "Campinas", "Brazil", -22.9099, -47.0626, "VX-40", 6, "Certified spare", "Air", "Campinas → Chicago (air)", 2, 9000),
        ("S-CHI", "Chicago field depot", "Chicago", "USA", 41.8781, -87.6298, "VX-40", 0, "Certified spare", "Ground", "Local", 0, 0),
        ("S-MEM", "Memphis DC", "Memphis", "USA", 35.1495, -90.0490, "VX-40", 0, "Certified spare", "Ground", "Memphis → Chicago (truck)", 1, 600),
        ("S-COR", "Plant 07", "Cork", "Ireland", 51.8985, -8.4756, "VX-40", 0, "New", "Air", "Cork → Chicago (air)", 3, 7000),
        ("S-CAM", "Bottava service center", "Campinas", "Brazil", -22.9099, -47.0626, "CAM-4K", 2, "Certified spare", "Air", "Campinas → Chicago (air)", 2, 9000),
        ("S-P03", "Plant 03 resin storage", "San Lorenzo", "Puerto Rico", 18.1897, -65.9610, "PDO-R", 300, "Quarantined", "Ground", "On site", 0, 0),
        ("S-KES", "Kestrel Polymers", "Wilmington", "USA", 39.7391, -75.5398, "PDO-R", 1600, "New", "Air", "Wilmington → San Juan (air)", 2, 4000),
    ]
])

# ══ MANUFACTURING ═════════════════════════════════════════════════════════════════════
# 31 Bottava robots in service. Each: arms 1–3 (VX-40 motors), camera, drive, energy module.
# Only Robot 17's arm 3 carries a motor from recalled Lot-552.
robot_sites = {17: "H-01"}
others = [h[0] for h in HOSPITALS[1:20]]
for r in range(1, 32):
    if r != 17:
        robot_sites[r] = others[(r * 7) % len(others)]
builds = []
for r in range(1, 32):
    rid = f"R-{r:02d}"
    built = -500 + r * 8
    for arm in (1, 2, 3):
        lot = "Lot-552" if (r == 17 and arm == 3) else ("Lot-548" if r <= 20 else "Lot-561")
        builds.append((rid, f"BTV-{r:04d}", f"Arm {arm}", "VX-40", lot))
    builds += [(rid, f"BTV-{r:04d}", "Camera", "CAM-4K", "Lot-C12"),
               (rid, f"BTV-{r:04d}", "Drive", "DRV-2", "Lot-D07"),
               (rid, f"BTV-{r:04d}", "Energy", "ENG-1", "Lot-E03")]
write("manufacturing", "mf_robot_builds", [
    dict(robot_id=a, serial_number=b, position=c, part_number=d, lot_id=e, build_plant="Plant 07 · Cork",
         built_day_offset=-500 + int(a[2:]) * 8, installed_hospital_id=robot_sites[int(a[2:])], robot_status="In service")
    for a, b, c, d, e in builds
])

# Suture lots on Plant 03 Lines 1–3. Lot-891 (Line 3, resin Lot-318) is weak.
suture_lots = []
lot_no = 873
for day in range(-6, 1):
    for line in (1, 2, 3):
        if day == 0 and line != 3:
            continue  # today only Line 3 has finished a lot
        weak = day == 0 and line == 3
        suture_lots.append(dict(
            lot_id="Lot-891" if weak else f"Lot-{lot_no}", line_id=f"Line {line}", plant="Plant 03 · San Lorenzo, PR",
            resin_lot_id="Lot-318" if weak else "Lot-309", units=2400, made_day_offset=day,
            resin_viscosity_dl_g=1.38 if weak else round(rng.uniform(1.55, 1.63), 2),
            barb_depth_mm=0.24 if weak else round(rng.uniform(0.17, 0.19), 2),
            tensile_strength_n=19.0 if weak else round(rng.uniform(23.2, 25.4), 1),
            status="Weak sutures" if weak else ("Shipped" if day <= -2 else "Released"),
        ))
        lot_no += 0 if weak else 1
write("manufacturing", "mf_suture_lots", suture_lots)

# Plant 03 sensors, hourly for 72 hours. The storm hit ~48h ago; the dehumidifier tripped
# and resin-storage humidity sat at 64% for 9 hours.
sensors = []
for h in range(72, -1, -1):
    storm = 40 <= h <= 48
    sensors.append(dict(sensor_id="P03-RS-HUM", area="Resin storage", metric="Relative humidity", unit="%",
                        hours_ago=h, value=64 if storm else round(rng.uniform(34, 38), 1), spec_max=40))
    sensors.append(dict(sensor_id="P03-EX-HUM", area="Extrusion room", metric="Relative humidity", unit="%",
                        hours_ago=h, value=round(rng.uniform(36, 39), 1), spec_max=40))
    sensors.append(dict(sensor_id="P03-RS-DHU", area="Resin storage", metric="Dehumidifier running", unit="flag",
                        hours_ago=h, value=0 if storm else 1, spec_max=""))
    sensors.append(dict(sensor_id="P03-OUT-HUM", area="Outdoor", metric="Relative humidity", unit="%",
                        hours_ago=h, value=round(rng.uniform(91, 97), 1) if 36 <= h <= 56 else round(rng.uniform(70, 80), 1), spec_max=""))
write("manufacturing", "mf_plant_sensors", sensors)

# ══ DISTRIBUTION ══════════════════════════════════════════════════════════════════════
ships = [
    ("SH-9001", "Lot-891", "Threadafix Sutures", "Truck", "Plant 03 · San Lorenzo, PR", "Memphis DC", 1, 3, "Scheduled", "Fills 3 hospitals"),
    ("SH-9002", "Lot-570", "Bottava Robot", "Ocean", "Penang, Malaysia", "Chicago field depot", -1, 36, "In transit", "Rerouted around the Cape of Good Hope"),
]
sid = 9003
for row in suture_lots:
    if row["status"] == "Shipped":
        dest = rng.choice([h for h in HOSPITALS if h[0] > "H-20"])
        ships.append((f"SH-{sid}", row["lot_id"], "Threadafix Sutures", "Truck", "Memphis DC", dest[1],
                      row["made_day_offset"] + 1, 2, "Delivered" if row["made_day_offset"] <= -4 else "In transit", ""))
        sid += 1
for r in (3, 9, 22):
    ships.append((f"SH-{sid}", "Lot-C12", "Bottava Robot", "Air", "Campinas, Brazil", "Chicago field depot", -30 - r, 2, "Delivered", "Camera spare"))
    sid += 1
write("distribution", "ds_shipments", [
    dict(shipment_id=a, lot_id=b, product=c, mode=d, origin=e, destination=f, ship_day_offset=g,
         transit_days=h, status=i, note=j)
    for a, b, c, d, e, f, g, h, i, j in ships
])

# ══ CLINICAL ══════════════════════════════════════════════════════════════════════════
PROCS = ["Prostatectomy", "Hysterectomy", "Hernia repair", "Colectomy", "Nephrectomy", "Cholecystectomy"]
hosp = {h[0]: h for h in HOSPITALS}
procedures = []
pid = 1
# Robot 17: 38 surgeries in the next 14 days; first in 3 days
r17 = {3: 5, 4: 4, 5: 6, 6: 4, 7: 5, 10: 4, 11: 3, 12: 4, 13: 3}
assert sum(r17.values()) == 38
for day, n in r17.items():
    for _ in range(n):
        procedures.append(("R-17", "H-01", day))
for r in range(1, 32):
    if r == 17:
        continue
    for _ in range(rng.randint(3, 7)):
        procedures.append((f"R-{r:02d}", robot_sites[r], rng.randint(0, 13)))
procedures.sort(key=lambda p: (p[2], p[0]))
rows = []
for rid, hid, day in procedures:
    h = hosp[hid]
    rows.append(dict(procedure_id=f"PR-{pid:04d}", robot_id=rid, hospital_id=hid, hospital_name=h[1], city=h[2], state=h[3],
                     latitude=h[4], longitude=h[5], procedure_type=rng.choice(PROCS), scheduled_day_offset=day,
                     status="Scheduled"))
    pid += 1
write("clinical", "cl_procedures", rows)

# ══ QUALITY ═══════════════════════════════════════════════════════════════════════════
write("quality", "qa_quality_events", [
    dict(event_id=a, product=b, event_type=c, severity=d, lot_id=e, part_number=f, title=g, detail=h,
         opened_day_offset=i, status=j, source_system=k)
    for a, b, c, d, e, f, g, h, i, j, k in [
        ("QE-2041", "Bottava Robot", "Supplier recall", "Critical", "Lot-552", "VX-40",
         "Voltaro recalls VX-40 motor Lot-552", "Winding insulation defect can stall the motor under load. Replace before next use.",
         0, "Open", "Supplier portal"),
        ("QE-2042", "Threadafix Sutures", "Inspection failure", "Critical", "Lot-891", "PDO-R",
         "Lot-891 fails tensile check on Line 3", "Tensile 19.0 N vs ≥ 22 N; barb depth 0.24 mm vs ≤ 0.20 mm; resin viscosity 1.38 dL/g.",
         0, "Open", "Line 3 vision & tensile"),
        ("QE-2043", "Threadafix Sutures", "Equipment fault", "Major", "Lot-318", "PDO-R",
         "Resin storage dehumidifier tripped", "Tripped during the tropical storm; storage humidity 64% for 9 hours.",
         -2, "Open", "Plant 03 sensors"),
        ("QE-2031", "Bottava Robot", "Complaint", "Minor", "Lot-C12", "CAM-4K",
         "Camera image flicker reported", "Intermittent flicker on boot; cleared by restart.", -21, "Closed", "Complaint handling"),
        ("QE-2027", "Bottava Robot", "Complaint", "Minor", "Lot-D07", "DRV-2",
         "Arm 2 slow homing", "Homing took 40 s; firmware 3.2 fixed it.", -35, "Closed", "Complaint handling"),
        ("QE-2019", "Threadafix Sutures", "Complaint", "Minor", "Lot-874", "NDL-26",
         "Needle detached during closure", "Single unit; within expected rate.", -48, "Closed", "Complaint handling"),
        ("QE-2012", "Threadafix Sutures", "Inspection failure", "Minor", "Lot-866", "PDO-R",
         "Packaging seal width low", "Re-sealed and released.", -60, "Closed", "Packaging line"),
        ("QE-2008", "Bottava Robot", "Field action", "Major", "Lot-E03", "ENG-1",
         "Energy module firmware update", "Field update to all robots; complete.", -80, "Closed", "Field service"),
    ]
])
