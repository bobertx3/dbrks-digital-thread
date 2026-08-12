"""
STRATAFIX Line Intelligence — Phase 2 backend.

One process, no CORS: FastAPI serves the built React SPA (dist/) and exposes
/api/* for the parts the demo makes real —

  Digital thread (lots + per-lot thread)  -> Lakebase Postgres (snappy reads,
                                             synced from bldemos.digital_thread)
  Lot actions (add note / advance / hold)  -> Lakebase write-back (app-owned schema)
  Ask Genie                                -> real Genie space, on-behalf-of the user

Everything else the SPA needs (ROI, SHAP, telemetry, nonconformance, etc.) stays
bundled in the built JS — precomputed / simulated, per the Phase 2 plan.

Auth: in a deployed Databricks App the platform injects PGHOST/PGUSER/… and
LAKEBASE_ENDPOINT for the Lakebase resource; the app service principal mints a
Postgres OAuth token via the SDK. Genie runs on-behalf-of the signed-in user via
the X-Forwarded-Access-Token header.
"""
import json
import os
import threading
import time
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel

from databricks.sdk import WorkspaceClient
from databricks.sdk.core import Config

BASE = Path(__file__).resolve().parent
DIST = BASE / "dist"
THREAD_META = json.loads((BASE / "thread_meta.json").read_text())

SPACE_ID = os.environ.get("DATABRICKS_GENIE_SPACE_ID", "")
ACTIONS_SCHEMA = "app"
ACTIONS_TABLE = f"{ACTIONS_SCHEMA}.lot_actions"

app = FastAPI(title="STRATAFIX Line Intelligence")

# ── Lakebase connection (single guarded connection + token refresh) ───────────
# 8-row hot tables; a lock-guarded long-lived connection is plenty and avoids
# pool/token-injection complexity. Reconnect on any failure (token expiry after
# 1h, or scale-to-zero wake-up).
_lock = threading.Lock()
_conn = None
_token = None
_token_exp = 0.0
_sdk = None


def _sdk_client():
    global _sdk
    if _sdk is None:
        _sdk = WorkspaceClient()
    return _sdk


def _fresh_token():
    global _token, _token_exp
    if _token and time.time() < _token_exp - 120:
        return _token
    cred = _sdk_client().postgres.generate_database_credential(
        endpoint=os.environ["LAKEBASE_ENDPOINT"]
    )
    _token = cred.token
    _token_exp = time.time() + 3600
    return _token


def _connect():
    return psycopg.connect(
        host=os.environ["PGHOST"],
        port=int(os.environ.get("PGPORT", "5432")),
        dbname=os.environ["PGDATABASE"],
        user=os.environ["PGUSER"],
        password=_fresh_token(),
        sslmode=os.environ.get("PGSSLMODE", "require"),
        autocommit=True,
        row_factory=dict_row,
        connect_timeout=15,
    )


def _get_conn():
    global _conn
    if _conn is None or _conn.closed:
        _conn = _connect()
    return _conn


def db_exec(sql, params=None, fetch=True, _retry=True):
    global _conn
    with _lock:
        try:
            cur = _get_conn().execute(sql, params or ())
            return cur.fetchall() if fetch else None
        except Exception:
            _conn = None  # force reconnect (token expiry / stale conn)
            if _retry:
                cur = _get_conn().execute(sql, params or ())
                return cur.fetchall() if fetch else None
            raise


@app.on_event("startup")
def ensure_write_table():
    """The SP owns a dedicated schema for write-back (created on first deploy)."""
    try:
        db_exec(f"CREATE SCHEMA IF NOT EXISTS {ACTIONS_SCHEMA}", fetch=False)
        db_exec(
            f"""CREATE TABLE IF NOT EXISTS {ACTIONS_TABLE} (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                lot_id TEXT NOT NULL,
                action TEXT NOT NULL,
                note TEXT,
                author TEXT,
                ts TIMESTAMPTZ NOT NULL DEFAULT now()
            )""",
            fetch=False,
        )
        print("startup: lot_actions write table ready", flush=True)
    except Exception as e:  # non-fatal: reads still work; log for diagnosis
        print(f"startup: could not ensure write table: {e}", flush=True)


# ── Digital thread — lots + per-lot thread (from Lakebase) ────────────────────
@app.get("/api/digital-thread")
def digital_thread():
    rows = db_exec(
        "SELECT lot_id, size_usp, polymer, stage, stage_tag, pfail, qc "
        "FROM public.lots ORDER BY lot_id DESC"
    )
    return {"grain": "lot", "actions_table": ACTIONS_TABLE, "lots": rows}


@app.get("/api/thread-meta")
def thread_meta():
    return THREAD_META


_JSON_COLS = ("nodes", "rca", "compare", "lineage")


@app.get("/api/lot-thread/{lot_id}")
def lot_thread(lot_id: str):
    rows = db_exec("SELECT * FROM public.lot_thread WHERE lot_id = %s", (lot_id,))
    if not rows:
        raise HTTPException(status_code=404, detail=f"no thread for {lot_id}")
    r = dict(rows[0])
    for c in _JSON_COLS:
        v = r.get(c)
        r[c] = json.loads(v) if isinstance(v, str) else v
    return r


