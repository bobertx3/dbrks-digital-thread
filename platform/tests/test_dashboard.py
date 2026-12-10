"""The AI/BI dashboard: the definition is well formed offline, and the deployed copy matches, is published,
and every dataset query returns rows that tell the story."""
import json
import os
import re
from pathlib import Path

import pytest

from conftest import CATALOG, SCHEMA

LOCAL = json.loads((Path(__file__).resolve().parents[1] / "src/dashboards/medtech_digital_thread.lvdash.json").read_text())
DASHBOARD_ID = os.environ.get("DASHBOARD_ID", "01f1f0b84ae91381b3554b362e357320")
WIDGET_VERSIONS = {"counter": 2, "table": 2, "bar": 3, "line": 3}


def widgets():
    return [w["widget"] for page in LOCAL["pages"] for w in page["layout"]]


def test_one_page_per_product():
    assert [p["displayName"] for p in LOCAL["pages"]] == ["Bottava Robot", "Threadafix Sutures"]


def test_every_widget_binds_to_its_dataset_fields():
    names = {d["name"] for d in LOCAL["datasets"]}
    for w in widgets():
        for q in w.get("queries", []):
            assert q["query"]["datasetName"] in names, w["name"]
            fields = {f["name"] for f in q["query"]["fields"]}
            enc = w["spec"]["encodings"]
            refs = [c["fieldName"] for c in enc.get("columns", [])]
            refs += [enc[k]["fieldName"] for k in ("x", "y", "color", "value") if k in enc]
            assert set(refs) <= fields, (w["name"], set(refs) - fields)


def test_widget_spec_versions():
    for w in widgets():
        if "spec" in w:
            assert w["spec"]["version"] == WIDGET_VERSIONS[w["spec"]["widgetType"]], w["name"]


def test_queries_use_bare_table_names():
    for d in LOCAL["datasets"]:
        assert f"{CATALOG}." not in "".join(d["queryLines"]), d["name"]


@pytest.mark.parametrize("page", [p["name"] for p in LOCAL["pages"]])
def test_layout_has_no_overlaps_and_fits_12_columns(page):
    cells = set()
    for item in next(p for p in LOCAL["pages"] if p["name"] == page)["layout"]:
        p = item["position"]
        assert p["x"] + p["width"] <= 12, item["widget"]["name"]
        for x in range(p["x"], p["x"] + p["width"]):
            for y in range(p["y"], p["y"] + p["height"]):
                assert (x, y) not in cells, f"overlap at {(x, y)}: {item['widget']['name']}"
                cells.add((x, y))


@pytest.fixture(scope="module")
def deployed(ws):
    return ws.api_client.do("GET", f"/api/2.0/lakeview/dashboards/{DASHBOARD_ID}")


def test_deployed_matches_repo_and_targets_the_schema(deployed):
    s = json.loads(deployed["serialized_dashboard"])
    assert [d["queryLines"] for d in s["datasets"]] == [d["queryLines"] for d in LOCAL["datasets"]]
    assert {(d.get("catalog"), d.get("schema")) for d in s["datasets"]} == {(CATALOG, SCHEMA)}


def test_dashboard_is_published(ws):
    assert ws.api_client.do("GET", f"/api/2.0/lakeview/dashboards/{DASHBOARD_ID}/published")["display_name"]


def _sql(d):
    q = "".join(d["queryLines"])
    return re.sub(r"\b(FROM|JOIN)\s+([a-z_]+)\b", lambda m: f"{m.group(1)} {CATALOG}.{SCHEMA}.{m.group(2)}", q)


@pytest.mark.parametrize("ds", LOCAL["datasets"], ids=[d["name"] for d in LOCAL["datasets"]])
def test_dataset_query_returns_rows(ds, query):
    assert query(_sql(ds)), f"{ds['name']} returned no rows"


def test_kpi_counters_tell_the_story(query):
    kpi = next(d for d in LOCAL["datasets"] if d["name"] == "kpis")
    row = query(_sql(kpi))[0]
    # surgeries, first in days, robots, fleet, weak sutures, criticals, open events (Bottava, Threadafix), humidity hours
    assert row == ["38", "3", "1", "31", "2400", "2", "1", "2", "9"]


def test_surgery_chart_shows_38_on_robot_17(query):
    ds = next(d for d in LOCAL["datasets"] if d["name"] == "surgeries")
    rows = query(_sql(ds))
    assert sum(int(r[2]) for r in rows if r[1].startswith("Robot 17")) == 38
