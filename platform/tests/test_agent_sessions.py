"""Workspace: conversation history (Agent Memory session store, Beta) works with the app's own client
(app_server/agent_sessions.py). Uses a throwaway actor, so it never touches the demo's `bottova` / `threadafix`
conversations, and cleans up after itself. Needs the Agent Memory Sessions preview and the setup job's
session_store task.
"""
import sys

import pytest

from conftest import ROOT

sys.path.insert(0, str(ROOT / "src" / "app_server"))
import agent_sessions  # noqa: E402


@pytest.fixture()
def sessions(ws, monkeypatch):
    monkeypatch.setitem(agent_sessions.ACTOR, "supply_chain", "pytest-sessions")
    s = agent_sessions.Sessions(ws)
    yield s
    for row in s.list("supply_chain", limit=100):
        s._do("DELETE", f"/api/2.0/agents/{row['name']}")


def test_conversation_round_trip(sessions):
    sid = sessions.start("supply_chain")
    turn = [agent_sessions.user_item("Which robots are affected?"),
            {"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "Only R-17, arm 3."}]}]
    sessions.append(sid, turn)
    sessions.append(sid, [agent_sessions.user_item("Approved: The Service Logistics Lead approved the plan ($9K).")])
    items = sessions.items("supply_chain", sid)
    assert items[:2] == turn, "items come back in order, unchanged"
    assert agent_sessions.text_of(items[-1]).startswith(agent_sessions.DECISION_PREFIXES), "the decision is the last line"
    assert any(r["name"].endswith(sid) for r in sessions.list("supply_chain")), "the conversation is listed under its product"


def test_conversation_of_another_product_is_refused(sessions, monkeypatch):
    sid = sessions.start("supply_chain")
    monkeypatch.setitem(agent_sessions.ACTOR, "quality", "pytest-sessions-other")
    with pytest.raises(PermissionError):
        sessions.items("quality", sid)
