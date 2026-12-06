"""
Medtech Digital Thread app backend (Databricks App).

Serves the built React app (dist/) and streams the two real agents from Model Serving:

  POST /api/agents/{agent}/stream   {"question": "..."}   → Server-Sent Events
      {"type": "call",   "id", "name", "args"}            a tool call (UC function, MCP or Python tool)
      {"type": "output", "id", "output"}                  its result
      {"type": "delta",  "text"}                          answer words as the model writes them
      {"type": "text",   "text"}                          the agent's full answer
      {"type": "done",   "ms"} | {"type": "error", "message"}
  GET  /api/agents                                         which endpoint and model each agent uses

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
app = FastAPI()


class Ask(BaseModel):
    question: str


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


@app.post("/api/agents/{agent}/stream")
def stream(agent: str, body: Ask):
    if agent not in AGENTS:
        raise HTTPException(404, f"unknown agent {agent}")
    url = f"{w.config.host.rstrip('/')}/serving-endpoints/{AGENTS[agent]['endpoint']}/invocations"
    payload = {"input": [{"role": "user", "content": body.question}], "stream": True}

    def events():
        t0 = time.time()
        stamp = lambda obj: _sse({**obj, "t": int((time.time() - t0) * 1000)})  # noqa: E731  real time since start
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
            yield _sse({"type": "done", "ms": int((time.time() - t0) * 1000)})
        except Exception as e:  # surface to the UI; it falls back to the replay
            yield _sse({"type": "error", "message": str(e)[:300]})

    return StreamingResponse(events(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}")
    def spa(path: str):
        f = DIST / path
        if path and f.is_file():
            return FileResponse(f)
        # never cache the page itself, so a redeploy shows up on the next load (assets are content-hashed)
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
