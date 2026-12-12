"""A comment changed after it was written (`021_comment_kit.sql`): a person edits or deletes their own message, and a
voice record's words arrive. `core/comments.py` writes messages and reads them; this module only changes them, so the
two stay under the module cap together.

**Only a person's own words.** `edit_message` and `delete_message` refuse an agent's message (`ValidationError`): the
comment kit is the person's pen, and an agent's reply stays as the agent wrote it — the same line `author` draws,
where the transport, never the caller, decides who wrote what.

**A delete hides, never removes.** `deleted_at` takes a message out of every read and the row stays. Deleting a thread's
first message deletes the whole thread, as the kit does: without its opening words a thread is replies to nothing. A
second delete of the same message is a no-op, not an error, because the kit may send one twice on a bad connection.

**Words come to an empty body only.** `set_voice_words` fills a voice message's body only while it is still '': a person
who wrote over the record meanwhile keeps their own words, and the record's state moves on either way. Words longer than
a message may be (`MAX_MESSAGE_BODY_BYTES`) are cut there and end in '…': a record is longer than the message it sits in
only when someone talked for minutes, and its sound stays whole beside it.

IR-02: every function takes an open connection and never commits; `owner` is keyword-only with no default.
"""

from __future__ import annotations

from dataclasses import dataclass

import psycopg

from verticals.core import comment_voice
from verticals.core.comments import MAX_MESSAGE_BODY_BYTES, MESSAGE_COLUMNS, message_from_row, validate_message_body
from verticals.core.errors import NotFound, ValidationError
from verticals.core.field_rules import require_str, validate_owner
from verticals.models import CommentMessage

_ELLIPSIS = "…"

# The message, its thread's state, and whether it is the thread's first message (deleted ones counted: a thread whose
# first message is deleted is deleted itself, so for a live thread the first of all is the first one shown).
_FIND_SQL = """
    SELECT m.id, m.author, m.deleted_at, t.deleted_at,
           m.id = (SELECT f.id FROM comment_messages f
                    WHERE f.owner = m.owner AND f.thread_id = m.thread_id
                    ORDER BY f.created_at, f.id LIMIT 1) AS first
      FROM comment_messages m
      JOIN comment_threads t ON t.id = m.thread_id AND t.owner = m.owner
     WHERE m.owner = %(owner)s AND m.thread_id = %(thread_id)s
       AND m.id = coalesce(%(message_id)s, (SELECT f.id FROM comment_messages f
                                             WHERE f.owner = %(owner)s AND f.thread_id = %(thread_id)s
                                             ORDER BY f.created_at, f.id LIMIT 1))
       FOR UPDATE OF m, t
"""


@dataclass(frozen=True)
class _Found:
    id: str
    author: str
    deleted: bool
    first: bool


def _find(conn: psycopg.Connection, *, owner: str, thread_id: str, message_id: str | None) -> _Found:
    """The message `message_id` names in `thread_id`, or the thread's first when it is `None` (the kit names a thread's
    opening comment by the thread's own id), locked with its thread. `NotFound` when there is none for this owner."""
    row = conn.execute(
        _FIND_SQL, {"owner": owner, "thread_id": thread_id, "message_id": message_id}
    ).fetchone()
    if row is None:
        raise NotFound(
            f"no comment message {message_id!r} in thread {thread_id!r} for owner {owner!r}",
            id=message_id or thread_id, owner=owner,
        )
    mid, author, message_deleted, thread_deleted, first = row
    return _Found(id=mid, author=author, deleted=message_deleted is not None or thread_deleted is not None, first=first)


def _own(found: _Found, verb: str) -> None:
    if found.author != "human":
        raise ValidationError(f"only a person's own message can be {verb}; this one is an agent's", field="author")


# --- edit ----------------------------------------------------------------------------------------


