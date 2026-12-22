"""A voice comment's rules (`021_comment_kit.sql`): what a record may be, how its id looks, and how its file is found
again. The comment kit records a person speaking about one place on a page and sends the record; the API keeps the file
(`verticals/voice/records.py`) and writes a message whose body is '' and whose `voice_state` is 'pending'
(`core/comments.py`); the recogniser's words come later and land through `core/comment_edits.py::set_voice_words`.

This module knows records, never messages: `core/comments.py` imports its validators, and it imports nothing from there,
so the two never form a cycle.

The bounds are the comment kit's own: a record up to 10 MB, one phrase (its words show while the person speaks) up to 2 MB,
the languages the recogniser takes. The four types are what the kit makes itself (`audio/wav`: its records and phrases) and
what browsers' recorders make (Chrome `audio/webm`, Firefox `audio/ogg`, Safari `audio/mp4`); each keeps the extension its
file is kept under.

IR-02: every function takes an open connection and never commits; `owner` is keyword-only with no default.
"""

from __future__ import annotations

import math
import re
import secrets
from collections.abc import Mapping

import psycopg

from verticals.core.errors import NotFound, ValidationError
from verticals.core.field_rules import validate_owner

RECORD_TYPES: dict[str, str] = {"audio/wav": ".wav", "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a"}
MAX_RECORD_BYTES = 10_000_000
MAX_PHRASE_BYTES = 2_000_000
#: Longer than anyone talks about one place on a page; a length past it is a broken number, not a record.
MAX_RECORD_SECONDS = 6 * 3600.0
LANGS: tuple[str, ...] = ("ru", "en", "auto")
#: 'pending' while the recogniser is asked; the other three are where a record's words end.
VOICE_STATES: frozenset[str] = frozenset({"pending", "done", "empty", "failed"})
WORDS_STATES: frozenset[str] = VOICE_STATES - {"pending"}

#: `v` and 22 url-safe characters: `secrets.token_urlsafe(16)`, 128 random bits. Also what makes an id safe to put in a
#: file name: nothing in it can climb out of the voice folder.
VOICE_ID_RE = re.compile(r"^v[A-Za-z0-9_-]{22}$")


def new_voice_id() -> str:
    return "v" + secrets.token_urlsafe(16)


def validate_voice_id(value: object) -> str:
    if not isinstance(value, str) or not VOICE_ID_RE.match(value):
        raise ValidationError("voice id must be 'v' and 22 url-safe characters", field="voice")
    return value


def record_type(value: object) -> str:
    """A Content-Type header as the browser sends it (`audio/webm;codecs=opus`) to the bare type the record is kept as;
    refused when it is not one of `RECORD_TYPES`."""
    kind = value.split(";", 1)[0].strip().lower() if isinstance(value, str) else ""
    if kind not in RECORD_TYPES:
        raise ValidationError(
            f"a voice record must be one of {sorted(RECORD_TYPES)}, got {kind or 'no type'!r}", field="content-type"
        )
    return kind


def validate_dur(value: object) -> float:
    """The record's length in seconds, as the kit measured it: a finite number from 0 up to `MAX_RECORD_SECONDS`."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValidationError("dur must be a finite number of seconds", field="dur")
    if not 0 <= value <= MAX_RECORD_SECONDS:
        raise ValidationError(
            f"dur must be between 0 and {MAX_RECORD_SECONDS:.0f} seconds", field="dur", maximum=MAX_RECORD_SECONDS
        )
    return float(value)


def validate_lang(value: object) -> str:
    if value not in LANGS:
        raise ValidationError(f"lang must be one of {list(LANGS)}", field="lang")
    return value  # type: ignore[return-value]


def validate_voice(value: object) -> tuple[str, str, float] | None:
    """`None` for a written message; otherwise a mapping with the record's `id`, `type` and `dur`, returned in that order.
    A new record's state is always 'pending' (`core/comments.py` writes it), so the caller never sets one."""
    if value is None:
        return None
    if not isinstance(value, Mapping):
        raise ValidationError("voice must be an object with id, type and dur, or null", field="voice")
    return validate_voice_id(value.get("id")), record_type(value.get("type")), validate_dur(value.get("dur"))


def record_type_of(conn: psycopg.Connection, *, owner: str, voice_id: str) -> str:
    """The Content-Type of the record `voice_id` names, to serve its file. Owner-scoped through the message's row, and
    `NotFound` for a record whose message or thread was deleted: a deleted comment is gone for every read, its sound
    included. A malformed id is `NotFound` too, never a 422: from outside it is simply no record."""
    owner = validate_owner(owner)
    if not isinstance(voice_id, str) or not VOICE_ID_RE.match(voice_id):
        raise NotFound(f"no voice record {voice_id!r} for owner {owner!r}", id=voice_id, owner=owner)
    row = conn.execute(
        """
        SELECT m.voice_type
          FROM comment_messages m
          JOIN comment_threads t ON t.id = m.thread_id AND t.owner = m.owner
         WHERE m.owner = %(owner)s AND m.voice_id = %(voice_id)s
           AND m.deleted_at IS NULL AND t.deleted_at IS NULL
        """,
        {"owner": owner, "voice_id": voice_id},
    ).fetchone()
    if row is None:
        raise NotFound(f"no voice record {voice_id!r} for owner {owner!r}", id=voice_id, owner=owner)
    return row[0]
