"""The comment kit's routes, `/api/kit/*`: goal and document comments in the shapes of the comment widget
(`kk-comments.js` in server mode), voice records, and their words. The widget is built against these shapes, so their
field names are kept exactly as it reads them. `routes_comments.py` stays the board's own comment API over the same
threads.

Same conventions as every router here: `verify_bearer_token` at the router level (in the desktop app the gateway in
front adds the header to every `/api` request; the widget sends none itself), `owner` from config and never from the
request, `X-Query-Count` on every response that reads the database, and every refusal a `core/` error that
`api/errors.py` maps (422, 404). Every write is `author='human'`: the transport decides authorship, as in
`routes_comments.py`.

**The widget's shapes.** A page is `goal/<id>` or `doc/<id>`. A comment is one message, in a flat list: a thread's first
message carries the thread's id, a reply `<thread id>.<message id>` with `parent` the thread's id; `quote`, `prefix` and
`suffix` (the selected words and what stands around them) ride the first message only. The widget knows its reader's
own words by `who: "You"`; an agent's carry the agent's name. Its `anchor`, `kind` and `team` are taken and not kept:
here every comment is `anchor: "page"`, `kind: "data"` and nobody's team note. `created` and `edited` are UTC with
microseconds, one length for every comment, because the widget orders comments by comparing these strings.

**A person's reply reopens a closed thread**, because the widget shows it reopened the moment it is sent; without this,
the widget's next read of the list would close the thread again under the reader's eyes.

**Voice** is on when the data folder and the recogniser are both there (`verticals/voice/records.py`, asked by `GET
/api/kit/voice`). A record's file is kept under the data folder, its message waits with an empty body in state
'pending', and a thread of this process puts the recogniser's words in when they come. A phrase sent while the person
talks (`/api/kit/voice/live`) is only passed to the recogniser and back, never kept. A record is served with byte ranges,
which Safari needs to play audio at all.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict

from verticals.api.deps import get_conn, verify_bearer_token
from verticals.api.schemas import voice_to_json
from verticals.core import comment_edits, comment_voice
from verticals.core import comments as core_comments
from verticals.core.errors import NotFound, ValidationError
from verticals.models import CommentMessage, CommentThread
from verticals.voice import records, recogniser

router = APIRouter(dependencies=[Depends(verify_bearer_token)])

_PAGE_KINDS = ("goal", "doc")
_FLAGS = {"": False, "0": False, "false": False, "1": True, "true": True}


class KitCommentBody(BaseModel):
    """`POST /api/kit/comments`: a new thread (`parent` null or '') or a reply (`parent` a thread's id). Exactly the
    widget's fields; anything else is refused, the house rule for every request body."""

    model_config = ConfigDict(extra="forbid")
    page: str
    text: str
    anchor: str | None = None
    quote: str | None = None
    prefix: str | None = None
    suffix: str | None = None
    kind: str | None = None
    team: bool | None = None
    parent: str | None = None


class KitEditBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str


# --- the widget's addressing ------------------------------------------------------------------------


def _target(page: str) -> tuple[str | None, str | None]:
    """`goal/<id>` or `doc/<id>` as `(goal_id, doc_id)`; whether it exists is `core/`'s to say (404)."""
    kind, sep, ident = page.removeprefix("/").partition("/")
    if not sep or kind not in _PAGE_KINDS or not ident or "/" in ident:
        raise ValidationError("page must be goal/<id> or doc/<id>", field="page")
    return (ident, None) if kind == "goal" else (None, ident)


def _comment_id(value: str) -> tuple[str, str | None]:
    """A comment's id as `(thread id, message id)`: a bare thread id names the thread's first message (`None`)."""
    thread_id, sep, message_id = value.partition(".")
    if not thread_id or (sep and not message_id):
        raise NotFound(f"no comment {value!r}", id=value)
    return thread_id, (message_id if sep else None)


def _flag(value: str, field: str) -> bool:
    if value.strip().lower() not in _FLAGS:
        raise ValidationError(f"{field} must be '1' or '' (or true/false)", field=field)
    return _FLAGS[value.strip().lower()]


def _anchor(quote: str | None, prefix: str | None, suffix: str | None) -> dict | None:
    """No quote, or an empty one, is a comment on the whole card or document."""
    if not quote:
        return None
    return {"quote": quote, "prefix": prefix or "", "suffix": suffix or ""}


def _thread_on_page(conn, *, owner: str, thread_id: str, goal_id: str | None, doc_id: str | None) -> CommentThread:
    """The thread a reply goes into, which must be one of this page's: a reply never lands under another card."""
    thread = core_comments.get_thread(conn, owner=owner, thread_id=thread_id)
    if (thread.goal_id, thread.doc_id) != (goal_id, doc_id):
        raise NotFound(f"no comment thread {thread_id!r} on this page", id=thread_id, owner=owner)
    return thread


def _iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat(timespec="microseconds")


def kit_comment(thread: CommentThread, m: CommentMessage) -> dict:
    """One message in the widget's shape (module docstring)."""
    first = bool(thread.messages) and thread.messages[0].id == m.id
    anchor = thread.anchor if first else None
    human = m.author == "human"
    out: dict = {
        "id": thread.id if first else f"{thread.id}.{m.id}",
        "parent": None if first else thread.id,
        "anchor": "page",
        "quote": anchor.quote if anchor else None,
        "prefix": anchor.prefix if anchor else "",
        "suffix": anchor.suffix if anchor else "",
        "text": m.body,
        "kind": "data",
        "who": "You" if human else (m.agent_name or "Agent"),
        "side": "team" if human else "agent",
        "team": False,
        "state": "done" if thread.resolved_at is not None else "open",
        "created": _iso(m.created_at),
        "edited": _iso(m.edited_at) if m.edited_at is not None else None,
    }
    if m.voice is not None:
        out["voice"] = voice_to_json(m.voice)
    return out


def _in(thread: CommentThread, message_id: str) -> dict:
    return kit_comment(thread, next(m for m in thread.messages if m.id == message_id))


# --- comments ----------------------------------------------------------------------------------------


@router.get("/api/kit/comments")
def kit_comments(request: Request, response: Response, page: str) -> dict:
    """Every thread of the page, resolved ones included as `state: "done"`, deleted ones left out."""
    owner = request.app.state.config.owner
    goal_id, doc_id = _target(page)
    with get_conn(request) as conn:
        if goal_id is not None:
            threads = core_comments.list_for_goal(conn, owner=owner, goal_id=goal_id)
        else:
            threads = core_comments.list_for_doc(conn, owner=owner, doc_id=doc_id)
        response.headers["X-Query-Count"] = str(conn.query_count)
    return {"comments": [kit_comment(t, m) for t in threads for m in t.messages]}


@router.post("/api/kit/comments", status_code=201)
def kit_post_comment(request: Request, response: Response, payload: KitCommentBody) -> dict:
    owner = request.app.state.config.owner
    goal_id, doc_id = _target(payload.page)
    with get_conn(request) as conn:
        if not payload.parent:
            created = core_comments.create_thread(
                conn, owner=owner, goal_id=goal_id, doc_id=doc_id, body=payload.text, author="human",
                anchor=_anchor(payload.quote, payload.prefix, payload.suffix),
            )
            comment = kit_comment(created.thread, created.thread.messages[0])
        else:
            _thread_on_page(conn, owner=owner, thread_id=payload.parent, goal_id=goal_id, doc_id=doc_id)
            added = core_comments.add_message(
                conn, owner=owner, thread_id=payload.parent, body=payload.text, author="human", reopen=True
            )
            comment = _in(core_comments.get_thread(conn, owner=owner, thread_id=payload.parent), added.message.id)
        response.headers["X-Query-Count"] = str(conn.query_count)
    return {"ok": True, "comment": comment}


def _set_resolved(request: Request, response: Response, thread_id: str, resolved: bool) -> dict:
    owner = request.app.state.config.owner
    with get_conn(request) as conn:
        core_comments.set_resolved(conn, owner=owner, thread_id=thread_id, resolved=resolved)
        response.headers["X-Query-Count"] = str(conn.query_count)
    return {"ok": True}


@router.post("/api/kit/comments/{id}/done")
def kit_done(request: Request, response: Response, id: str) -> dict:
    return _set_resolved(request, response, id, True)


@router.post("/api/kit/comments/{id}/reopen")
def kit_reopen(request: Request, response: Response, id: str) -> dict:
    return _set_resolved(request, response, id, False)


@router.post("/api/kit/comments/{id}/edit")
def kit_edit(request: Request, response: Response, id: str, payload: KitEditBody) -> dict:
    owner = request.app.state.config.owner
    thread_id, message_id = _comment_id(id)
    with get_conn(request) as conn:
        edited = comment_edits.edit_message(
            conn, owner=owner, thread_id=thread_id, message_id=message_id, body=payload.text
        )
        comment = _in(core_comments.get_thread(conn, owner=owner, thread_id=thread_id), edited.id)
        response.headers["X-Query-Count"] = str(conn.query_count)
    return {"ok": True, "comment": comment}


@router.post("/api/kit/comments/{id}/delete")
def kit_delete(request: Request, response: Response, id: str) -> dict:
    """A thread's id (its first comment) deletes the whole thread; a reply's id that reply alone. Twice is fine. The
    voice records of what was deleted leave the disk once the delete is saved."""
    cfg = request.app.state.config
    owner = cfg.owner
    thread_id, message_id = _comment_id(id)
    with get_conn(request) as conn:
        try:
            before = core_comments.get_thread(conn, owner=owner, thread_id=thread_id)
        except NotFound:
            before = None
        deleted = comment_edits.delete_message(conn, owner=owner, thread_id=thread_id, message_id=message_id)
        response.headers["X-Query-Count"] = str(conn.query_count)
    if deleted.changed and before is not None:
        gone = before.messages if deleted.thread else [m for m in before.messages if m.id == deleted.message_id]
        records.forget(cfg.data_dir, [m.voice for m in gone if m.voice is not None])
    return {"ok": True}


# --- voice ---------------------------------------------------------------------------------------------


@router.get("/api/kit/voice")
def kit_voice(request: Request) -> dict:
    """Whether to offer the widget a microphone. No database: the recogniser's settings and the folder only."""
    return {"voice": records.voice_on(request.app.state.config)}


def _spoken(query: dict[str, str]) -> str:
    """The language to listen for. The kit sends its page's, and the board is in English whoever speaks: 'en' says nothing
    about them, so the recogniser hears it for itself."""
    lang = comment_voice.validate_lang(query.get("lang") or "auto")
    return "auto" if lang == "en" else lang


def _seconds(value: str) -> float:
    """The widget's `dur` ('12.3'); none given is 0, and `core/` refuses what is not a sane length."""
    try:
        seconds = float(value) if value.strip() else 0.0
    except ValueError:
        raise ValidationError("dur must be a number of seconds", field="dur") from None
    return comment_voice.validate_dur(seconds)


def _take_record(request: Request, response: Response, query: dict[str, str], body: bytes) -> dict:
    """The upload's blocking half, on a worker thread: check, keep the file, write the message, start the words."""
    cfg = request.app.state.config
    owner = cfg.owner
    rec = records.find_recogniser(cfg)
    voice_folder = records.folder(cfg.data_dir, create=True)
    if rec is None or voice_folder is None:
        raise NotFound("voice comments are off", id="voice")
    goal_id, doc_id = _target(query.get("page", ""))
    content_type = comment_voice.record_type(request.headers.get("content-type"))
    lang = _spoken(query)
    dur = _seconds(query.get("dur", ""))
    _flag(query.get("team", ""), "team")
    if not body:
        raise ValidationError("a voice record must not be empty", field="body")
    voice_id = comment_voice.new_voice_id()
    voice = {"id": voice_id, "type": content_type, "dur": dur}
    parent = query.get("parent", "")
    path = None
    try:
        with get_conn(request) as conn:
            if parent:
                _thread_on_page(conn, owner=owner, thread_id=parent, goal_id=goal_id, doc_id=doc_id)
            path = records.keep(voice_folder, voice_id=voice_id, content_type=content_type, body=body)
            if parent:
                added = core_comments.add_message(
                    conn, owner=owner, thread_id=parent, body="", author="human", voice=voice, reopen=True
                )
                comment = _in(core_comments.get_thread(conn, owner=owner, thread_id=parent), added.message.id)
            else:
                created = core_comments.create_thread(
                    conn, owner=owner, goal_id=goal_id, doc_id=doc_id, body="", author="human", voice=voice,
                    anchor=_anchor(query.get("quote"), query.get("prefix"), query.get("suffix")),
                )
                comment = kit_comment(created.thread, created.thread.messages[0])
            response.headers["X-Query-Count"] = str(conn.query_count)
    except BaseException:
        if path is not None:
            path.unlink(missing_ok=True)
        raise
    # After the commit, so the thread always finds the message it puts the words into.
    records.fetch_words_later(
        request.app.state.pool, owner=owner, voice_id=voice_id, path=path, content_type=content_type, lang=lang,
        rec=rec,
    )
    return {"ok": True, "comment": comment}


@router.post("/api/kit/voice", status_code=201)
async def kit_post_voice(request: Request, response: Response) -> dict:
    """A record as the raw body (`audio/wav`, `audio/webm`, `audio/ogg` or `audio/mp4`, up to 10 MB: the body limit for
    this one path is `api/app.py`'s); the query carries the widget's `page, anchor, quote, prefix, suffix, kind, team,
    parent, dur, lang`. Off (404) without a recogniser or a data folder."""
    body = await request.body()
    return await run_in_threadpool(_take_record, request, response, dict(request.query_params), body)


def _phrase(request: Request, query: dict[str, str], body: bytes) -> JSONResponse:
    cfg = request.app.state.config
    rec = records.find_recogniser(cfg)
    if rec is None:
        raise NotFound("voice comments are off", id="voice")
    goal_id, doc_id = _target(query.get("page", ""))
    lang = _spoken(query)
    cont = _flag(query.get("cont", ""), "cont")
    if comment_voice.record_type(request.headers.get("content-type")) != "audio/wav":
        raise ValidationError("a phrase is audio/wav", field="content-type")
    if not body:
        raise ValidationError("a phrase must not be empty", field="body")
    with get_conn(request) as conn:
        # The page must exist (404 otherwise), as for every other kit route; the phrase is not kept on it.
        if goal_id is not None:
            core_comments.list_for_goal(conn, owner=cfg.owner, goal_id=goal_id)
        else:
            core_comments.list_for_doc(conn, owner=cfg.owner, doc_id=doc_id)
        headers = {"X-Query-Count": str(conn.query_count)}
    # No connection held while the recogniser listens: a phrase can take seconds, a waking recogniser longer.
    try:
        words = recogniser.phrase_words(rec, body, lang=lang, cont=cont)
    except recogniser.Busy as busy:
        return JSONResponse(status_code=503, content={"retry": busy.retry}, headers=headers)
    except recogniser.Failed:
        return JSONResponse(status_code=502, content={"error": "recogniser_failed"}, headers=headers)
    return JSONResponse(content={"text": words}, headers=headers)


@router.post("/api/kit/voice/live", response_model=None)
async def kit_post_live(request: Request) -> JSONResponse:
    """One phrase of speech (`audio/wav`, up to 2 MB) -> `{"text"}`. The recogniser waking is a 503 with
    `{"retry": seconds}` for the widget to wait; no recogniser is a 404, any other failure a 502."""
    body = await request.body()
    return await run_in_threadpool(_phrase, request, dict(request.query_params), body)


@router.get("/api/kit/voice/{voice_id}", response_model=None)
def kit_voice_file(request: Request, voice_id: str) -> FileResponse:
    """A record's sound, with its Content-Type and byte ranges (Starlette's `FileResponse` answers `Range` with 206).
    A record of a deleted comment is gone with it (404)."""
    cfg = request.app.state.config
    with get_conn(request) as conn:
        content_type = comment_voice.record_type_of(conn, owner=cfg.owner, voice_id=voice_id)
        queries = conn.query_count
    voice_folder = records.folder(cfg.data_dir, create=False)
    path = records.file_of(voice_folder, voice_id=voice_id, content_type=content_type) if voice_folder else None
    try:
        stat = path.stat() if path is not None else None
    except OSError:
        stat = None
    if path is None or stat is None:
        raise NotFound(f"the file of voice record {voice_id!r} is missing", id=voice_id)
    return FileResponse(path, media_type=content_type, stat_result=stat, headers={"X-Query-Count": str(queries)})
