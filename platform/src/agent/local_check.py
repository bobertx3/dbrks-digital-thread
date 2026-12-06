"""
Run an agent locally against the real workspace (gateway, UC functions, web search) before deploying.
Reports tool calls, per-step and total latency, and the same answer checks as tests/test_agent_endpoint.py.

    cd platform
    DATABRICKS_CONFIG_PROFILE=DEFAULT uv run --no-project --with-requirements src/agent/requirements-local.txt \
        python src/agent/local_check.py [supply_chain_agent|quality_agent]
"""
import importlib
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
os.environ.setdefault("WAREHOUSE_ID", "c7a42574bb619744")
os.environ.setdefault("MLFLOW_TRACKING_URI", "databricks")

sys.path.insert(0, str(Path(__file__).parents[2] / "tests"))
from test_agent_endpoint import CALENDAR, CASES, TOOL_NAMES  # noqa: E402

MODULES = {"supply_chain": "supply_chain_agent", "quality": "quality_agent"}


def run(agent_key: str) -> bool:
    t = time.time()
    mod = importlib.import_module(MODULES[agent_key])
    print(f"\n=== {MODULES[agent_key]} · {mod.AGENT.model_name} · loaded in {time.time() - t:.1f}s")
    from mlflow.types.responses import ResponsesAgentRequest

    ok = True
    for agent, question, must, must_not, max_s, max_tools in CASES:
        if agent != agent_key:
            continue
        t0, last, calls, answer, first_word = time.time(), time.time(), [], "", None
        for ev in mod.AGENT.predict_stream(ResponsesAgentRequest(input=[{"role": "user", "content": question}])):
            now = time.time()
            if ev.type == "response.output_text.delta":
                first_word = first_word or now - t0
                continue
            item = ev.item if isinstance(ev.item, dict) else ev.item.model_dump()
            if item["type"] == "function_call":
                calls.append(item["name"].split("__")[-1])
                print(f"  +{now - t0:5.1f}s  call   {calls[-1]}({item.get('arguments')})")
            elif item["type"] == "function_call_output":
                out = item.get("output", "")
                print(f"  +{now - t0:5.1f}s  result {len(out)} chars{'  ⚠ ' + out[:120] if out.startswith(('Error', 'Unknown', 'Web search unavailable')) else ''}")
            elif item["type"] == "message":
                answer = "".join(c.get("text", "") for c in item["content"])
            last = now
        secs = time.time() - t0
        problems = [f"missing {f!r}" for f in must if f.lower() not in answer.lower()]
        problems += [f"unexpected {f!r}" for f in must_not if f.lower() in answer.lower()]
        if len(answer.split()) > 130: problems.append(f"{len(answer.split())} words")
        if CALENDAR.search(answer): problems.append("calendar date")
        if TOOL_NAMES.search(answer): problems.append("tool name in answer")
        if len(calls) > max_tools: problems.append(f"{len(calls)} tool calls > {max_tools}")
        if secs > max_s: problems.append(f"{secs:.0f}s > {max_s}s")
        print(f"\n  Q: {question}\n  {answer}\n  → {secs:.1f}s (first words at {first_word or 0:.1f}s), {len(calls)} tool calls: {'PASS' if not problems else 'FAIL ' + '; '.join(problems)}")
        ok &= not problems
    return ok


if __name__ == "__main__":
    keys = [k for k, m in MODULES.items() if len(sys.argv) < 2 or m in sys.argv[1:] or k in sys.argv[1:]]
    results = [run(k) for k in keys]
    sys.exit(0 if all(results) else 1)
