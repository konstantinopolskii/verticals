"""The comment kit's changes to comments (`021_comment_kit.sql`): a person edits or deletes their own message, deleted
ones are left out of every read, voice records and their words, the agent's name, and a person's reply that reopens a
resolved thread. Real calls, real Postgres, no mocks — `tests/core/test_comments.py`'s own conventions.
"""

from __future__ import annotations

import psycopg
import pytest

from verticals.core import comment_edits, comment_voice, comments, docs, goals, trash
from verticals.core.errors import NotFound, ValidationError

OWNER = "kit-core"
OTHER_OWNER = "kit-other"


def _goal(conn: psycopg.Connection, *, owner: str = OWNER, title: str = "Subject"):
    return goals.create(conn, owner=owner, title=title, body="").goal


def _doc(conn: psycopg.Connection, *, owner: str = OWNER, path: str = "kit.md"):
    return docs.create(conn, owner=owner, path=path, title="Kit", body="").doc


def _voice(**overrides) -> dict:
    return {"id": comment_voice.new_voice_id(), "type": "audio/webm", "dur": 3.5, **overrides}


def _bodies(thread) -> list[str]:
    return [m.body for m in thread.messages]


# --- edit ----------------------------------------------------------------------------------------------


def test_edit_changes_a_persons_message_and_stamps_edited_at(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="first", author="human").thread
    reply = comments.add_message(db, owner=OWNER, thread_id=t.id, body="second", author="human").message
    assert reply.edited_at is None

    edited = comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=reply.id, body="second, fixed")
    assert (edited.id, edited.body) == (reply.id, "second, fixed")
    assert edited.edited_at is not None and edited.created_at == reply.created_at

    listed = comments.list_for_goal(db, owner=OWNER, goal_id=g.id)[0]
    assert _bodies(listed) == ["first", "second, fixed"]
    assert listed.messages[0].edited_at is None and listed.messages[1].edited_at == edited.edited_at

    # No message id names the thread's first message: the kit addresses a thread's opening words by the thread's id.
    first = comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=None, body="first, fixed")
    assert first.id == t.messages[0].id
    assert _bodies(comments.get_thread(db, owner=OWNER, thread_id=t.id)) == ["first, fixed", "second, fixed"]


def test_edit_refuses_an_agents_message_a_blank_body_and_what_is_not_there(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(
        db, owner=OWNER, goal_id=g.id, body="an agent's note", author="agent", agent_name="Claude"
    ).thread
    mine = comments.add_message(db, owner=OWNER, thread_id=t.id, body="mine", author="human").message

    with pytest.raises(ValidationError) as agent:
        comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=t.messages[0].id, body="rewritten")
    assert agent.value.detail["field"] == "author"
    with pytest.raises(ValidationError):
        comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=mine.id, body="   ")
    with pytest.raises(NotFound):
        comment_edits.edit_message(db, owner=OWNER, thread_id="ZZZZZZZZ", message_id=None, body="x")
    with pytest.raises(NotFound):
        comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id="ZZZZZZZZ", body="x")
    with pytest.raises(NotFound):
        comment_edits.edit_message(db, owner=OTHER_OWNER, thread_id=t.id, message_id=mine.id, body="x")

    assert _bodies(comments.get_thread(db, owner=OWNER, thread_id=t.id)) == ["an agent's note", "mine"]


# --- delete --------------------------------------------------------------------------------------------


def test_deleting_a_reply_hides_it_from_every_read_and_twice_is_fine(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="open question", author="human").thread
    reply = comments.add_message(db, owner=OWNER, thread_id=t.id, body="a reply", author="human").message

    gone = comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id=reply.id)
    assert (gone.message_id, gone.thread, gone.changed) == (reply.id, False, True)

    assert _bodies(comments.list_for_goal(db, owner=OWNER, goal_id=g.id)[0]) == ["open question"]
    assert _bodies(comments.get_thread(db, owner=OWNER, thread_id=t.id)) == ["open question"]
    worklist = {u.thread.id: u.thread for u in comments.list_unresolved(db, owner=OWNER)}
    assert _bodies(worklist[t.id]) == ["open question"]
    assert _bodies(comments.set_resolved(db, owner=OWNER, thread_id=t.id, resolved=False)) == ["open question"]

    again = comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id=reply.id)
    assert (again.thread, again.changed) == (False, False)
    with pytest.raises(NotFound):
        comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=reply.id, body="back")
    (rows,) = db.execute("SELECT count(*) FROM comment_messages WHERE thread_id = %s", (t.id,)).fetchone()
    assert rows == 2, "a delete hides the row, it never removes it"


