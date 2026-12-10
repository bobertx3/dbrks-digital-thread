"""Workspace: each served agent tells its story fast, in presenter style, with few tool calls."""
import re
import time

import pytest

from conftest import ENDPOINTS

CALENDAR = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}\b|\b20\d\d-\d\d-\d\d\b")
TOOL_NAMES = re.compile(r"recall_briefing|lot_briefing|get_spare_inventory|simulate_options|check_line_spec|plant_sensors|web_search|check_weather|bldemos__")

# (agent, question, facts the answer must have, facts it must not have, max seconds, max tool calls)
CASES = [
    ("supply_chain", "A supplier just recalled a motor lot. Which robots are affected, what is at risk, and what should we do?",
     ["R-17", "Arm 3", "38", "3 days", "Campinas", "2 days", "$9", "approval"], ["Pause Line 3"], 40, 4),
    ("quality", "Line 3 at Plant 03 flagged Lot-891. What is wrong, why, and what should we do?",
     ["1.38", "19", "64%", "9 hours", "storm", "Pause Line 3", "$31", "approval"], ["Campinas"], 60, 4),
    ("supply_chain", "How many surgeries are booked on R-17 in the next 2 weeks?", ["38"], ["Recommended"], 30, 2),
]


@pytest.fixture(scope="module")
def ask(ws):
    def run(agent: str, question: str):
        t0 = time.time()
        out = ws.api_client.do("POST", f"/serving-endpoints/{ENDPOINTS[agent]}/invocations",
                               body={"input": [{"role": "user", "content": question}]})["output"]
        secs = time.time() - t0
        msgs = ["".join(c.get("text", "") for c in o["content"]) for o in out if o["type"] == "message"]
        tools = [o["name"].split("__")[-1] for o in out if o["type"] == "function_call"]
        errors = [o["output"] for o in out if o["type"] == "function_call_output"
                  and o["output"].startswith(("Unknown tool", "Error calling", "Web search unavailable"))]
        return msgs[-1], tools, errors, secs
    return run


@pytest.mark.parametrize("agent,question,must,must_not,max_s,max_tools", CASES,
                         ids=["supply-chain-recall", "quality-line3", "supply-chain-simple"])
def test_agent_answer(ask, agent, question, must, must_not, max_s, max_tools):
    answer, tools, errors, secs = ask(agent, question)
    assert not errors, f"tool errors: {errors}"
    for fact in must:
        assert fact.lower() in answer.lower(), f"missing {fact!r} in:\n{answer}"
    for fact in must_not:
        assert fact.lower() not in answer.lower(), f"unexpected {fact!r} in:\n{answer}"
    assert len(answer.split()) <= 130, f"{len(answer.split())} words — too long to read aloud"
    assert not CALENDAR.search(answer), "uses a calendar date"
    assert not TOOL_NAMES.search(answer), "mentions a tool name"
    assert len(tools) <= max_tools, f"{len(tools)} tool calls: {tools}"
    assert secs <= max_s, f"took {secs:.0f}s (limit {max_s}s)"


# Explain-only follow-ups: asked after the recommendation, with the run sent back as history (as the app does).
FOLLOW_UPS = [
    ("supply_chain", CASES[0][1], "Why not wait for a new motor?"),
    ("quality", CASES[1][1], "Are Lines 1 and 2 at risk too?"),
]


@pytest.mark.parametrize("agent,question,follow_up", FOLLOW_UPS, ids=["supply-chain-follow-up", "quality-follow-up"])
def test_follow_up(ws, agent, question, follow_up):
    url = f"/serving-endpoints/{ENDPOINTS[agent]}/invocations"
    first = {"role": "user", "content": question}
    history = [first, *ws.api_client.do("POST", url, body={"input": [first]})["output"]]
    t0 = time.time()
    out = ws.api_client.do("POST", url, body={"input": [*history, {"role": "user", "content": follow_up}]})["output"]
    secs = time.time() - t0
    msgs = ["".join(c.get("text", "") for c in o["content"]) for o in out if o["type"] == "message"]
    tools = [o["name"].split("__")[-1] for o in out if o["type"] == "function_call"]
    assert msgs, "no answer to the follow-up"
    answer = msgs[-1]
    assert "recommended:" not in answer.lower(), f"restated the recommendation:\n{answer}"
    assert len(answer.split()) <= 80, f"{len(answer.split())} words — a follow-up should be short"
    assert not TOOL_NAMES.search(answer), "mentions a tool name"
    assert len(tools) <= 1, f"re-ran tools the conversation already had: {tools}"
    assert secs <= 30, f"took {secs:.0f}s (limit 30s)"
