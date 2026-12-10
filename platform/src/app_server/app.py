"""
Medtech Digital Thread app backend (Databricks App).

Serves the built React app (dist/) and streams the two real agents from Model Serving:

  POST /api/agents/{agent}/stream   {"question", "session_id"?, "history"?}   → Server-Sent Events
      A new run starts a session (conversation history); a follow-up passes session_id and continues it.
      {"type": "session", "id"}                           the run's session (send it with follow-ups)
      {"type": "call",   "id", "name", "args"}            a tool call (UC function, MCP or Python tool)
      {"type": "output", "id", "output"}                  its result
      {"type": "delta",  "text"}                          answer words as the model writes them
      {"type": "text",   "text"}                          the agent's full answer
      {"type": "items",  "items"}                         this turn's Responses items, to send back as history
      {"type": "done",   "ms"} | {"type": "error", "message"}
  GET  /api/agents                                         which endpoint and model each agent uses

Conversation history (Agent Memory session store, Beta; see agent_sessions.py). Optional: if the store isn't
reachable, runs work as before, without history.
  GET  /api/conversations/{agent}          the product's conversations, newest first (503 if not set up)
  GET  /api/conversations/{agent}/{id}     one conversation's items, oldest first
  POST /api/conversations/{agent}/{id}/decision   {approved, summary}  Approve / Reject → the conversation's last line
  POST /api/conversations/reset            delete both products' conversations (Reset demo keeps them; call this to clear)

Work orders live in Lakebase (Postgres), schema `medtech`, table `work_orders`:
  GET  /api/work-orders                    all rows (503 if Lakebase isn't configured, so the UI falls back to memory)
  POST /api/work-orders        {orders}    upsert (an approval writes the agent's plan)
  POST /api/work-orders/delete {ids}       remove rows (replaying a run)
  POST /api/work-orders/{wo}/status {status}
  POST /api/work-orders/reset  {seed}      Reset demo: empty the table and load the seed rows

Auth: the app's service principal (CAN_QUERY on both endpoints, granted by the bundle). Locally, set
DATABRICKS_CONFIG_PROFILE and run `uvicorn app:app --port 8000`; Vite proxies /api to it.
"""
import json
import os
import time
from pathlib import Path

import httpx
from databricks.sdk import WorkspaceClient
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from agent_sessions import ACTOR, DECISION_PREFIXES, SESSION_STORE, Sessions, text_of, user_item

CATALOG = os.environ.get("TARGET_CATALOG", "bldemos")
SCHEMA = os.environ.get("TARGET_SCHEMA", "medtech_digital_thread")
AGENTS = {
    "supply_chain": {"endpoint": os.environ.get("SUPPLY_CHAIN_ENDPOINT", f"agents_{CATALOG}-{SCHEMA}-supply_chain_agent"),
                     "model_service": f"{CATALOG}.{SCHEMA}.supply_chain_llm", "model": "OpenAI GPT-5.4"},
    "quality": {"endpoint": os.environ.get("QUALITY_ENDPOINT", f"agents_{CATALOG}-{SCHEMA}-quality_agent"),
                "model_service": f"{CATALOG}.{SCHEMA}.quality_llm", "model": "Google Gemini 3.8 Flash"},
}
DIST = Path(__file__).parent / "dist"

w = WorkspaceClient()
sessions = Sessions(w)
app = FastAPI()


class Ask(BaseModel):
    question: str
    # the run's session in the session store; empty for a new run (the backend starts one)
    session_id: str | None = None
    # earlier turns of this run as the browser saw them (the "items" event): used if the session can't be read
    history: list[dict] = []


# ── Lakebase ────────────────────────────────────────────────────────────────────────
def _lakebase_endpoint() -> str:
    ep = os.environ.get("LAKEBASE_ENDPOINT") or "projects/medtech-digital-thread/branches/production/endpoints/primary"
    if "/endpoints/" not in ep:  # a branch or database path: use the branch's primary read-write endpoint
        ep = ep.split("/databases/")[0] + "/endpoints/primary"
    return ep


_token: dict = {"value": None, "at": 0.0}


def _pg():
    """A new connection with a fresh-enough OAuth token (tokens last an hour; refresh every 45 minutes)."""
    import psycopg

    if not os.environ.get("PGHOST"):
        raise HTTPException(503, "Lakebase is not configured (no PGHOST)")
    if not _token["value"] or time.time() - _token["at"] > 45 * 60:
        _token["value"] = w.postgres.generate_database_credential(endpoint=_lakebase_endpoint()).token
        _token["at"] = time.time()
    user = os.environ.get("PGUSER") or w.current_user.me().user_name
    return psycopg.connect(host=os.environ["PGHOST"], port=int(os.environ.get("PGPORT", "5432")),
                           dbname=os.environ.get("PGDATABASE", "databricks_postgres"), user=user,
                           password=_token["value"], sslmode=os.environ.get("PGSSLMODE", "require"), autocommit=True)


