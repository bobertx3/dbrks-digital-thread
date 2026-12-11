"""
Conversation history for the two agents, kept in an Agent Memory session store (Beta, managed, on Lakebase).

Each agent run is one session: the question, every tool call and result, the answer, each follow-up and its
answer, and the approver's decision as the last line. Follow-ups reload the session; the Conversations view
lists and replays them, like a chat sidebar. Nothing is carried from one run into the next.

Sessions are labeled by product (actor_id), so every presenter sees the same history. Reset demo keeps it;
reset() clears both products' sessions on request. The app's service principal has WRITE on the store (setup job).

Calls the documented REST API (/api/2.0/agents/session-stores/...) through the Databricks SDK, so no extra
package. Every function raises on failure; callers treat history as optional and carry on without it.
"""
from __future__ import annotations

import os
import uuid
from urllib.parse import quote

from databricks.sdk import WorkspaceClient

SESSION_STORE = os.environ.get("SESSION_STORE", "medtech-thread-sessions")
# agent → whose conversations they are (the product)
ACTOR = {"supply_chain": "bottova", "quality": "threadafix"}
DECISION_PREFIXES = ("Approved: ", "Rejected: ")

_S = f"/api/2.0/agents/session-stores/{SESSION_STORE}"


class Sessions:
    def __init__(self, w: WorkspaceClient):
        self.api = w.api_client

    def _do(self, method: str, path: str, query: dict | None = None, body: dict | None = None) -> dict:
        return self.api.do(method, path, query=query, body=body) or {}

    def _pages(self, path: str, key: str, query: dict, limit: int) -> list[dict]:
        out: list[dict] = []
        token = None
        while len(out) < limit:
            res = self._do("GET", path, query={**query, **({"page_token": token} if token else {})})
            out += res.get(key, [])
            token = res.get("next_page_token")
            if not token:
                break
        return out[:limit]

    def start(self, agent: str) -> str:
        sid = uuid.uuid4().hex
        self._do("POST", f"{_S}/sessions", query={"session_id": sid}, body={"actor_id": ACTOR[agent]})
        return sid

    def items(self, agent: str, sid: str) -> list[dict]:
        """The session's items, oldest first. Refuses a session that belongs to another product."""
        s = self._do("GET", f"{_S}/sessions/{quote(sid)}")
        if s.get("actor_id") != ACTOR[agent]:
            raise PermissionError("session belongs to another agent")
        rows = self._pages(f"{_S}/sessions/{quote(sid)}/items", "session_items",
                           {"order_by": "create_time asc", "page_size": 100}, 1000)
        return [r["data"] for r in rows if "data" in r]

    def append(self, sid: str, items: list[dict]) -> None:
        if items:
            self._do("POST", f"{_S}/sessions/{quote(sid)}/items:append", body={"items": [{"data": i} for i in items]})

    def list(self, agent: str, limit: int = 20) -> list[dict]:
        return self._pages(f"{_S}/sessions", "sessions",
                           {"filter": f'actor_id = "{ACTOR[agent]}"', "page_size": 50}, limit)

    def reset(self) -> dict:
        """Delete both products' sessions (on request; Reset demo keeps them)."""
        n = 0
        for agent in ACTOR:
            for s in self.list(agent, limit=500):
                self._do("DELETE", f"/api/2.0/agents/{s['name']}")
                n += 1
        return {"sessions": n}


def user_item(text: str) -> dict:
    """A user turn in the shape the agent reads (and a session store expects for messages)."""
    return {"type": "message", "role": "user", "content": text}


def text_of(item: dict) -> str:
    c = item.get("content")
    if isinstance(c, list):
        return "".join(p.get("text", "") for p in c if isinstance(p, dict))
    return c or ""
