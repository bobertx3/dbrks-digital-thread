"""
Shared core for the two Digital Thread agents (LangChain tool-calling loop, served as an MLflow ResponsesAgent).

Each agent (supply_chain_agent.py, quality_agent.py) brings its own Unity AI Gateway model service, system
prompt and tool list. The LLM is called through the OpenAI-compatible /ai-gateway/mlflow/v1 endpoint; UC
functions run on the SQL warehouse. No LangGraph.
"""
from __future__ import annotations

import contextvars
import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any, Generator

import mlflow
from unitycatalog.ai.core.base import set_uc_function_client
from unitycatalog.ai.core.databricks import DatabricksFunctionClient
from unitycatalog.ai.langchain.toolkit import UCFunctionToolkit
from langchain_core.messages import AIMessage, ToolMessage
from mlflow.pyfunc import ResponsesAgent
from mlflow.types.responses import ResponsesAgentRequest, ResponsesAgentResponse, ResponsesAgentStreamEvent

TARGET_CATALOG = os.environ.get("TARGET_CATALOG", "bldemos")
TARGET_SCHEMA = os.environ.get("TARGET_SCHEMA", "medtech_digital_thread")
AI_GATEWAY_MODEL = os.environ.get("AI_GATEWAY_MODEL")  # catalog.schema.service; each agent sets its default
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


def create_llm(model: str, **llm_kwargs):
    from langchain_openai import ChatOpenAI

    sync_client, async_client = _http_clients()
    return ChatOpenAI(
        model=model,
        base_url=AI_GATEWAY_BASE_URL or f"{_host()}/ai-gateway/mlflow/v1",
        api_key="databricks-oauth",  # replaced per request by the auth hook above
        http_client=sync_client,
        http_async_client=async_client,
        **llm_kwargs,
    )


# ── Web search: the managed system.ai.web_search MCP service (Unity AI Gateway) ──────────
def make_web_search_tool():
    """LangChain tool that calls the `web_search` tool on the system.ai.web_search MCP service."""
    import httpx
    from langchain_core.tools import StructuredTool

    ws = _workspace_client()
    url = f"{_host()}/ai-gateway/mcp-services/system.ai.web_search"

    def web_search(query: str) -> str:
        """Search the public web (Databricks managed web search, with citations). Use for live freight,
        shipping-lane or supplier news, e.g. "Asia to US ocean freight Cape of Good Hope delays"."""
        headers: dict = {}
        res = ws.config.authenticate()
        headers = res if isinstance(res, dict) else headers
        if callable(res):
            res(headers)
        body = {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "web_search", "arguments": {"query": query}}}
        r = httpx.post(url, json=body, headers={**headers, "Accept": "application/json, text/event-stream"}, timeout=60)
        r.raise_for_status()
        out = r.json()
        if "error" in out:
            return f"Web search unavailable: {out['error'].get('message')}"
        text = "".join(c.get("text", "") for c in out["result"].get("content", []) if c.get("type") == "text")
        return text[:2500]

    return StructuredTool.from_function(web_search, name="web_search")


# ── How every answer reads (an executive reads it aloud) ─────────────────────────────
ANSWER_RULES = """
HOW TO ANSWER (an executive reads this aloud — keep it short)
- At most 90 words in total. No headings, no sub-bullets, no tables.
- Line 1: one plain sentence with the insight.
- Then at most 3 bullets, each under 18 words, each with one number from a tool.
- Last line: "Recommended: <action> — <cost>. Needs approval from <role>."
- Plain words; spell out an acronym the first time ("distribution center (DC)").
- Time is relative: "in 3 days", "2 days ago", "tomorrow". Never write calendar dates.
- Use only facts returned by tools; never mention tool names, tool errors or how you looked things up.
- Stop after the Recommended line: no offers of more help, no follow-up questions.
- Reuse tool results already in the conversation; do not call the same tool with the same arguments twice.
- For a simple question, answer in one or two lines, no recommendation.
- If the question is about the other product, say in one line that the other agent handles it.

FOLLOW-UP QUESTIONS (asked after your recommendation, while it waits for approval)
- Answer only that question: at most 60 words, one sentence, then at most 2 bullets with numbers.
- Use the tool results already in the conversation; call a tool only for a fact you don't have yet.
- You explain and compare; you cannot change the plan. If asked to change it, say what would differ
  and that the approver can reject the plan and run the agent again.
- No "Recommended" line and no restating the full recommendation.
"""