# ── Lot actions — write-back (Lakebase, app-owned schema) ─────────────────────
class LotAction(BaseModel):
    lot_id: str
    action: str
    note: str | None = None
    author: str | None = None


@app.post("/api/lot-actions")
def add_lot_action(a: LotAction):
    db_exec(
        f"INSERT INTO {ACTIONS_TABLE} (lot_id, action, note, author) VALUES (%s, %s, %s, %s)",
        (a.lot_id, a.action, a.note, a.author),
        fetch=False,
    )
    return {"ok": True, "lot_id": a.lot_id, "action": a.action, "target": ACTIONS_TABLE}


@app.get("/api/lot-actions")
def list_lot_actions(lot_id: str | None = None):
    if lot_id:
        rows = db_exec(
            f"SELECT lot_id, action, note, author, ts FROM {ACTIONS_TABLE} "
            "WHERE lot_id = %s ORDER BY ts DESC LIMIT 50",
            (lot_id,),
        )
    else:
        rows = db_exec(
            f"SELECT lot_id, action, note, author, ts FROM {ACTIONS_TABLE} "
            "ORDER BY ts DESC LIMIT 50"
        )
    return {"actions": [{**r, "ts": r["ts"].isoformat()} for r in rows]}


# ── Ask Genie — real space, on-behalf-of the signed-in user ───────────────────
class GenieAsk(BaseModel):
    question: str
    conversation_id: str | None = None


_obo_cache: dict[str, WorkspaceClient] = {}


def _genie_client(req: Request) -> WorkspaceClient:
    token = req.headers.get("X-Forwarded-Access-Token")
    if token:
        # Cache the per-user client — rebuilding it (OIDC discovery) on every
        # poll adds latency and, under a tight poll loop, saturates the worker.
        c = _obo_cache.get(token)
        if c is None:
            _obo_cache.clear()  # single user in practice; keep it tiny
            # Force token-only auth: the app's ambient OAuth env would otherwise
            # collide with the forwarded user token ("more than one auth method").
            cfg = Config(host=os.environ.get("DATABRICKS_HOST"), token=token, auth_type="pat")
            c = WorkspaceClient(config=cfg)
            _obo_cache[token] = c
        return c
    return _sdk_client()  # local dev / fallback: app or profile identity


# Genie turns take 30s-3min; a single synchronous request exceeds the Databricks
# Apps ingress timeout (-> 502). So we START here (returns immediately with ids)
# and let the client POLL /api/genie/poll — every request stays short.
_GENIE_DONE = "COMPLETED"
_GENIE_FAILED = {"FAILED", "CANCELLED", "QUERY_RESULT_EXPIRED"}


@app.post("/api/genie/ask")
def genie_ask(body: GenieAsk, request: Request):
    if not SPACE_ID:
        raise HTTPException(status_code=503, detail="Genie space not configured")
    w = _genie_client(request)
    try:
        if body.conversation_id:
            wait = w.genie.create_message(SPACE_ID, body.conversation_id, body.question)
        else:
            wait = w.genie.start_conversation(SPACE_ID, body.question)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Genie error: {e}")
    return {"conversation_id": wait.conversation_id, "message_id": wait.message_id}


@app.get("/api/genie/poll")
def genie_poll(conversation_id: str, message_id: str, request: Request):
    if not SPACE_ID:
        raise HTTPException(status_code=503, detail="Genie space not configured")
    w = _genie_client(request)
    try:
        msg = w.genie.get_message(SPACE_ID, conversation_id, message_id)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Genie error: {e}")

    status = getattr(msg.status, "value", str(msg.status))
    if status != _GENIE_DONE:
        if status in _GENIE_FAILED:
            return {"status": "error", "detail": str(getattr(msg, "error", None) or status)}
        return {"status": "running", "phase": status}

    text, sql = None, None
    for att in (msg.attachments or []):
        if getattr(att, "text", None) and att.text.content:
            text = att.text.content
        if getattr(att, "query", None) and att.query.query:
            sql = att.query.query
            if not text and getattr(att.query, "description", None):
                text = att.query.description
    return {
        "status": "done",
        "answer": text or "I couldn't produce an answer for that. Try rephrasing.",
        "sql": sql,
        "conversation_id": conversation_id,
    }


@app.get("/api/health")
def health():
    ok_db = True
    try:
        db_exec("SELECT 1")
    except Exception:
        ok_db = False
    return {"ok": True, "db": ok_db, "genie_space": bool(SPACE_ID)}


# ── Static SPA (declared last so /api/* wins) ─────────────────────────────────
@app.get("/{full_path:path}")
def spa(full_path: str):
    target = DIST / full_path
    if full_path and target.is_file():
        return FileResponse(target)
    index = DIST / "index.html"
    if index.is_file():
        return FileResponse(index)
    return JSONResponse({"error": "build not found"}, status_code=500)


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("DATABRICKS_APP_PORT", "8000"))
    print(f"STRATAFIX Line Intelligence on 0.0.0.0:{port} (dist={DIST})", flush=True)
    uvicorn.run(app, host="0.0.0.0", port=port)
