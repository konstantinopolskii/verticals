"""The recogniser: a speech-to-text service over HTTP that turns a voice record, or one phrase of speech, into words.

**Where it is.** Its address and key come from `VERTICALS_STT_URL` and `VERTICALS_STT_KEY` (`config.py`), else from the
file `<data dir>/stt.env` (`KEY=value` lines; `VERTICALS_STT_URL`/`VERTICALS_STT_KEY`, or the comment kit's own
`KKC_STT_URL`/`KKC_STT_KEY`), read on every use, so a file put there later works without a restart. Without both there
is no recogniser and voice is off. Neither value is ever written to a log line, an error or a response: a refusal is
told by its status alone, never by the exception's text, which can carry the address.

**The contract.** `POST <url>?lang=ru|en|auto[&cont=0|1]`, the record as the body, `Authorization: Bearer <key>`, the
record's `Content-Type` and a `User-Agent` of our own: a recogniser behind Cloudflare refuses Python's default one (403,
"error code: 1010"). It answers `200 {"text", "lang", "dur"}`. It sleeps between uses, and while it wakes (about 14 s
measured) it answers 503 with `Retry-After` in seconds.

**Asking again.** A whole record is asked again on 502, 503 and 504 and on a dropped or timed-out connection, for up to
six minutes, waiting what `Retry-After` says within 5 to 60 seconds; any other refusal leaves it 'failed', no words leave
it 'empty'. A phrase sent while the person talks is asked once: on a 503 the widget waits and asks again itself, so the
wait is passed back to it (`Busy`), and everything else is a failure it gives up on (`Failed`).
"""

from __future__ import annotations

import http.client
import json
import logging
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlencode, urlparse

logger = logging.getLogger("verticals.voice")

USER_AGENT = "verticals-voice/1"
RECORD_GIVE_UP_AFTER = 360.0  # seconds: six minutes, the longest a waking recogniser has been worth waiting for
RECORD_TIMEOUT = 200.0  # one attempt at a whole record (up to 10 MB of speech)
PHRASE_TIMEOUT = 170.0  # one phrase, under 30 s of speech
WAIT_MIN, WAIT_MAX, WAIT_DEFAULT = 5, 60, 10
PHRASE_RETRY_DEFAULT = 5
_RETRY_STATUSES = frozenset({502, 503, 504})

_URL_NAMES = ("VERTICALS_STT_URL", "KKC_STT_URL")
_KEY_NAMES = ("VERTICALS_STT_KEY", "KKC_STT_KEY")


@dataclass(frozen=True)
class Recogniser:
    """Where to ask. Both fields stay out of `repr`, so the recogniser can never be printed by accident."""

    url: str = field(repr=False)
    key: str = field(repr=False)


class Busy(Exception):
    """The recogniser is waking: ask again in `retry` seconds."""

    def __init__(self, retry: int) -> None:
        super().__init__(f"recogniser busy, retry in {retry} s")
        self.retry = retry


class Failed(Exception):
    """The recogniser refused or could not be reached; `status` is its HTTP status when it answered one."""

    def __init__(self, status: int | None) -> None:
        super().__init__(f"recogniser failed (status {status})")
        self.status = status


def _read_env_file(path: Path) -> dict[str, str]:
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return {}
    found: dict[str, str] = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        name, sep, value = line.removeprefix("export ").partition("=")
        if sep:
            found.setdefault(name.strip(), value.strip().strip("\"'"))
    return found


def find(data_dir: str, *, url: str = "", key: str = "") -> Recogniser | None:
    """The recogniser, or `None` when its address or key is missing (or the address is not http/https). `url`/`key` are
    the environment's (`Config.stt_url`/`stt_key`) and win; whatever they leave empty comes from `<data_dir>/stt.env`."""
    if (not url or not key) and data_dir:
        found = _read_env_file(Path(data_dir).expanduser() / "stt.env")
        url = url or next((found[n] for n in _URL_NAMES if found.get(n)), "")
        key = key or next((found[n] for n in _KEY_NAMES if found.get(n)), "")
    if not url or not key:
        return None
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None
    return Recogniser(url=url, key=key)