def edit_message(
    conn: psycopg.Connection, *, owner: str, thread_id: str, message_id: str | None, body: str
) -> CommentMessage:
    """Replace a person's message with `body` and stamp `edited_at`. `message_id=None` is the thread's first message.
    A deleted message (or one in a deleted thread) is `NotFound`, as it is for every read; an agent's is refused."""
    owner = validate_owner(owner)
    thread_id = require_str(thread_id, "thread_id")
    if message_id is not None:
        message_id = require_str(message_id, "message_id")
    body = validate_message_body(body)
    with conn.transaction():
        found = _find(conn, owner=owner, thread_id=thread_id, message_id=message_id)
        if found.deleted:
            raise NotFound(f"comment message {found.id!r} was deleted", id=found.id, owner=owner)
        _own(found, "edited")
        row = conn.execute(
            f"""
            UPDATE comment_messages SET body = %(body)s, edited_at = clock_timestamp()
             WHERE owner = %(owner)s AND thread_id = %(thread_id)s AND id = %(id)s
            RETURNING {MESSAGE_COLUMNS}
            """,
            {"body": body, "owner": owner, "thread_id": thread_id, "id": found.id},
        ).fetchone()
    return message_from_row(row)


# --- delete --------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Deleted:
    """What a delete did: `thread` when the message was its thread's first, so the thread went with it; `changed` is
    false for a repeat, which found it already gone."""

    message_id: str
    thread: bool
    changed: bool


def delete_message(
    conn: psycopg.Connection, *, owner: str, thread_id: str, message_id: str | None
) -> Deleted:
    """Hide a person's message from every read; its thread too when it is the thread's first. `message_id=None` is the
    thread's first message. Idempotent: a message already deleted, or in a deleted thread, is left as it is."""
    owner = validate_owner(owner)
    thread_id = require_str(thread_id, "thread_id")
    if message_id is not None:
        message_id = require_str(message_id, "message_id")
    with conn.transaction():
        found = _find(conn, owner=owner, thread_id=thread_id, message_id=message_id)
        _own(found, "deleted")
        if found.deleted:
            return Deleted(message_id=found.id, thread=found.first, changed=False)
        params = {"owner": owner, "thread_id": thread_id, "id": found.id}
        conn.execute(
            "UPDATE comment_messages SET deleted_at = clock_timestamp()"
            " WHERE owner = %(owner)s AND thread_id = %(thread_id)s AND id = %(id)s",
            params,
        )
        if found.first:
            conn.execute(
                "UPDATE comment_threads SET deleted_at = clock_timestamp()"
                " WHERE owner = %(owner)s AND id = %(thread_id)s",
                params,
            )
    return Deleted(message_id=found.id, thread=found.first, changed=True)


# --- a voice record's words ------------------------------------------------------------------------


def _within_cap(words: str) -> str:
    """`words` as they are when they fit a message; otherwise cut on a character boundary to leave room for '…'."""
    raw = words.encode("utf-8")
    if len(raw) <= MAX_MESSAGE_BODY_BYTES:
        return words
    room = MAX_MESSAGE_BODY_BYTES - len(_ELLIPSIS.encode("utf-8"))
    return raw[:room].decode("utf-8", errors="ignore").rstrip() + _ELLIPSIS


def set_voice_words(conn: psycopg.Connection, *, owner: str, voice_id: str, text: str, state: str) -> None:
    """The recogniser's answer for the record `voice_id`: its `state` ('done', 'empty' or 'failed') and, for 'done', its
    words, which go into the body only while the body is still ''. `NotFound` for a record no message of this owner
    names. A deleted message takes its words all the same (nobody reads them): the answer has nowhere else to go."""
    owner = validate_owner(owner)
    voice_id = comment_voice.validate_voice_id(voice_id)
    if state not in comment_voice.WORDS_STATES:
        raise ValidationError(f"state must be one of {sorted(comment_voice.WORDS_STATES)}", field="state")
    if not isinstance(text, str):
        raise ValidationError("text must be a string", field="text")
    words = _within_cap(text.strip()) if state == "done" else ""
    if state == "done" and not words:
        raise ValidationError("a record whose state is 'done' has words", field="text")
    with conn.transaction():
        row = conn.execute(
            """
            UPDATE comment_messages
               SET body = CASE WHEN body = '' THEN %(words)s ELSE body END, voice_state = %(state)s
             WHERE owner = %(owner)s AND voice_id = %(voice_id)s
            RETURNING id
            """,
            {"words": words, "state": state, "owner": owner, "voice_id": voice_id},
        ).fetchone()
    if row is None:
        raise NotFound(f"no voice record {voice_id!r} for owner {owner!r}", id=voice_id, owner=owner)
