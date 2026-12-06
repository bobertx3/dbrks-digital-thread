"""Offline: the committed sample data is deterministic and small, and carries the story."""
import csv
import filecmp
import shutil
import subprocess
import sys
from pathlib import Path

RAW = Path(__file__).resolve().parents[1] / "src" / "data" / "raw"


def rows(domain, entity):
    with (RAW / domain / f"{entity}.csv").open() as f:
        return list(csv.DictReader(f))


def test_generator_is_deterministic(tmp_path):
    src = Path(__file__).resolve().parents[1] / "src" / "data"
    shutil.copy(src / "generate_data.py", tmp_path / "generate_data.py")
    subprocess.run([sys.executable, str(tmp_path / "generate_data.py")], check=True, capture_output=True)
    for f in RAW.rglob("*.csv"):
        assert filecmp.cmp(f, tmp_path / "raw" / f.relative_to(RAW), shallow=False), f"{f.name} differs on regenerate"


def test_data_stays_small():
    total = sum(len(rows(f.parent.name, f.stem)) for f in RAW.rglob("*.csv"))
    assert total < 1000, total


def test_no_calendar_dates_in_sources():
    for f in RAW.rglob("*.csv"):
        header = f.read_text().splitlines()[0]
        assert "date" not in header.lower(), f"{f.name} has a date column; use *_day_offset"


def test_robot_17_has_38_surgeries_first_in_3_days():
    r17 = [int(r["scheduled_day_offset"]) for r in rows("clinical", "cl_procedures") if r["robot_id"] == "R-17"]
    assert len(r17) == 38 and min(r17) == 3 and max(r17) <= 13


def test_only_arm_3_of_robot_17_has_recalled_lot():
    hits = [(r["robot_id"], r["position"]) for r in rows("manufacturing", "mf_robot_builds") if r["lot_id"] == "Lot-552"]
    assert hits == [("R-17", "Arm 3")]


def test_lot_891_is_the_only_weak_lot():
    weak = [r["lot_id"] for r in rows("manufacturing", "mf_suture_lots") if float(r["tensile_strength_n"]) < 22]
    assert weak == ["Lot-891"]