def _retry_after(headers: object, default: int) -> int:
    try:
        value = int(str(headers.get("Retry-After") or "").strip())  # type: ignore[attr-defined]
    except (AttributeError, TypeError, ValueError):
        return default
    return value if value >= 0 else default


def _ask(rec: Recogniser, body: bytes, *, content_type: str, query: dict[str, str], timeout: float) -> str:
    """One request; the words it answered, stripped. Raises what `urllib` raises, and `ValueError` for an answer that is
    not the JSON object the contract promises."""
    joiner = "&" if "?" in rec.url else "?"
    request = urllib.request.Request(
        f"{rec.url}{joiner}{urlencode(query)}",
        data=body,
        method="POST",
        headers={"Authorization": f"Bearer {rec.key}", "Content-Type": content_type, "User-Agent": USER_AGENT},
    )
    with urllib.request.urlopen(request, timeout=timeout) as answer:  # an http(s) address: `find` checked it
        got = json.loads(answer.read() or b"{}")
    if not isinstance(got, dict):
        raise ValueError("the recogniser's answer is not a JSON object")
    return str(got.get("text") or "").strip()


def phrase_words(rec: Recogniser, body: bytes, *, lang: str, cont: bool) -> str:
    """One phrase of speech (WAV), asked once. `Busy` on a 503 with its wait, `Failed` for anything else."""
    try:
        return _ask(rec, body, content_type="audio/wav", query={"lang": lang, "cont": "1" if cont else "0"},
                    timeout=PHRASE_TIMEOUT)
    except urllib.error.HTTPError as exc:
        exc.close()
        if exc.code == 503:
            raise Busy(_retry_after(exc.headers, PHRASE_RETRY_DEFAULT)) from None
        logger.warning("voice phrase: the recogniser refused, status %s", exc.code)
        raise Failed(exc.code) from None
    except (OSError, http.client.HTTPException, ValueError) as exc:
        logger.warning("voice phrase: the recogniser did not answer (%s)", type(exc).__name__)
        raise Failed(None) from None


def record_words(rec: Recogniser, body: bytes, *, content_type: str, lang: str) -> tuple[str, str]:
    """A whole record's words and their state: `(words, 'done')`, `('', 'empty')` or `('', 'failed')`. Asks again while
    the recogniser wakes (module docstring); never raises."""
    give_up = time.monotonic() + RECORD_GIVE_UP_AFTER
    while True:
        wait = WAIT_DEFAULT
        left = give_up - time.monotonic()
        try:
            words = _ask(rec, body, content_type=content_type, query={"lang": lang},
                         timeout=max(1.0, min(RECORD_TIMEOUT, left)))
            return (words, "done") if words else ("", "empty")
        except urllib.error.HTTPError as exc:
            exc.close()
            if exc.code not in _RETRY_STATUSES:
                logger.warning("voice record: the recogniser refused, status %s", exc.code)
                return "", "failed"
            wait = _retry_after(exc.headers, WAIT_DEFAULT)
        except (OSError, http.client.HTTPException) as exc:
            logger.info("voice record: no answer yet (%s), asking again", type(exc).__name__)
        except ValueError:
            logger.warning("voice record: the recogniser's answer is not JSON")
            return "", "failed"
        except Exception as exc:  # noqa: BLE001 — never let one record end the thread that waits for it
            logger.warning("voice record: unexpected %s", type(exc).__name__)
            return "", "failed"
        left = give_up - time.monotonic()
        if left <= 0:
            logger.warning("voice record: the recogniser did not wake in %.0f s", RECORD_GIVE_UP_AFTER)
            return "", "failed"
        time.sleep(min(max(wait, WAIT_MIN), WAIT_MAX, left))
