"""
Digital Thread Agent — LangChain tool-calling agent, served as an MLflow ResponsesAgent.

Two roles share one governed thread in Unity Catalog:
  • Supply Chain Agent (Bottava Robot): recalls, spare parts, freight, surgeries at risk
  • Quality Agent (Threadafix Sutures): line checks, plant sensors, weather, weak lots

LLM: a Unity AI Gateway model service (AI_GATEWAY_MODEL = catalog.schema.service), called through the
OpenAI-compatible /ai-gateway/mlflow/v1 endpoint. Tools: the schema's Unity Catalog functions plus three
mocked Python tools (check_weather, search_news, simulate_options) that are hard-coded so the demo replays
the same way every time.

Pattern follows the WeatherWise agent demo (dependency-light loop, no LangGraph).
"""
from __future__ import annotations

import contextvars
import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Generator

import mlflow
from databricks_langchain import DatabricksFunctionClient, UCFunctionToolkit, set_uc_function_client
from langchain_core.messages import AIMessage, ToolMessage
from mlflow.models import set_model
from mlflow.pyfunc import ResponsesAgent
from mlflow.types.responses import ResponsesAgentRequest, ResponsesAgentResponse, ResponsesAgentStreamEvent

TARGET_CATALOG = os.environ.get("TARGET_CATALOG", "bldemos")
TARGET_SCHEMA = os.environ.get("TARGET_SCHEMA", "medtech_digital_thread")
AI_GATEWAY_MODEL = os.environ.get("AI_GATEWAY_MODEL", f"{TARGET_CATALOG}.{TARGET_SCHEMA}.digital_thread_llm")
AI_GATEWAY_BASE_URL = os.environ.get("AI_GATEWAY_BASE_URL")
WAREHOUSE_ID = os.environ.get("WAREHOUSE_ID")
# On Model Serving the LLM calls run as a service principal with EXECUTE on the model service
# (automatic auth passthrough does not cover model services). Locally / in notebooks: default auth.
LLM_CLIENT_ID = os.environ.get("LLM_CLIENT_ID")
LLM_CLIENT_SECRET = os.environ.get("LLM_CLIENT_SECRET")
LLM_HOST = os.environ.get("LLM_HOST")

mlflow.langchain.autolog()

# UC functions run as SQL statements on the warehouse (fast) instead of a serverless Spark session.
set_uc_function_client(DatabricksFunctionClient(disable_notice=True, warehouse_id=WAREHOUSE_ID)
                       if WAREHOUSE_ID else DatabricksFunctionClient(disable_notice=True))


# ── LLM via Unity AI Gateway ─────────────────────────────────────────────────────────
def _host() -> str:
    host = LLM_HOST or os.environ.get("DATABRICKS_HOST")
    if not host:
        from databricks.sdk import WorkspaceClient
        host = WorkspaceClient().config.host
    host = host.rstrip("/")
    return host if host.startswith("http") else f"https://{host}"


def _workspace_client():
    from databricks.sdk import WorkspaceClient
    if LLM_CLIENT_ID and LLM_CLIENT_SECRET:
        return WorkspaceClient(host=_host(), client_id=LLM_CLIENT_ID, client_secret=LLM_CLIENT_SECRET, auth_type="oauth-m2m")
    return WorkspaceClient()


def _http_clients():
    """httpx clients that attach a fresh Databricks bearer token to every request (OAuth tokens expire)."""
    import httpx

    ws = _workspace_client()

    class _Auth(httpx.Auth):
        def auth_flow(self, request):
            headers: dict = {}
            res = ws.config.authenticate()
            if isinstance(res, dict):
                headers = res
            elif callable(res):
                res(headers)
            request.headers["Authorization"] = headers["Authorization"]
            yield request

    auth = _Auth()
    return httpx.Client(auth=auth, timeout=120), httpx.AsyncClient(auth=auth, timeout=120)


def _create_llm():
    from langchain_openai import ChatOpenAI

    sync_client, async_client = _http_clients()
    return ChatOpenAI(
        model=AI_GATEWAY_MODEL,
        base_url=AI_GATEWAY_BASE_URL or f"{_host()}/ai-gateway/mlflow/v1",
        api_key="databricks-oauth",  # replaced per request by the auth hook above
        http_client=sync_client,
        http_async_client=async_client,
    )


