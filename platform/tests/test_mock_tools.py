"""Offline: the hard-coded weather, news and options tools are deterministic and on-story."""
import json

from custom_tools.check_weather import check_weather
from custom_tools.search_news import search_news
from custom_tools.simulate_options import simulate_options


def test_weather_plant_03_shows_the_storm_2_days_ago():
    w = json.loads(check_weather.invoke({"city": "San Lorenzo, Puerto Rico"}))
    storm = next(d for d in w["days"] if d["conditions"] == "Tropical storm")
    assert storm["day"] == "2 days ago" and storm["humidity_pct"] > 90 and w["alert"]


def test_weather_elsewhere_is_calm_and_relative():
    w = json.loads(check_weather.invoke({"city": "Chicago"}))
    assert w["alert"] is None and all("20" not in d["day"] for d in w["days"])  # no calendar years


def test_weather_is_repeatable():
    assert check_weather.invoke({"city": "San Lorenzo, PR"}) == check_weather.invoke({"city": "San Lorenzo, PR"})


def test_news_freight_query_finds_the_cape_reroute():
    a = json.loads(search_news.invoke({"query": "ocean freight Asia US delays"}))["articles"]
    assert "Cape of Good Hope" in a[0]["headline"] and "36 days" in a[0]["snippet"]


def test_news_recall_query_finds_the_voltaro_notice():
    a = json.loads(search_news.invoke({"query": "Voltaro VX-40 recall"}))["articles"]
    assert "Lot-552" in a[0]["headline"]


def test_news_unrelated_query_returns_nothing():
    assert json.loads(search_news.invoke({"query": "quarterly earnings"}))["articles"] == []


def test_options_recommend_air_from_brazil():
    o = json.loads(simulate_options.invoke({"scenario": "robot_recall"}))
    rec = next(x for x in o["options"] if x["id"] == o["recommended"])
    assert "Brazil" in rec["name"] and rec["cost_usd"] == 9000 and rec["surgeries_delayed"] == 0


def test_options_recommend_pausing_line_3():
    o = json.loads(simulate_options.invoke({"scenario": "weak_sutures"}))
    rec = next(x for x in o["options"] if x["id"] == o["recommended"])
    assert rec["name"] == "Pause Line 3 and fix the cause" and rec["cost_usd"] == 31000 and rec["weak_sutures_shipped"] == 0


def test_options_tolerates_missing_or_fuzzy_scenario():
    assert json.loads(simulate_options.invoke({}))["scenario"] == "robot_recall"
    assert json.loads(simulate_options.invoke({"scenario": "humid resin"}))["scenario"] == "weak_sutures"