def test_deleting_a_threads_first_message_deletes_the_thread_everywhere(db: psycopg.Connection) -> None:
    g = _goal(db)
    d = _doc(db)
    on_goal = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="on the goal", author="human").thread
    comments.add_message(db, owner=OWNER, thread_id=on_goal.id, body="an agent's answer", author="agent")
    on_doc = comments.create_thread(db, owner=OWNER, doc_id=d.id, body="on the doc", author="human").thread
    kept = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="stays", author="human").thread

    by_thread_id = comment_edits.delete_message(db, owner=OWNER, thread_id=on_goal.id, message_id=None)
    assert (by_thread_id.message_id, by_thread_id.thread, by_thread_id.changed) == (on_goal.messages[0].id, True, True)
    by_message_id = comment_edits.delete_message(
        db, owner=OWNER, thread_id=on_doc.id, message_id=on_doc.messages[0].id
    )
    assert by_message_id.thread is True

    assert [t.id for t in comments.list_for_goal(db, owner=OWNER, goal_id=g.id)] == [kept.id]
    assert comments.list_for_doc(db, owner=OWNER, doc_id=d.id) == ()
    assert [u.thread.id for u in comments.list_unresolved(db, owner=OWNER)] == [kept.id]
    for thread_id in (on_goal.id, on_doc.id):
        with pytest.raises(NotFound):
            comments.get_thread(db, owner=OWNER, thread_id=thread_id)
        with pytest.raises(NotFound):
            comments.set_resolved(db, owner=OWNER, thread_id=thread_id, resolved=True)
        with pytest.raises(NotFound):
            comments.add_message(db, owner=OWNER, thread_id=thread_id, body="too late", author="human")

    again = comment_edits.delete_message(db, owner=OWNER, thread_id=on_goal.id, message_id=None)
    assert (again.thread, again.changed) == (True, False)


def test_delete_refuses_an_agents_message_and_what_is_not_there(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="agent opened", author="agent").thread
    with pytest.raises(ValidationError) as agent:
        comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id=None)
    assert agent.value.detail["field"] == "author"
    with pytest.raises(NotFound):
        comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id="ZZZZZZZZ")
    with pytest.raises(NotFound):
        comment_edits.delete_message(db, owner=OWNER, thread_id="ZZZZZZZZ", message_id=None)
    with pytest.raises(NotFound):
        comment_edits.delete_message(db, owner=OTHER_OWNER, thread_id=t.id, message_id=None)
    assert _bodies(comments.get_thread(db, owner=OWNER, thread_id=t.id)) == ["agent opened"]


# --- voice ---------------------------------------------------------------------------------------------


def test_a_voice_record_starts_pending_with_an_empty_body(db: psycopg.Connection) -> None:
    g = _goal(db)
    v = _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=v).thread
    m = t.messages[0]
    assert m.body == ""
    assert (m.voice.id, m.voice.type, m.voice.dur, m.voice.state) == (v["id"], "audio/webm", 3.5, "pending")

    reply = comments.add_message(
        db, owner=OWNER, thread_id=t.id, body="", author="human", voice=_voice(type="audio/mp4", dur=1.25)
    ).message
    assert (reply.voice.type, reply.voice.dur, reply.voice.state) == ("audio/mp4", 1.25, "pending")
    listed = comments.list_for_goal(db, owner=OWNER, goal_id=g.id)[0]
    assert [msg.voice.id for msg in listed.messages] == [v["id"], reply.voice.id]
    assert comment_voice.record_type_of(db, owner=OWNER, voice_id=v["id"]) == "audio/webm"


