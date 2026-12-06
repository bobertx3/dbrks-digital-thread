"""The app's canned Ask Genie answers match the live Genie space.

Offline: the app asks the same questions, in the same order, with the same SQL as the Genie space's
example SQL (platform/src/genie/build_genie_space.py → DEMO), and the space lists them all.
Workspace: running that SQL on the deployed tables returns exactly the rows the app shows.
"""
import contextlib
import importlib.util
import io
import json
import re
from pathlib import Path

import pytest

from conftest import ROOT

APP_DATA = ROOT.parent / "app" / "src" / "medtech" / "data.ts"
SPACE_JSON = ROOT / "src" / "genie" / "medtech_digital_thread.geniespace.json"
APP_PRODUCT = {"bottava": "GENIE_BOTTOVA", "threadafix": "GENIE_THREADAFIX"}  # app ids spell Bottava "bottova"


def _builder():
    spec = importlib.util.spec_from_file_location("build_genie_space", ROOT / "src" / "genie" / "build_genie_space.py")
    mod = importlib.util.module_from_spec(spec)
    with contextlib.redirect_stdout(io.StringIO()):
        spec.loader.exec_module(mod)
    return mod


B = _builder()


def _app_answers(const: str) -> list[dict]:
    ts = APP_DATA.read_text()
    block = re.search(rf"const {const}: GenieAnswer\[\] = \[(.*?)\n\]", ts, re.S).group(1)
    out = []
    for item in re.findall(r"\n  \{(.*?)\n  \},", block, re.S):
        q = re.search(r"\n    q: '((?:[^'\\]|\\.)*)'", item).group(1).replace("\\'", "'")
        sql = re.search(r"\n    sql: `(.*?)`,", item, re.S).group(1).replace("${FQ}", B.FQ)
        rows = json.loads(re.search(r"\n    rows: (\[.*\]),\s*$", item, re.S).group(1))
        out.append({"q": q, "sql": sql, "rows": rows})
    return out


CASES = [(p, i) for p in B.DEMO for i in range(len(B.DEMO[p]))]


@pytest.mark.parametrize("product", list(B.DEMO))
def test_app_asks_the_genie_space_questions(product):
    app = _app_answers(APP_PRODUCT[product])
    assert [a["q"] for a in app] == [q for q, _ in B.DEMO[product]]
    assert [a["sql"] for a in app] == [s for _, s in B.DEMO[product]]


def test_space_has_every_app_question_as_sample_and_example():
    space = json.loads(SPACE_JSON.read_text())
    samples = {q for s in space["config"]["sample_questions"] for q in s["question"]}
    examples = {e["question"][0]: e["sql"][0] for e in space["instructions"]["example_question_sqls"]}
    for qs in B.DEMO.values():
        for q, sql in qs:
            assert q in samples and examples.get(q) == sql, q


@pytest.mark.parametrize("product,i", CASES, ids=[f"{p}-{i}" for p, i in CASES])
def test_app_rows_match_live_tables(query, product, i):
    q, sql = B.DEMO[product][i]
    app = _app_answers(APP_PRODUCT[product])[i]
    assert query(sql) == app["rows"], f"{q}: app shows {app['rows']}"
