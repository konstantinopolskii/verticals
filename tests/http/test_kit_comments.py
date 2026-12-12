"""The comment kit's comment routes (`verticals/api/routes_kit.py`) end to end: a real uvicorn subprocess, real TCP
sockets, no mocks (`tests/http/conftest.py`). Every shape is asserted whole, because the widget (`kk-comments.js` in
server mode) reads these field names as they are: a thread's first comment carries the thread's id, a reply
`<thread id>.<message id>`, and `created` is one fixed-length UTC string, which the widget sorts by comparing strings.

An agent's reply is written the way an agent writes one, through `core/comments.py` with `author='agent'` (the MCP
server's own call), straight on the server's database: the kit itself only ever writes a person's words.
"""

from __future__ import annotations

import re

import httpx
import psycopg

from tests.http.conftest import TEST_OWNER, Server
from verticals.core import comments as core_comments

ISO_UTC = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$")


def _goal(client: httpx.Client, title: str = "Commented in the kit") -> str:
    resp = client.post("/api/goals", json={"title": title})
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


def _doc(client: httpx.Client, path: str = "kit/commented.md") -> str:
    resp = client.post("/api/docs", json={"path": path, "title": "Kit", "body": ""})
    assert resp.status_code == 201, resp.text
    return resp.json()["id"]


def _post(client: httpx.Client, page: str, text: str, **fields: object) -> httpx.Response:
    """What the widget sends for a written comment: `{page, anchor, quote, text, kind, team, parent}`."""
    body = {"page": page, "anchor": "page", "quote": None, "text": text, "kind": "data", "team": False, "parent": None}
    return client.post("/api/kit/comments", json={**body, **fields})


def _list(client: httpx.Client, page: str) -> list[dict]:
    resp = client.get("/api/kit/comments", params={"page": page})
    assert resp.status_code == 200, resp.text
    return resp.json()["comments"]


def _agent_reply(server: Server, thread_id: str, body: str, agent_name: str | None) -> None:
    with psycopg.connect(server.dsn, autocommit=True) as conn:
        core_comments.add_message(
            conn, owner=TEST_OWNER, thread_id=thread_id, body=body, author="agent", agent_name=agent_name
        )


def _without_times(comment: dict) -> dict:
    assert ISO_UTC.match(comment["created"]), comment["created"]
    return {k: v for k, v in comment.items() if k not in ("created", "edited")}


# --- shapes ----------------------------------------------------------------------------------------------


def test_a_thread_and_its_reply_come_back_in_the_widgets_shape(client: httpx.Client) -> None:
    page = f"goal/{_goal(client)}"
    made = _post(client, page, "about these words", quote="these words", prefix="about ", suffix=" here")
    assert made.status_code == 201, made.text
    assert made.json()["ok"] is True
    thread = made.json()["comment"]
    tid = thread["id"]
    assert _without_times(thread) == {
        "id": tid, "parent": None, "anchor": "page", "quote": "these words", "prefix": "about ", "suffix": " here",
        "text": "about these words", "kind": "data", "who": "You", "side": "team", "team": False, "state": "open",
    }
    assert thread["edited"] is None and "voice" not in thread

    replied = _post(client, page, "and a reply", parent=tid, team=True)
    assert replied.status_code == 201, replied.text
    reply = replied.json()["comment"]
    assert reply["id"].startswith(f"{tid}.") and len(reply["id"]) > len(tid) + 1
    assert _without_times(reply) == {
        "id": reply["id"], "parent": tid, "anchor": "page", "quote": None, "prefix": "", "suffix": "",
        "text": "and a reply", "kind": "data", "who": "You", "side": "team", "team": False, "state": "open",
    }

    whole = _post(client, page, "on the whole card", quote="").json()["comment"]
    assert (whole["quote"], whole["prefix"], whole["suffix"], whole["parent"]) == (None, "", "", None)

    listed = _list(client, page)
    assert listed == [thread, reply, whole]
    assert len({len(c["created"]) for c in listed}) == 1
    assert sorted(listed, key=lambda c: c["created"]) == listed

    doc_page = f"doc/{_doc(client)}"
    on_doc = _post(client, doc_page, "on a document").json()["comment"]
    assert _list(client, doc_page) == [on_doc]
    assert all(c["id"] != on_doc["id"] for c in _list(client, page))


