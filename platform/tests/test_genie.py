"""Workspace: the Genie space answers the demo questions correctly (checks the SQL result, not just the prose)."""
import pytest

from conftest import GENIE_SPACE_ID

CASES = [
    ("Which robots carry a recalled part, and in which arm?", ["R-17", "Arm 3"]),
    ("How many surgeries are booked on robots with a recalled part in the next 2 weeks?", ["38"]),
    ("Where are VX-40 spare motors, and how fast can each reach Chicago?", ["Campinas", "2"]),
    ("Which suture lots are out of spec, and which resin lot were they made from?", ["Lot-891", "Lot-318"]),
    ("How many hours was resin storage humidity above 40% in the last 3 days?", ["9"]),
    ("Surgeries booked on Robot R-17 by day", ["3", "5"]),  # first day in 3 days, 5 surgeries
    ("Which Bottava shipments are in transit, and when do they arrive?", ["SH-9002", "35"]),
    ("Where is Lot-891 scheduled to ship?", ["SH-9001", "Memphis DC"]),
    ("Which Threadafix quality events are open?", ["QE-2042", "QE-2043"]),
]


@pytest.fixture(scope="module")
def ask(ws):
    def run(question: str):
        msg = ws.genie.start_conversation_and_wait(GENIE_SPACE_ID, question)
        assert str(msg.status).endswith("COMPLETED"), msg.status
        text, cells, sql = "", [], ""
        for a in msg.attachments or []:
            if a.text:
                text += a.text.content or ""
            if a.query:
                sql = a.query.query
                res = ws.genie.get_message_attachment_query_result(GENIE_SPACE_ID, msg.conversation_id, msg.message_id, a.attachment_id)
                for row in res.statement_response.result.data_array or []:
                    cells += [str(c) for c in row]
        return text, cells, sql
    return run


@pytest.mark.parametrize("question,expected", CASES, ids=[c[0][:50] for c in CASES])
def test_genie_answer(ask, question, expected):
    text, cells, sql = ask(question)
    assert sql, "Genie did not run a query"
    for value in expected:
        assert any(value == c or value in c for c in cells), f"{value!r} not in result {cells[:20]}"