COLS = ("wo", "type", "title", "owner", "status", "source", "insight", "created", "product")
DDL = """
CREATE SCHEMA IF NOT EXISTS medtech;
CREATE TABLE IF NOT EXISTS medtech.work_orders (
  wo text PRIMARY KEY, type text NOT NULL, title text NOT NULL, owner text NOT NULL, status text NOT NULL,
  source text NOT NULL, insight text, created text NOT NULL, product text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);"""
_ready = {"done": False}


def _db():
    conn = _pg()
    if not _ready["done"]:
        conn.execute(DDL)
        _ready["done"] = True
    return conn


class Orders(BaseModel):
    orders: list[dict]


class Ids(BaseModel):
    ids: list[str]


class Status(BaseModel):
    status: str


class Seed(BaseModel):
    seed: list[dict]


def _rows(conn):
    cur = conn.execute(f"SELECT {', '.join(COLS)} FROM medtech.work_orders ORDER BY updated_at DESC, wo DESC")
    return [dict(zip(COLS, r)) for r in cur.fetchall()]


def _upsert(conn, orders: list[dict]):
    sql = (f"INSERT INTO medtech.work_orders ({', '.join(COLS)}) VALUES ({', '.join(['%s'] * len(COLS))}) "
           f"ON CONFLICT (wo) DO UPDATE SET {', '.join(f'{c} = EXCLUDED.{c}' for c in COLS[1:])}, updated_at = now()")
    with conn.cursor() as cur:
        cur.executemany(sql, [tuple(o.get(c) for c in COLS) for o in orders])


@app.on_event("startup")
def _create_schema():
    """Create medtech.work_orders as the app's service principal at startup, so the app owns the schema."""
    if not os.environ.get("PGHOST"):
        return
    try:
        _db().close()
        print("Lakebase ready: medtech.work_orders")
    except Exception as e:  # don't block the app; the API will retry
        print("Lakebase not ready yet:", e)


@app.get("/api/work-orders")
def list_work_orders():
    with _db() as conn:
        return {"store": "lakebase", "table": "medtech.work_orders", "orders": _rows(conn)}


@app.post("/api/work-orders")
def add_work_orders(body: Orders):
    with _db() as conn:
        _upsert(conn, body.orders)
        return {"orders": _rows(conn)}


@app.post("/api/work-orders/delete")
def delete_work_orders(body: Ids):
    with _db() as conn:
        conn.execute("DELETE FROM medtech.work_orders WHERE wo = ANY(%s)", (body.ids,))
        return {"orders": _rows(conn)}


@app.post("/api/work-orders/{wo}/status")
def set_status(wo: str, body: Status):
    with _db() as conn:
        conn.execute("UPDATE medtech.work_orders SET status = %s, updated_at = now() WHERE wo = %s", (body.status, wo))
        return {"orders": _rows(conn)}


@app.post("/api/work-orders/reset")
def reset_work_orders(body: Seed):
    """Reset demo: empty the table, then load the seed rows (oldest first so the newest sort on top)."""
    with _db() as conn:
        conn.execute("TRUNCATE medtech.work_orders")
        for o in reversed(body.seed):
            _upsert(conn, [o])
        return {"orders": _rows(conn)}


def _headers() -> dict:
    res = w.config.authenticate()
    if isinstance(res, dict):
        return res
    h: dict = {}
    res(h)
    return h


def _sse(obj: dict) -> str:
    return f"data: {json.dumps(obj)}\n\n"


@app.get("/api/agents")
def agents():
    return AGENTS


def _history_call(what: str, fn, default=None):
    """Conversation history (Agent Memory, Beta) is optional: log and carry on without it."""
    try:
        return fn()
    except Exception as e:  # noqa: BLE001
        print(f"conversation history: {what} failed: {str(e)[:200]}")
        return default