def test_voice_rules_refuse_what_is_not_a_record(db: psycopg.Connection) -> None:
    g = _goal(db)
    with pytest.raises(ValidationError):  # only a voice message may be empty
        comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human")
    with pytest.raises(ValidationError):  # and never whitespace
        comments.create_thread(db, owner=OWNER, goal_id=g.id, body="  ", author="human", voice=_voice())
    for bad in (_voice(type="audio/flac"), _voice(id="v-too-short"), _voice(dur=-1), _voice(dur=float("nan")),
                _voice(dur=10 ** 9), {"id": comment_voice.new_voice_id()}):
        with pytest.raises(ValidationError):
            comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=bad)

    v = _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=v).thread
    with pytest.raises(ValidationError) as twice:  # one record, one message
        comments.add_message(db, owner=OWNER, thread_id=t.id, body="", author="human", voice=v)
    assert twice.value.detail["field"] == "voice"
    assert comment_voice.record_type("audio/webm;codecs=opus") == "audio/webm"


def test_voice_words_fill_only_an_empty_body_and_always_set_the_state(db: psycopg.Connection) -> None:
    g = _goal(db)
    va, vb, vc, vd = _voice(), _voice(), _voice(), _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=va).thread
    b = comments.add_message(db, owner=OWNER, thread_id=t.id, body="", author="human", voice=vb).message
    for v in (vc, vd):
        comments.add_message(db, owner=OWNER, thread_id=t.id, body="", author="human", voice=v)
    comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=b.id, body="typed over the record")

    comment_edits.set_voice_words(db, owner=OWNER, voice_id=va["id"], text="  hello there ", state="done")
    comment_edits.set_voice_words(db, owner=OWNER, voice_id=vb["id"], text="heard words", state="done")
    comment_edits.set_voice_words(db, owner=OWNER, voice_id=vc["id"], text="", state="empty")
    comment_edits.set_voice_words(db, owner=OWNER, voice_id=vd["id"], text="", state="failed")

    got = [(m.body, m.voice.state) for m in comments.get_thread(db, owner=OWNER, thread_id=t.id).messages]
    assert got == [("hello there", "done"), ("typed over the record", "done"), ("", "empty"), ("", "failed")]

    with pytest.raises(NotFound):
        comment_edits.set_voice_words(db, owner=OWNER, voice_id=comment_voice.new_voice_id(), text="x", state="done")
    with pytest.raises(NotFound):
        comment_edits.set_voice_words(db, owner=OTHER_OWNER, voice_id=va["id"], text="x", state="done")
    with pytest.raises(ValidationError):
        comment_edits.set_voice_words(db, owner=OWNER, voice_id=va["id"], text="x", state="pending")
    with pytest.raises(ValidationError):
        comment_edits.set_voice_words(db, owner=OWNER, voice_id=va["id"], text="  ", state="done")


def test_voice_words_longer_than_a_message_are_cut_with_an_ellipsis(db: psycopg.Connection) -> None:
    g = _goal(db)
    v = _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=v).thread
    words = "слово " * 4000  # two bytes a letter: well past the cap
    comment_edits.set_voice_words(db, owner=OWNER, voice_id=v["id"], text=words, state="done")
    body = comments.get_thread(db, owner=OWNER, thread_id=t.id).messages[0].body
    assert body.endswith("…") and len(body.encode("utf-8")) <= comments.MAX_MESSAGE_BODY_BYTES
    assert words.startswith(body[:-1])


def test_a_deleted_comments_record_is_not_served(db: psycopg.Connection) -> None:
    g = _goal(db)
    v = _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=v).thread
    with pytest.raises(NotFound):
        comment_voice.record_type_of(db, owner=OTHER_OWNER, voice_id=v["id"])
    with pytest.raises(NotFound):
        comment_voice.record_type_of(db, owner=OWNER, voice_id="../etc/passwd")
    comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id=None)
    with pytest.raises(NotFound):
        comment_voice.record_type_of(db, owner=OWNER, voice_id=v["id"])


# --- agent name, reopen, replay ------------------------------------------------------------------------


