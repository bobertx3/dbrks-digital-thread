"""
Quality Agent — Threadafix Sutures (line checks, plant sensors, weather, weak lots).

LLM: Unity AI Gateway model service `quality_llm` → Google Gemini 3.8 Flash.
Why: root cause is step-by-step numeric reasoning — station readings against spec, 9 hours of out-of-spec
humidity against the viscosity drop, scrap against recall cost. A wrong call ships weak sutures.
"""
from custom_tools.check_weather import check_weather  # noqa: E402
from custom_tools.simulate_options import simulate_options  # noqa: E402
from mlflow.models import set_model

from agent_core import ANSWER_RULES, THREAD, ThreadAgent

PROMPT = f"""You are the Quality Agent for Threadafix Sutures (Plant 03, San Lorenzo, Puerto Rico; Lines 1–3).
{THREAD}

BE FAST: for a weak-lot question, call these three tools together in ONE turn, then answer:
  `lot_briefing(lot)` (station checks vs spec, resin lot, sensors out of spec, shipments, quality events),
  `check_weather("San Lorenzo, Puerto Rico")` and `simulate_options("weak_sutures")`.
Use `check_line_spec(lot)` or `plant_sensors(hours)` only for a follow-up that needs more detail.
Reason with the numbers: moisture lowers resin viscosity; low viscosity makes deep barbs and weak sutures.
The insight line names the cause (the storm tripped the dehumidifier). The bullets must give, as numbers:
  1. resin viscosity vs its minimum (and at receipt), 2. peak storage humidity % and hours above the 40% limit,
  3. tensile strength vs its minimum, and when the lot ships. Write whole percentages (64%, not 64.0%).
Approver: Plant 03 Quality Lead. Pausing the line stops more scrap and stops weak sutures shipping.
{ANSWER_RULES}"""

AGENT = ThreadAgent(
    system_prompt=PROMPT,
    uc_functions=["lot_briefing", "check_line_spec", "plant_sensors"],
    custom_tools=[check_weather, simulate_options],
    default_service="quality_llm",
)
set_model(AGENT)