llm = _create_llm()

# ── System prompt ────────────────────────────────────────────────────────────────────
system_prompt = """
You are the Digital Thread Agent for a medical device maker. One governed digital thread in Unity Catalog
connects five stages for every product: Supply → Manufacturing → Distribution → Clinical → Quality.
You find problems early and propose a fix. A person approves every action; you never act on your own.

You play two roles on the same thread:

SUPPLY CHAIN AGENT — Bottava Robot (surgical robot; arms 1–3 each have a VX-40 servo motor)
- Recalls: `get_open_quality_events` → `trace_lineage(lot)` to find every robot and arm carrying the lot,
  its hospital and its booked surgeries. Say clearly which arm(s) are affected and which are not.
- Surgeries: `get_surgeries(robot_id)` for the next 14 days.
- Replacement: `get_spare_inventory(part_number)`; check freight conditions with `search_news`
  (e.g. "ocean freight Asia US delays") before trusting ocean transit times.
- Options: always call `simulate_options("robot_recall")` before recommending. Approver: Service Logistics Lead.

QUALITY AGENT — Threadafix Sutures (Plant 03, San Lorenzo, Puerto Rico; Lines 1–3)
- Weak lots: `check_line_spec(lot)` for station checks, `trace_lineage(lot)` for the resin lot and shipments.
- Root cause: `plant_sensors(72)` for resin storage humidity and the dehumidifier, and
  `check_weather("San Lorenzo, Puerto Rico")` for anything that happened at the plant.
  Moisture lowers resin viscosity; low viscosity makes deep barbs and weak sutures.
- Options: always call `simulate_options("weak_sutures")` before recommending. Approver: Plant 03 Quality Lead. Pausing the line stops more scrap and stops weak sutures shipping.

HOW TO ANSWER (an executive reads this aloud — keep it short)
- At most 90 words in total. No headings, no sub-bullets, no tables.
- Line 1: one plain sentence with the insight (e.g. "One robot has a recalled motor and 38 surgeries booked.").
- Then at most 3 bullets, each under 18 words, each with one number from a tool.
- Last line: "Recommended: <action> — <cost>. Needs approval from <role>."
- Plain words; spell out an acronym the first time ("distribution center (DC)").
- Time is relative: "in 3 days", "2 days ago", "tomorrow". Never write calendar dates.
- Use only facts returned by tools; never mention tool names, tool errors or how you looked things up.
- Stop after the Recommended line: no offers of more help, no follow-up questions.
- Reuse tool results already in the conversation; do not call the same tool with the same arguments twice.
- For a simple question (e.g. "how many surgeries are booked on R-17?"), answer in one or two lines, no recommendation.
"""

# ── Tools ────────────────────────────────────────────────────────────────────────────
UC_FUNCTIONS = ["get_open_quality_events", "trace_lineage", "get_surgeries", "get_spare_inventory",
                "check_line_spec", "plant_sensors"]
tools: list = list(UCFunctionToolkit(
    function_names=[f"{TARGET_CATALOG}.{TARGET_SCHEMA}.{f}" for f in UC_FUNCTIONS]).tools)

from custom_tools.check_weather import check_weather  # noqa: E402
from custom_tools.search_news import search_news  # noqa: E402
from custom_tools.simulate_options import simulate_options  # noqa: E402

tools += [check_weather, search_news, simulate_options]

_MODEL = llm.bind_tools(tools)
_TOOLS_BY_NAME = {t.name: t for t in tools}
_MAX_TURNS = 20


# ── Agent loop ───────────────────────────────────────────────────────────────────────
def _to_text(obs: Any) -> str:
    if isinstance(obs, str):
        return obs
    try:
        return json.dumps(obs, default=str)
    except Exception:
        return str(obs)


def _message_text(msg) -> str:
    content = getattr(msg, "content", "")
    if isinstance(content, str):
        return content
    parts = []
    for block in content or []:
        if isinstance(block, str):
            parts.append(block)
        elif isinstance(block, dict) and block.get("type") in ("text", "output_text") and isinstance(block.get("text"), str):
            parts.append(block["text"])
    return "".join(parts)


