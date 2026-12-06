"""check_weather — MOCK. Hard-coded so the demo replays the same story every time.

Production would call a weather API (e.g. Open-Meteo). Here, Plant 03's town (San Lorenzo, PR)
always shows the tropical storm that passed 2 days ago; any other city gets calm weather.
Days are relative to today, so the answer never goes stale.
"""
import json

from langchain_core.tools import tool

_STORM = {
    "city": "San Lorenzo, Puerto Rico",
    "alert": "Tropical storm passed 2 days ago · outdoor humidity above 90% for ~20 hours",
    "days": [
        {"day": "3 days ago", "high_f": 86, "low_f": 77, "humidity_pct": 74, "conditions": "Partly cloudy"},
        {"day": "2 days ago", "high_f": 81, "low_f": 76, "humidity_pct": 96, "conditions": "Tropical storm"},
        {"day": "Yesterday", "high_f": 83, "low_f": 76, "humidity_pct": 91, "conditions": "Heavy rain"},
        {"day": "Today", "high_f": 85, "low_f": 76, "humidity_pct": 78, "conditions": "Scattered showers"},
        {"day": "Tomorrow", "high_f": 86, "low_f": 77, "humidity_pct": 72, "conditions": "Partly cloudy"},
    ],
    "source": "mock weather feed (demo)",
}


def _calm(city: str) -> dict:
    return {
        "city": city,
        "alert": None,
        "days": [{"day": d, "high_f": 72, "low_f": 58, "humidity_pct": 55, "conditions": "Clear"}
                 for d in ("2 days ago", "Yesterday", "Today", "Tomorrow")],
        "source": "mock weather feed (demo)",
    }


@tool("check_weather")
def check_weather(city: str) -> str:
    """Weather for a city: the last 3 days, today and tomorrow (high/low °F, humidity, conditions),
    plus any active weather alert. Use it to check whether weather could explain a plant or shipping problem.
    Args:
      city: City name, e.g. "San Lorenzo, Puerto Rico" (Plant 03) or "Chicago".
    """
    c = (city or "").lower()
    data = _STORM if ("san lorenzo" in c or "puerto rico" in c or c.endswith(", pr") or "plant 03" in c) else _calm(city)
    return json.dumps(data)