def test_an_agents_reply_names_its_agent(client: httpx.Client, server: Server) -> None:
    page = f"goal/{_goal(client)}"
    tid = _post(client, page, "a question for an agent").json()["comment"]["id"]
    _agent_reply(server, tid, "an answer", "Claude")
    _agent_reply(server, tid, "an answer from before names were kept", None)

    _, named, unnamed = _list(client, page)
    assert (named["who"], named["side"], named["parent"], named["text"]) == ("Claude", "agent", tid, "an answer")
    assert (unnamed["who"], unnamed["side"]) == ("Agent", "agent")

    board = client.get(f"/api/goals/{page.split('/')[1]}/comments").json()["threads"][0]["messages"]
    assert [(m["author"], m["agent_name"]) for m in board] == [("human", None), ("agent", "Claude"), ("agent", None)]


# --- refusals --------------------------------------------------------------------------------------------


def test_refusals_are_never_a_200(client: httpx.Client) -> None:
    gid = _goal(client)
    page = f"goal/{gid}"
    tid = _post(client, page, "first").json()["comment"]["id"]
    other_tid = _post(client, f"goal/{_goal(client, 'Another card')}", "elsewhere").json()["comment"]["id"]

    for bad_page in ("goal", f"goal/{gid}/extra", f"task/{gid}", "goal/", ""):
        assert client.get("/api/kit/comments", params={"page": bad_page}).status_code == 422, bad_page
        assert _post(client, bad_page, "x").status_code == 422, bad_page
    assert client.get("/api/kit/comments").status_code == 422
    assert client.get("/api/kit/comments", params={"page": "goal/ZZZZZZZZ"}).status_code == 404
    assert client.get("/api/kit/comments", params={"page": "doc/ZZZZZZZZ"}).status_code == 404
    assert _post(client, "goal/ZZZZZZZZ", "x").status_code == 404

    assert _post(client, page, "   ").status_code == 422
    assert _post(client, page, "x", author="agent").status_code == 422  # the transport decides who wrote it
    assert _post(client, page, "a reply under another card", parent=other_tid).status_code == 404
    assert _post(client, page, "a reply to nothing", parent="ZZZZZZZZ").status_code == 404
    assert client.post("/api/kit/comments", json={"page": page}).status_code == 422

    for verb in ("done", "reopen", "delete"):
        assert client.post(f"/api/kit/comments/ZZZZZZZZ/{verb}").status_code == 404, verb
    assert client.post("/api/kit/comments/ZZZZZZZZ/edit", json={"text": "x"}).status_code == 404
    for bad_id in (f"{tid}.", f"{tid}.ZZZZZZZZ"):
        assert client.post(f"/api/kit/comments/{bad_id}/edit", json={"text": "x"}).status_code == 404, bad_id
        assert client.post(f"/api/kit/comments/{bad_id}/delete").status_code == 404, bad_id
    assert client.post(f"/api/kit/comments/{tid}/edit", json={"text": " "}).status_code == 422
    assert client.post(f"/api/kit/comments/{tid}/edit", json={}).status_code == 422

    assert [c["text"] for c in _list(client, page)] == ["first"]


def test_kit_routes_require_the_bearer_token(server: Server) -> None:
    with httpx.Client(base_url=server.base_url, timeout=10.0) as raw:
        answers = [
            raw.get("/api/kit/comments", params={"page": "goal/ZZZZZZZZ"}),
            raw.post("/api/kit/comments", json={"page": "goal/ZZZZZZZZ", "text": "x"}),
            raw.post("/api/kit/comments/ZZZZZZZZ/done"),
            raw.post("/api/kit/comments/ZZZZZZZZ/reopen"),
            raw.post("/api/kit/comments/ZZZZZZZZ/edit", json={"text": "x"}),
            raw.post("/api/kit/comments/ZZZZZZZZ/delete"),
            raw.get("/api/kit/voice"),
            raw.post("/api/kit/voice", params={"page": "goal/ZZZZZZZZ"}, content=b"x",
                     headers={"Content-Type": "audio/webm"}),
            raw.post("/api/kit/voice/live", params={"page": "goal/ZZZZZZZZ"}, content=b"x",
                     headers={"Content-Type": "audio/wav"}),
            raw.get("/api/kit/voice/v" + "A" * 22),
        ]
    assert [a.status_code for a in answers] == [401] * len(answers)


