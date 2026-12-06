"""Workspace: the agent's Unity Catalog function tools return the story."""
from conftest import FQ


def test_open_events_start_with_the_two_criticals(query):
    rows = query(f"SELECT event_id, severity FROM {FQ}.get_open_quality_events()")
    assert {r[0] for r in rows[:2]} == {"QE-2041", "QE-2042"} and all(r[1] == "Critical" for r in rows[:2])


def test_trace_lineage_recalled_motor_walks_the_whole_thread(query):
    rows = query(f"SELECT stage, node, detail FROM {FQ}.trace_lineage('Lot-552')")
    stages = [r[0] for r in rows]
    assert stages == ["Supply", "Make", "Clinical", "Quality"]
    assert rows[1][1] == "R-17 · Arm 3"
    assert "38 surgeries" in rows[2][2] and "first in 3 days" in rows[2][2]


def test_trace_lineage_weak_lot_reaches_back_to_resin_and_forward_to_shipment(query):
    rows = query(f"SELECT stage, node FROM {FQ}.trace_lineage('Lot-891')")
    assert ["Supply", "Lot-318"] in rows and ["Distribution", "SH-9001"] in rows
    assert {"QE-2042", "QE-2043"} <= {r[1] for r in rows if r[0] == "Quality"}


def test_get_surgeries_r17_totals_38(query):
    rows = query(f"SELECT days_from_today, surgeries FROM {FQ}.get_surgeries('R-17')")
    assert sum(int(r[1]) for r in rows) == 38 and rows[0][0] == "3"


def test_spare_inventory_lists_brazil_first(query):
    first = query(f"SELECT city, qty_on_hand, ship_mode, transit_days FROM {FQ}.get_spare_inventory('VX-40')")[0]
    assert first == ["Campinas", "6", "Air", "2"]


def test_check_line_spec_lot_891_fails_all_three(query):
    rows = query(f"SELECT check_name, in_spec FROM {FQ}.check_line_spec('Lot-891')")
    assert len(rows) == 3 and all(r[1] == "false" for r in rows)


def test_check_line_spec_good_lot_passes(query):
    rows = query(f"SELECT in_spec FROM {FQ}.check_line_spec('Lot-890')")
    assert rows and all(r[0] == "true" for r in rows)


def test_plant_sensors_show_9_hours_of_humid_storage(query):
    rows = {r[0]: r for r in query(f"SELECT sensor_id, max_value, hours_out_of_spec FROM {FQ}.plant_sensors(72)")}
    assert rows["P03-RS-HUM"][1:] == ["64.0", "9"] and rows["P03-EX-HUM"][2] == "0"