THREAD = """One governed digital thread in Unity Catalog connects five stages for every product:
Supply → Manufacturing → Distribution → Clinical → Quality. You find problems early and propose a fix.
A person approves every action; you never act on your own."""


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


class ThreadAgent(ResponsesAgent):
    """A LangChain tool-calling loop over one LLM service, one prompt and one tool list."""

    def __init__(self, system_prompt: str, uc_functions: list[str], custom_tools: list, default_service: str,
                 llm_kwargs: dict | None = None):
        super().__init__()
        self.system_prompt = system_prompt
        self.uc_functions = uc_functions
        self.model_name = AI_GATEWAY_MODEL or f"{TARGET_CATALOG}.{TARGET_SCHEMA}.{default_service}"
        self.tools = list(UCFunctionToolkit(
            function_names=[f"{TARGET_CATALOG}.{TARGET_SCHEMA}.{f}" for f in uc_functions]).tools) + list(custom_tools)
        self.tools_by_name = {t.name: t for t in self.tools}
        self.model = create_llm(self.model_name, **(llm_kwargs or {})).bind_tools(self.tools)

    def _find_tool(self, name: str):
        """Exact name, else match on the short name (models sometimes add or drop the catalog__schema__ prefix)."""
        short = (name or "").split("__")[-1]
        return self.tools_by_name.get(name) or next((t for n, t in self.tools_by_name.items() if n.split("__")[-1] == short), None)

    def _run_tool(self, call) -> str:
        tool = self._find_tool(call.get("name"))
        try:
            return _to_text(tool.invoke(call.get("args", {})) if tool else f"Unknown tool: {call.get('name')}")
        except Exception as e:  # surface tool errors to the model
            return f"Error calling tool {call.get('name')}: {e}"

    def predict(self, request: ResponsesAgentRequest) -> ResponsesAgentResponse:
        out = [e.item for e in self.predict_stream(request) if e.type == "response.output_item.done"]
        return ResponsesAgentResponse(output=out, custom_outputs=request.custom_inputs)

    def predict_stream(self, request: ResponsesAgentRequest) -> Generator[ResponsesAgentStreamEvent, None, None]:
        history = _to_chat_messages(request.input)
        # Some models (Gemini) accept only one system prompt: fold any system messages in the input into ours.
        extra = [m["content"] for m in history if isinstance(m, dict) and m.get("role") == "system"]
        history = [m for m in history if not (isinstance(m, dict) and m.get("role") == "system")]
        messages = [{"role": "system", "content": "\n\n".join([self.system_prompt, *extra])}] + history
        cache: dict[str, str] = {}

        for _ in range(20):
            # stream the model's words as it writes them; tool calls arrive in the same chunks
            item_id = uuid.uuid4().hex
            ai = None
            for chunk in self.model.stream(messages):
                ai = chunk if ai is None else ai + chunk
                delta = _message_text(chunk)
                if delta:
                    yield ResponsesAgentStreamEvent(**self.create_text_delta(delta=delta, item_id=item_id))
            for _retry in range(2):  # reasoning models sometimes return only reasoning: ask again
                if ai is not None and (_message_text(ai) or getattr(ai, "tool_calls", None)):
                    break
                ai = self.model.invoke(messages)
            messages.append(ai)
            text = _message_text(ai)
            if text:
                yield ResponsesAgentStreamEvent(type="response.output_item.done",
                                                item=self.create_text_output_item(text=text, id=item_id))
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
                    fut = pool.submit(lambda v=cache[k]: v) if k in cache else pool.submit(contextvars.copy_context().run, self._run_tool, c)
                    futures[fut] = c
                for fut in as_completed(futures):
                    c = futures[fut]
                    results[c.get("id")] = obs = fut.result()
                    cache[_key(c.get("name"), c.get("args"))] = obs
                    yield ResponsesAgentStreamEvent(type="response.output_item.done",
                                                    item=self.create_function_call_output_item(call_id=c.get("id"), output=obs))
            for c in calls:
                messages.append(ToolMessage(content=results[c.get("id")], name=c.get("name"), tool_call_id=c.get("id")))

