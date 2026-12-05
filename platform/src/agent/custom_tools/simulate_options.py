"""simulate_options — MOCK scenario model. Deterministic options with cost and impact for the two
demo scenarios, so the agent always proposes the same, explainable plan.
"""
import json

from langchain_core.tools import tool

_SCENARIOS = {
    "robot_recall": {
        "situation": "Robot 17 (Lakeshore Medical Center, Chicago) has a recalled VX-40 motor in arm 3 and 38 surgeries booked in the next 14 days; the first is in 3 days.",
        "options": [
            {"id": "A", "name": "Wait for a new motor by ship", "cost_usd": 1800, "surgeries_delayed": 38,
             "days_to_fix": 36, "risk": "Robot out of service ~5 weeks; every booked surgery moves."},
            {"id": "B", "name": "Move the surgeries to other robots", "cost_usd": 210000, "surgeries_delayed": 22,
             "days_to_fix": 36, "risk": "Other hospitals' robots are mostly booked; patients travel."},
            {"id": "C", "name": "Fly a certified motor from Campinas, Brazil", "cost_usd": 9000, "surgeries_delayed": 0,
             "days_to_fix": 2, "risk": "Swap overnight in 2 days, before the first surgery. Value protected ≈ $950K."},
        ],
        "recommended": "C",
    },
    "weak_sutures": {
        "situation": "Line 3 at Plant 03 is making weak sutures (Lot-891, 2,400 units, tensile 19.0 N vs ≥ 22 N) from humid resin Lot-318; Lot-891 ships to Memphis DC tomorrow.",
        "options": [
            {"id": "A", "name": "Keep running and ship", "cost_usd": 0, "weak_sutures_shipped": 2400,
             "scrap_usd_next_3_lots": 0, "risk": "Weak sutures reach 3 hospitals; recall exposure ≈ $3.1M."},
            {"id": "B", "name": "Scrap Lot-891, keep running", "cost_usd": 24000, "weak_sutures_shipped": 0,
             "scrap_usd_next_3_lots": 72000, "risk": "The humid resin keeps making weak lots: more scrap every hour."},
            {"id": "C", "name": "Pause Line 3 and fix the cause", "cost_usd": 31000, "weak_sutures_shipped": 0,
             "scrap_usd_next_3_lots": 0, "risk": "Hold Lot-891, quarantine resin Lot-318, repair the dehumidifier, restart this afternoon."},
        ],
        "recommended": "C",
    },
}


@tool("simulate_options")
def simulate_options(scenario: str = "") -> str:
    """Compares the response options for a finding, with cost, impact and risk, and marks the recommended one.
    A person must approve the chosen option before anything is done.
    Args:
      scenario: "robot_recall" (recalled motor in a robot with booked surgeries) or
                "weak_sutures" (a line making out-of-spec sutures).
    """
    key = (scenario or "").lower()
    if key not in _SCENARIOS:
        key = "weak_sutures" if any(w in key for w in ("suture", "line", "resin", "humid")) else "robot_recall"
    return json.dumps({"scenario": key, **_SCENARIOS[key], "note": "mock scenario model (demo)"})