def test_agent_name_rides_an_agents_message_only(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(
        db, owner=OWNER, goal_id=g.id, body="from an agent", author="agent", agent_name=" Codex "
    ).thread
    reply = comments.add_message(db, owner=OWNER, thread_id=t.id, body="again", author="agent", agent_name="Claude")
    person = comments.add_message(db, owner=OWNER, thread_id=t.id, body="a person", author="human").message
    assert [m.agent_name for m in comments.get_thread(db, owner=OWNER, thread_id=t.id).messages] == [
        "Codex", "Claude", None,
    ]
    assert reply.message.agent_name == "Claude" and person.agent_name is None
    for bad in ({"author": "human", "agent_name": "Claude"}, {"author": "agent", "agent_name": "   "},
                {"author": "agent", "agent_name": "x" * (comments.MAX_AGENT_NAME_CHARS + 1)},
                {"author": "agent", "agent_name": "two\nlines"}):
        with pytest.raises(ValidationError):
            comments.add_message(db, owner=OWNER, thread_id=t.id, body="x", **bad)


def test_a_reply_reopens_a_resolved_thread_only_when_asked(db: psycopg.Connection) -> None:
    g = _goal(db)
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="done soon", author="human").thread
    comments.set_resolved(db, owner=OWNER, thread_id=t.id, resolved=True)
    comments.add_message(db, owner=OWNER, thread_id=t.id, body="noted", author="agent")
    assert comments.get_thread(db, owner=OWNER, thread_id=t.id).resolved_at is not None
    comments.add_message(db, owner=OWNER, thread_id=t.id, body="one more thing", author="human", reopen=True)
    assert comments.get_thread(db, owner=OWNER, thread_id=t.id).resolved_at is None


def test_replay_brings_back_the_agent_name_and_the_record(db: psycopg.Connection) -> None:
    g = _goal(db)
    first = comments.create_thread(
        db, owner=OWNER, goal_id=g.id, body="once", author="agent", agent_name="Codex", client_token="kit-replay-1"
    )
    again = comments.create_thread(
        db, owner=OWNER, goal_id=g.id, body="once", author="agent", agent_name="Codex", client_token="kit-replay-1"
    )
    assert again.replayed is True and again.thread.messages[0].agent_name == "Codex"
    assert again.thread.id == first.thread.id

    v = _voice()
    said = comments.add_message(
        db, owner=OWNER, thread_id=first.thread.id, body="", author="human", voice=v, client_token="kit-replay-2"
    )
    repeat = comments.add_message(
        db, owner=OWNER, thread_id=first.thread.id, body="", author="human", voice=v, client_token="kit-replay-2"
    )
    assert repeat.replayed is True and repeat.message.voice == said.message.voice


# --- the trash ---------------------------------------------------------------------------------------------


def test_a_goal_back_from_the_trash_brings_its_comments_as_the_kit_left_them(db: psycopg.Connection) -> None:
    """`core/trash.py` copies comment rows whole (`to_jsonb`) and puts them back by the table's own row type, so the
    kit's columns ride along: an edit, a deleted reply, a deleted thread, an agent's name and a voice record."""
    g = _goal(db)
    v = _voice()
    t = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="", author="human", voice=v).thread
    comment_edits.set_voice_words(db, owner=OWNER, voice_id=v["id"], text="spoken", state="done")
    typed = comments.add_message(db, owner=OWNER, thread_id=t.id, body="typed", author="human").message
    comment_edits.edit_message(db, owner=OWNER, thread_id=t.id, message_id=typed.id, body="typed, fixed")
    slip = comments.add_message(db, owner=OWNER, thread_id=t.id, body="a slip", author="human").message
    comment_edits.delete_message(db, owner=OWNER, thread_id=t.id, message_id=slip.id)
    comments.add_message(db, owner=OWNER, thread_id=t.id, body="an answer", author="agent", agent_name="Claude")
    taken = comments.create_thread(db, owner=OWNER, goal_id=g.id, body="taken back", author="human").thread
    comment_edits.delete_message(db, owner=OWNER, thread_id=taken.id, message_id=None)

    def rows() -> list:
        return db.execute(
            "SELECT to_jsonb(m) FROM comment_messages m WHERE owner = %s AND thread_id = ANY(%s) ORDER BY created_at, id",
            (OWNER, [t.id, taken.id]),
        ).fetchall()

    shown, kept = comments.list_for_goal(db, owner=OWNER, goal_id=g.id), rows()
    assert [m.body for m in shown[0].messages] == ["spoken", "typed, fixed", "an answer"] and len(shown) == 1

    assert goals.delete(db, owner=OWNER, id=g.id) == 1
    assert rows() == []
    trash.restore(db, owner=OWNER, id=g.id)
    assert comments.list_for_goal(db, owner=OWNER, goal_id=g.id) == shown
    assert rows() == kept
    assert comment_voice.record_type_of(db, owner=OWNER, voice_id=v["id"]) == "audio/webm"
