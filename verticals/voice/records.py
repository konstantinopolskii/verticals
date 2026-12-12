"""Where voice records are kept, and the thread that fetches a record's words.

A record is a file `<data dir>/voice/<voice id><ext>` (`Config.data_dir`, `VERTICALS_DATA_DIR`: the desktop app's state
folder, `tools/local.py`'s own). The id is the server's (`core.comment_voice.new_voice_id`), so nothing in a file name
comes from the request. A comment the person deletes takes its file with it (`forget`); a goal in the trash keeps its
records, so it finds them where they were when it is brought back.

**Voice is on** when the data folder is set and the voice folder exists or can be made, and a recogniser is configured
(`recogniser.find`) — what `GET /api/kit/voice` tells the web before it offers the widget a microphone.

**The words come later, on a thread of their own.** The API answers the upload at once with the message 'pending'; a
daemon thread then asks the recogniser, which may take minutes while it wakes, and writes what it heard through
`core.comment_edits.set_voice_words` on a pool connection it holds only for that one write — the same way the Sources
timer (`verticals/sources/scheduler.py`) uses the pool beside the requests, never in their way. A record whose words had
not come when the API stopped stays 'pending'; its file is kept.
"""

from __future__ import annotations

import logging
import os
import threading
from collections.abc import Iterable
from pathlib import Path

from psycopg_pool import ConnectionPool

from verticals import config
from verticals.core import comment_edits, comment_voice
from verticals.core.errors import VerticalError
from verticals.models import CommentVoice
from verticals.voice import recogniser

logger = logging.getLogger("verticals.voice")


def folder(data_dir: str, *, create: bool) -> Path | None:
    """The voice folder, or `None` when there is no data folder, or (with `create`) it cannot be made or written to."""
    if not data_dir:
        return None
    path = Path(data_dir).expanduser() / "voice"
    if create:
        try:
            path.mkdir(mode=0o700, parents=True, exist_ok=True)
        except OSError:
            return None
        if not os.access(path, os.W_OK):
            return None
    return path if path.is_dir() else None


def find_recogniser(cfg: config.Config) -> recogniser.Recogniser | None:
    return recogniser.find(cfg.data_dir, url=cfg.stt_url, key=cfg.stt_key)


def voice_on(cfg: config.Config) -> bool:
    """Both halves a voice comment needs: a recogniser for its words and a folder for its sound."""
    return find_recogniser(cfg) is not None and folder(cfg.data_dir, create=True) is not None


def file_of(voice_folder: Path, *, voice_id: str, content_type: str) -> Path:
    return voice_folder / f"{comment_voice.validate_voice_id(voice_id)}{comment_voice.RECORD_TYPES[content_type]}"


def forget(data_dir: str, voices: Iterable[CommentVoice]) -> None:
    """Remove the files of deleted comments' records. A file already gone, or one that cannot be removed, is left: the
    comment is deleted either way, and no read serves its sound."""
    voice_folder = folder(data_dir, create=False)
    if voice_folder is None:
        return
    for voice in voices:
        try:
            file_of(voice_folder, voice_id=voice.id, content_type=voice.type).unlink(missing_ok=True)
        except (OSError, KeyError, VerticalError):
            logger.warning("voice %s: its file was not removed", voice.id)


def keep(voice_folder: Path, *, voice_id: str, content_type: str, body: bytes) -> Path:
    """Write the record whole or not at all: to a hidden file first, renamed into place once written."""
    path = file_of(voice_folder, voice_id=voice_id, content_type=content_type)
    partial = path.with_name(f".{path.name}.part")
    try:
        partial.write_bytes(body)
        partial.replace(path)
    finally:
        partial.unlink(missing_ok=True)
    return path


def _fetch_words(
    pool: ConnectionPool, owner: str, voice_id: str, path: Path, content_type: str, lang: str,
    rec: recogniser.Recogniser,
) -> None:
    try:
        body = path.read_bytes()
    except OSError:
        words, state = "", "failed"
    else:
        words, state = recogniser.record_words(rec, body, content_type=content_type, lang=lang)
    try:
        with pool.connection() as conn:
            comment_edits.set_voice_words(conn, owner=owner, voice_id=voice_id, text=words, state=state)
    except Exception as exc:  # noqa: BLE001 — a thread of its own: nothing above it would ever see this
        logger.warning("voice %s: its words were not saved (%s)", voice_id, type(exc).__name__)
        return
    logger.info("voice %s: words %s", voice_id, state)


def fetch_words_later(
    pool: ConnectionPool, *, owner: str, voice_id: str, path: Path, content_type: str, lang: str,
    rec: recogniser.Recogniser,
) -> threading.Thread:
    """Start the thread that asks for the record's words and saves them; returned for a caller that wants to wait."""
    worker = threading.Thread(
        target=_fetch_words, args=(pool, owner, voice_id, path, content_type, lang, rec),
        name=f"voice-{voice_id}", daemon=True,
    )
    worker.start()
    return worker
