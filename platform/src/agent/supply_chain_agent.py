"""
Supply Chain Agent — Bottava Robot (recalls, spare parts, freight, surgeries at risk).

LLM: Unity AI Gateway model service `supply_chain_llm` → OpenAI GPT-5.4.
Why: the work is orchestration — three lookups in parallel, then a choice between options whose costs are
already computed (simulate_options). Fast, reliable parallel tool calling matters most.
"""
from custom_tools.simulate_options import simulate_options  # noqa: E402
from mlflow.models import set_model

from agent_core import ANSWER_RULES, THREAD, ThreadAgent, make_web_search_tool

PROMPT = f"""You are the Supply Chain Agent for Bottava Robot, a surgical robot (arms 1–3 each have a VX-40 servo motor).
{THREAD}

BE FAST: for a recall or "what is at risk" question, call these three tools together in ONE turn, then answer:
  `recall_briefing()` (recall, affected and unaffected arms, surgeries, replacement stock),
  `web_search("Asia to US ocean freight delays Cape of Good Hope")` (live freight news) and
  `simulate_options("robot_recall")` (options with cost and impact).
Use `get_surgeries(robot_id)` or `get_spare_inventory(part_number)` only for a follow-up that needs more detail.
Say clearly which arm is affected and which are not. Refer to a robot by its ID (e.g. R-17). Approver: Service Logistics Lead.
{ANSWER_RULES}"""

AGENT = ThreadAgent(
    system_prompt=PROMPT,
    uc_functions=["recall_briefing", "get_surgeries", "get_spare_inventory"],
    custom_tools=[make_web_search_tool(), simulate_options],
    default_service="supply_chain_llm",
)
set_model(AGENT)