# --- done, reopen, edit, delete -------------------------------------------------------------------------------


def test_done_and_reopen_and_a_reply_reopens(client: httpx.Client) -> None:
    page = f"goal/{_goal(client)}"
    tid = _post(client, page, "to be closed").json()["comment"]["id"]
    _post(client, page, "a reply", parent=tid)

    assert client.post(f"/api/kit/comments/{tid}/done").json() == {"ok": True}
    assert [c["state"] for c in _list(client, page)] == ["done", "done"]
    assert client.post(f"/api/kit/comments/{tid}/reopen").json() == {"ok": True}
    assert [c["state"] for c in _list(client, page)] == ["open", "open"]

    client.post(f"/api/kit/comments/{tid}/done")
    reopened = _post(client, page, "one more thing", parent=tid).json()["comment"]
    assert reopened["state"] == "open"
    assert [c["state"] for c in _list(client, page)] == ["open", "open", "open"]


def test_a_person_edits_and_deletes_only_their_own_words(client: httpx.Client, server: Server) -> None:
    gid = _goal(client)
    page = f"goal/{gid}"
    tid = _post(client, page, "first words", quote="words", prefix="", suffix="").json()["comment"]["id"]
    reply_id = _post(client, page, "a reply", parent=tid).json()["comment"]["id"]
    _agent_reply(server, tid, "an agent's answer", "Codex")
    agent_id = _list(client, page)[2]["id"]

    edited = client.post(f"/api/kit/comments/{tid}/edit", json={"text": "first words, fixed"})
    assert edited.status_code == 200, edited.text
    first = edited.json()["comment"]
    assert edited.json()["ok"] is True
    assert (first["id"], first["text"], first["quote"], first["parent"]) == (tid, "first words, fixed", "words", None)
    assert ISO_UTC.match(first["edited"]), first["edited"]
    second = client.post(f"/api/kit/comments/{reply_id}/edit", json={"text": "a reply, fixed"}).json()["comment"]
    assert (second["id"], second["text"], second["parent"]) == (reply_id, "a reply, fixed", tid)

    assert client.post(f"/api/kit/comments/{agent_id}/edit", json={"text": "rewritten"}).status_code == 422
    assert client.post(f"/api/kit/comments/{agent_id}/delete").status_code == 422

    assert client.post(f"/api/kit/comments/{reply_id}/delete").json() == {"ok": True}
    assert client.post(f"/api/kit/comments/{reply_id}/delete").json() == {"ok": True}  # twice is fine
    assert client.post(f"/api/kit/comments/{reply_id}/edit", json={"text": "back"}).status_code == 404
    assert [c["id"] for c in _list(client, page)] == [tid, agent_id]
    board = client.get(f"/api/goals/{gid}/comments").json()["threads"][0]["messages"]
    assert [m["body"] for m in board] == ["first words, fixed", "an agent's answer"]
    assert board[0]["edited_at"] is not None and board[1]["edited_at"] is None

    kept = _post(client, page, "a second thread").json()["comment"]["id"]
    assert client.post(f"/api/kit/comments/{tid}/delete").json() == {"ok": True}  # its first: the whole thread
    assert [c["id"] for c in _list(client, page)] == [kept]
    assert [t["id"] for t in client.get(f"/api/goals/{gid}/comments").json()["threads"]] == [kept]
    assert client.post(f"/api/kit/comments/{tid}/done").status_code == 404
    assert client.post(f"/api/kit/comments/{tid}/edit", json={"text": "x"}).status_code == 404
    assert _post(client, page, "a reply to a deleted thread", parent=tid).status_code == 404
    assert client.post(f"/api/kit/comments/{tid}/delete").json() == {"ok": True}