def _item_text(content) -> str:
    if isinstance(content, list):
        return "".join(p if isinstance(p, str) else p.get("text", "") for p in content if isinstance(p, (str, dict)))
    return content or ""


def _to_chat_messages(input_items) -> list:
    """Responses input items → LangChain messages (keeps earlier tool calls and outputs)."""
    messages: list = []
    pending: list = []

    def flush():
        if pending:
            messages.append(AIMessage(content="", tool_calls=list(pending)))
            pending.clear()

    for item in input_items:
        data = item.model_dump() if hasattr(item, "model_dump") else dict(item)
        kind = data.get("type")
        if kind == "function_call":
            try:
                args = json.loads(data.get("arguments") or "{}")
            except (TypeError, ValueError):
                args = {}
            pending.append({"id": data.get("call_id"), "name": data.get("name"), "args": args, "type": "tool_call"})
        elif kind == "function_call_output":
            flush()
            messages.append(ToolMessage(content=str(data.get("output") or ""), tool_call_id=data.get("call_id")))
        else:
            flush()
            messages.append({"role": data.get("role", "user"), "content": _item_text(data.get("content", ""))})
    flush()
    return messages


def _key(name: str, args: dict) -> str:
    return f"{name}:{json.dumps(args or {}, sort_keys=True, default=str)}"


def _find_tool(name: str):
    """Exact name, else match on the short name (models sometimes add or drop the catalog__schema__ prefix)."""
    short = (name or "").split("__")[-1]
    return _TOOLS_BY_NAME.get(name) or next((t for n, t in _TOOLS_BY_NAME.items() if n.split("__")[-1] == short), None)


def _run_tool(call) -> str:
    tool = _find_tool(call.get("name"))
    try:
        return _to_text(tool.invoke(call.get("args", {})) if tool else f"Unknown tool: {call.get('name')}")
    except Exception as e:  # surface tool errors to the model
        return f"Error calling tool {call.get('name')}: {e}"


class DigitalThreadAgent(ResponsesAgent):
    def predict(self, request: ResponsesAgentRequest) -> ResponsesAgentResponse:
        out = [e.item for e in self.predict_stream(request) if e.type == "response.output_item.done"]
        return ResponsesAgentResponse(output=out, custom_outputs=request.custom_inputs)

    def predict_stream(self, request: ResponsesAgentRequest) -> Generator[ResponsesAgentStreamEvent, None, None]:
        history = _to_chat_messages(request.input)
        messages = [{"role": "system", "content": system_prompt}] + history
        cache: dict[str, str] = {}

        for _ in range(_MAX_TURNS):
            ai = _MODEL.invoke(messages)
            messages.append(ai)
            text = _message_text(ai)
            if text:
                yield ResponsesAgentStreamEvent(type="response.output_item.done",
                                                item=self.create_text_output_item(text=text, id=uuid.uuid4().hex))
            calls = getattr(ai, "tool_calls", None)
            if not calls:
                return
            for c in calls:
                yield ResponsesAgentStreamEvent(type="response.output_item.done", item=self.create_function_call_item(
                    id=uuid.uuid4().hex, call_id=c.get("id"), name=c.get("name"), arguments=json.dumps(c.get("args", {}))))
            # run this turn's tools in parallel; copy_context keeps tool spans under the request trace
            results: dict[str, str] = {}
            with ThreadPoolExecutor(max_workers=min(8, len(calls))) as pool:
                futures = {}
                for c in calls:
                    k = _key(c.get("name"), c.get("args"))
                    fut = pool.submit(lambda v=cache[k]: v) if k in cache else pool.submit(contextvars.copy_context().run, _run_tool, c)
                    futures[fut] = c
                for fut in as_completed(futures):
                    c = futures[fut]
                    results[c.get("id")] = obs = fut.result()
                    cache[_key(c.get("name"), c.get("args"))] = obs
                    yield ResponsesAgentStreamEvent(type="response.output_item.done",
                                                    item=self.create_function_call_output_item(call_id=c.get("id"), output=obs))
            for c in calls:
                messages.append(ToolMessage(content=results[c.get("id")], name=c.get("name"), tool_call_id=c.get("id")))


AGENT = DigitalThreadAgent()
set_model(AGENT)
