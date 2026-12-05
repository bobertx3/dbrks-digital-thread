"""Workspace: the served Digital Thread Agent tells both stories, in presenter style."""
import re

import pytest

from conftest import ENDPOINT

CALENDAR = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? \d{1,2}\b|\b20\d\d-\d\d-\d\d\b")
TOOL_NAMES = re.compile(r"trace_lineage|get_spare_inventory|simulate_options|check_line_spec|plant_sensors|search_news|check_weather|bldemos__")

CASES = [
    ("A supplier just recalled a motor lot. Which robots are affected, what is at risk, and what should we do?",
     ["R-17", "Arm 3", "38", "3 days", "Campinas", "2 days", "$9", "approval"], ["Pause Line 3"]),
    ("Line 3 at Plant 03 flagged Lot-891. What is wrong, why, and what should we do?",
     ["1.38", "19.0", "64%", "9 hours", "storm", "Pause Line 3", "$31", "approval"], ["Campinas"]),
    ("How many surgeries are booked on R-17 in the next 2 weeks?", ["38"], ["Recommended"]),
]


@pytest.fixture(scope="module")
def ask(ws):
    def run(question: str):
        out = ws.api_client.do("POST", f"/serving-endpoints/{ENDPOINT}/invocations",
                               body={"input": [{"role": "user", "content": question}]})["output"]
        msgs = ["".join(c.get("text", "") for c in o["content"]) for o in out if o["type"] == "message"]
        tools = [o["name"].split("__")[-1] for o in out if o["type"] == "function_call"]
        errors = [o["output"] for o in out if o["type"] == "function_call_output" and o["output"].startswith(("Unknown tool", "Error calling"))]
        return msgs[-1], tools, errors
    return run


@pytest.mark.parametrize("question,must,must_not", CASES, ids=["bottava-recall", "threadafix-line3", "simple-question"])
def test_agent_answer(ask, question, must, must_not):
    answer, tools, errors = ask(question)
    assert not errors, f"tool errors: {errors}"
    for fact in must:
        assert fact.lower() in answer.lower(), f"missing {fact!r} in:\n{answer}"
    for fact in must_not:
        assert fact.lower() not in answer.lower(), f"unexpected {fact!r} in:\n{answer}"
    assert len(answer.split()) <= 130, f"{len(answer.split())} words — too long to read aloud"
    assert not CALENDAR.search(answer), "uses a calendar date"
    assert not TOOL_NAMES.search(answer), "mentions a tool name"