@app.post("/api/agents/{agent}/stream")
def stream(agent: str, body: Ask):
    if agent not in AGENTS:
        raise HTTPException(404, f"unknown agent {agent}")
    url = f"{w.config.host.rstrip('/')}/serving-endpoints/{AGENTS[agent]['endpoint']}/invocations"
    question = user_item(body.question)

    def events():
        t0 = time.time()
        stamp = lambda obj: _sse({**obj, "t": int((time.time() - t0) * 1000)})  # noqa: E731  real time since start
        # Session: a new run starts one; a follow-up reloads it (the browser's copy is the fallback).
        sid, history = body.session_id, body.history
        if sid:
            stored = _history_call("load session", lambda: sessions.items(agent, sid))
            if stored:
                history = stored
            elif stored is None:
                sid = None
        else:
            sid = _history_call("start session", lambda: sessions.start(agent))
        if sid:
            yield _sse({"type": "session", "id": sid})
        payload = {"input": [*history, question], "stream": True}
        turn: list[dict] = [question]  # this turn's items: saved to the session and sent back as history
        # save the question now, so the conversation lists while the agent is still working
        saved_question = bool(sid) and _history_call("save question", lambda: (sessions.append(sid, [question]), True)[1], False)
        try:
            with httpx.stream("POST", url, json=payload, headers=_headers(), timeout=httpx.Timeout(300, connect=20)) as r:
                if r.status_code != 200:
                    yield _sse({"type": "error", "message": f"{r.status_code}: {r.read().decode()[:300]}"})
                    return
                for line in r.iter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if not data or data == "[DONE]":
                        continue
                    ev = json.loads(data)
                    if ev.get("type") == "response.output_text.delta" and ev.get("delta"):
                        yield stamp({"type": "delta", "text": ev["delta"]})
                        continue
                    item = ev.get("item") or {}
                    kind = item.get("type")
                    if ev.get("type") != "response.output_item.done":
                        continue
                    if kind in ("function_call", "function_call_output", "message"):
                        turn.append(item)
                    if kind == "function_call":
                        try:
                            args = json.loads(item.get("arguments") or "{}")
                        except ValueError:
                            args = {}
                        yield stamp({"type": "call", "id": item.get("call_id"), "name": item.get("name", "").split("__")[-1], "args": args})
                    elif kind == "function_call_output":
                        yield stamp({"type": "output", "id": item.get("call_id"), "output": item.get("output", "")})
                    elif kind == "message":
                        text = "".join(c.get("text", "") for c in item.get("content", []))
                        if text:
                            yield stamp({"type": "text", "text": text})
            if sid:
                _history_call("save turn", lambda: sessions.append(sid, turn[1:] if saved_question else turn))
            yield _sse({"type": "items", "items": turn})
            yield _sse({"type": "done", "ms": int((time.time() - t0) * 1000)})
        except Exception as e:  # surface to the UI; it falls back to the replay
            yield _sse({"type": "error", "message": str(e)[:300]})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


# ── Conversation history: like a chat sidebar ───────────────────────────────────────
class Decision(BaseModel):
    approved: bool
    summary: str  # e.g. "The Service Logistics Lead approved the plan to fly a VX-40 motor from Brazil ($9K)."


def _check(agent: str):
    if agent not in AGENTS:
        raise HTTPException(404, f"unknown agent {agent}")


def _unavailable(e: Exception):
    return HTTPException(503, f"conversation history unavailable: {str(e)[:200]}")


@app.get("/api/conversations/{agent}")
def list_conversations(agent: str):
    """Newest first: title (the first question), follow-up count, decision. 503 when the store isn't set up."""
    _check(agent)
    try:
        out = []
        for s in sessions.list(agent):
            sid = s["name"].split("/")[-1]
            asks = [text_of(i) for i in sessions.items(agent, sid) if i.get("role") == "user"]
            questions = [a for a in asks if not a.startswith(DECISION_PREFIXES)]
            if not questions:  # a run cancelled before its first turn was saved (product switch, replay)
                continue
            decision = next((a for a in reversed(asks) if a.startswith(DECISION_PREFIXES)), None)
            out.append({"id": sid, "created": s.get("create_time"), "updated": s.get("last_activity_time") or s.get("update_time"),
                        "title": questions[0], "followUps": len(questions) - 1,
                        "firstFollowUp": questions[1] if len(questions) > 1 else None,
                        "decision": decision.split(":")[0] if decision else None})
    except Exception as e:  # noqa: BLE001
        raise _unavailable(e)
    out.sort(key=lambda c: c["created"] or "", reverse=True)
    return {"actor": ACTOR[agent], "store": SESSION_STORE, "conversations": out}


@app.get("/api/conversations/{agent}/{sid}")
def get_conversation(agent: str, sid: str):
    _check(agent)
    try:
        return {"id": sid, "items": sessions.items(agent, sid)}
    except PermissionError:
        raise HTTPException(404, "no such conversation")
    except Exception as e:  # noqa: BLE001
        raise _unavailable(e)


@app.post("/api/conversations/{agent}/{sid}/decision")
def save_decision(agent: str, sid: str, body: Decision):
    """Approve / Reject closes the conversation: it's saved as the conversation's last line."""
    _check(agent)
    try:
        sessions.append(sid, [user_item(("Approved: " if body.approved else "Rejected: ") + body.summary)])
    except Exception as e:  # noqa: BLE001
        raise _unavailable(e)
    return {"ok": True}


@app.post("/api/conversations/reset")
def reset_conversations():
    """Delete both products' conversations. Reset demo doesn't call this: history is kept across demos."""
    try:
        return sessions.reset()
    except Exception as e:  # noqa: BLE001
        raise _unavailable(e)


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        f = DIST / path
        if path and f.is_file():
            return FileResponse(f)
        # never cache the page itself, so a redeploy shows up on the next load (assets are content-hashed)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
