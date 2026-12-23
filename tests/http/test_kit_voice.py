"""The comment kit's voice routes (`verticals/api/routes_kit.py`, `verticals/voice/`) end to end: a real uvicorn
subprocess, a real recogniser on loopback, real files, no mocks.

The recogniser here is a small HTTP server in the test process (`Recogniser` below) that answers from a script and keeps
every request it got, so a test sees exactly what the API sent it: the key, the record's type, its own User-Agent, the
language. The API reaches it the way it reaches the real one, by its address and key in the environment
(`VERTICALS_STT_URL`/`VERTICALS_STT_KEY`) or in `<data dir>/stt.env`. A whole record's words come on the API's own
thread; a waking recogniser (503 with `Retry-After`) is asked again after at least five seconds, so one test here waits
that long on purpose.
"""

from __future__ import annotations

import json
import re
import socket
import threading
import time
from collections.abc import Iterator
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from tests.http.conftest import TEST_TOKEN, Server

STT_KEY = "stt-test-key-not-a-real-deployment"
RECORD = bytes(range(256)) * 40  # 10 KB that no recogniser is asked to understand here: the script answers
HELLO = (200, {}, {"text": "hello", "lang": "en", "dur": 1.0})
VOICE_SRC = re.compile(r"^/api/kit/voice/(v[A-Za-z0-9_-]{22})$")
OFF = {"VERTICALS_DATA_DIR": "", "VERTICALS_STT_URL": "", "VERTICALS_STT_KEY": ""}


class Recogniser:
    """A speech recogniser on loopback: each POST takes the next scripted answer (`HELLO` once the script is spent)."""

    def __init__(self) -> None:
        self.script: list[tuple[int, dict[str, str], object]] = []
        self.requests: list[dict] = []
        lock = threading.Lock()
        stub = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self) -> None:  # noqa: N802 — http.server's own name
                body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                with lock:
                    stub.requests.append({"url": self.path, "headers": dict(self.headers), "body": body})
                    status, headers, answer = stub.script.pop(0) if stub.script else HELLO
                payload = json.dumps(answer).encode()
                self.send_response(status)
                for name, value in headers.items():
                    self.send_header(name, value)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def log_message(self, *args: object) -> None:
                pass

        self._httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self._httpd.server_address[1]}/transcribe"
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._thread.start()

    def query(self, i: int) -> dict[str, list[str]]:
        return parse_qs(urlsplit(self.requests[i]["url"]).query)

    def close(self) -> None:
        self._httpd.shutdown()
        self._httpd.server_close()


@pytest.fixture
def recogniser() -> Iterator[Recogniser]:
    stub = Recogniser()
    try:
        yield stub
    finally:
        stub.close()


@contextmanager
def _voice_server(server_factory, data: Path, stub: Recogniser) -> Iterator[httpx.Client]:
    env = {"VERTICALS_DATA_DIR": str(data), "VERTICALS_STT_URL": stub.url, "VERTICALS_STT_KEY": STT_KEY,
           "VERTICALS_LOG_LEVEL": "info"}
    with server_factory(extra_env=env) as server, _client(server) as client:
        yield client
    log = server.log_path.read_text()
    assert STT_KEY not in log and stub.url not in log, "the recogniser's key or address reached the log"


@contextmanager
def _client(server: Server) -> Iterator[httpx.Client]:
    with httpx.Client(base_url=server.base_url, headers={"Authorization": f"Bearer {TEST_TOKEN}"}, timeout=30.0) as c:
        yield c


def _page(client: httpx.Client) -> str:
    resp = client.post("/api/goals", json={"title": "Spoken about"})
    assert resp.status_code == 201, resp.text
    return f"goal/{resp.json()['id']}"


def _send(client: httpx.Client, page: str, body: bytes = RECORD, *, content_type: str = "audio/webm",
          **query: str) -> httpx.Response:
    """What the widget sends: the record as the body, its fields in the query (`team` is '1' or '')."""
    params = {"page": page, "anchor": "page", "quote": "", "kind": "data", "team": "", "parent": "", "dur": "3.2",
              "lang": "ru", **query}
    return client.post("/api/kit/voice", params=params, content=body, headers={"Content-Type": content_type})


def _declared(client: httpx.Client, path: str, length: int, content_type: str) -> int:
    """The status for a body declared `length` bytes long, sending only its headers: the API refuses a body by its
    declared size before reading a byte (`api/app.py`), and a test that really sent 10 MB at a server that has already
    answered would be testing the socket, not the API."""
    url = urlsplit(str(client.base_url))
    with socket.create_connection((url.hostname, url.port), timeout=10.0) as raw:
        raw.sendall(
            f"POST {path} HTTP/1.1\r\nHost: {url.netloc}\r\nAuthorization: Bearer {TEST_TOKEN}\r\n"
            f"Content-Type: {content_type}\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n".encode()
        )
        status_line = raw.makefile("rb").readline()
    return int(status_line.split()[1])


def _settled(client: httpx.Client, page: str, comment_id: str, timeout: float = 45.0) -> dict:
    """The comment once its words came (or did not): its voice state is no longer 'pending'."""
    deadline = time.monotonic() + timeout
    while True:
        found = next(c for c in client.get("/api/kit/comments", params={"page": page}).json()["comments"]
                     if c["id"] == comment_id)
        if found["voice"]["state"] != "pending" or time.monotonic() > deadline:
            return found
        time.sleep(0.25)


# --- on and off ------------------------------------------------------------------------------------------


def test_voice_is_off_without_its_settings_and_comes_on_with_stt_env(server_factory, tmp_path: Path,
                                                                    recogniser: Recogniser) -> None:
    with server_factory(extra_env=OFF) as server, _client(server) as client:
        page = _page(client)
        assert client.get("/api/kit/voice").json() == {"voice": False}
        assert _send(client, page).status_code == 404
        live = client.post("/api/kit/voice/live", params={"page": page}, content=RECORD,
                           headers={"Content-Type": "audio/wav"})
        assert live.status_code == 404
        assert client.get("/api/kit/voice/v" + "A" * 22).status_code == 404

    data = tmp_path / "data"
    data.mkdir()
    with server_factory(extra_env={**OFF, "VERTICALS_DATA_DIR": str(data)}) as server, _client(server) as client:
        assert client.get("/api/kit/voice").json() == {"voice": False}
        (data / "stt.env").write_text(f"# the comment kit's own names\nKKC_STT_URL={recogniser.url}\nKKC_STT_KEY={STT_KEY}\n")
        assert client.get("/api/kit/voice").json() == {"voice": True}  # read on each use: no restart
        assert (data / "voice").is_dir()
    assert recogniser.requests == []  # asking whether voice is on never calls the recogniser


# --- a whole record --------------------------------------------------------------------------------------------


def test_a_record_is_kept_and_its_words_come_once_the_recogniser_wakes(server_factory, tmp_path: Path,
                                                                       recogniser: Recogniser) -> None:
    recogniser.script = [(503, {"Retry-After": "1"}, {"error": "waking"})]
    data = tmp_path / "data"
    with _voice_server(server_factory, data, recogniser) as client:
        page = _page(client)
        assert client.get("/api/kit/voice").json() == {"voice": True}
        sent = _send(client, page)
        assert sent.status_code == 201, sent.text
        assert sent.json()["ok"] is True
        comment = sent.json()["comment"]
        voice_id = VOICE_SRC.match(comment["voice"]["src"]).group(1)
        assert comment["voice"] == {"src": f"/api/kit/voice/{voice_id}", "dur": 3.2, "state": "pending"}
        assert (comment["text"], comment["parent"], comment["quote"], comment["who"]) == ("", None, None, "You")
        assert (data / "voice" / f"{voice_id}.webm").read_bytes() == RECORD

        heard = _settled(client, page, comment["id"])
        assert (heard["text"], heard["voice"]["state"]) == ("hello", "done")
        assert len(recogniser.requests) == 2  # the 503, then the words
        for i, asked in enumerate(recogniser.requests):
            headers = {k.lower(): v for k, v in asked["headers"].items()}
            assert headers["authorization"] == f"Bearer {STT_KEY}"
            assert headers["content-type"] == "audio/webm"
            assert headers["user-agent"] == "verticals-voice/1"
            assert recogniser.query(i) == {"lang": ["ru"]}
            assert asked["body"] == RECORD

        board = client.get(f"/api/goals/{page.split('/')[1]}/comments").json()["threads"][0]["messages"][0]
        assert (board["body"], board["voice"]) == ("hello", {"src": comment["voice"]["src"], "dur": 3.2, "state": "done"})

        # A spoken reply, from Safari: its type with codecs, kept as .m4a; no words heard is 'empty'.
        recogniser.script = [(200, {}, {"text": "  ", "lang": "en", "dur": 0.4})]
        replied = _send(client, page, content_type="audio/mp4;codecs=mp4a.40.2", parent=comment["id"], team="1",
                        dur="0.4", lang="en")
        assert replied.status_code == 201, replied.text
        reply = replied.json()["comment"]
        reply_voice = VOICE_SRC.match(reply["voice"]["src"]).group(1)
        assert (reply["parent"], reply["id"].startswith(f"{comment['id']}.")) == (comment["id"], True)
        assert (data / "voice" / f"{reply_voice}.m4a").is_file()
        assert _settled(client, page, reply["id"])["voice"] == {"src": reply["voice"]["src"], "dur": 0.4, "state": "empty"}
        assert recogniser.query(2) == {"lang": ["auto"]}

        # The sound, whole and in a range (Safari plays audio only through ranges).
        whole = client.get(comment["voice"]["src"])
        assert (whole.status_code, whole.headers["content-type"], whole.content) == (200, "audio/webm", RECORD)
        part = client.get(comment["voice"]["src"], headers={"Range": "bytes=2-5"})
        assert (part.status_code, part.headers["content-range"], part.content) == (206, f"bytes 2-5/{len(RECORD)}", RECORD[2:6])
        assert client.get(reply["voice"]["src"]).headers["content-type"] == "audio/mp4"
        assert client.get("/api/kit/voice/v" + "B" * 22).status_code == 404
        assert client.get("/api/kit/voice/not-an-id").status_code == 404

        # A deleted comment takes its sound with it, from the disk too; a deleted thread takes every record in it.
        assert client.post(f"/api/kit/comments/{reply['id']}/delete").json() == {"ok": True}
        assert client.get(reply["voice"]["src"]).status_code == 404
        assert not (data / "voice" / f"{reply_voice}.m4a").exists()
        assert (data / "voice" / f"{voice_id}.webm").is_file()
        assert client.post(f"/api/kit/comments/{comment['id']}/delete").json() == {"ok": True}
        assert client.get(comment["voice"]["src"]).status_code == 404
        assert not (data / "voice" / f"{voice_id}.webm").exists()


def test_a_refused_record_is_failed_and_bad_uploads_leave_nothing(server_factory, tmp_path: Path,
                                                                 recogniser: Recogniser) -> None:
    recogniser.script = [(401, {}, {"error": "unauthorised"})]
    data = tmp_path / "data"
    with _voice_server(server_factory, data, recogniser) as client:
        page = _page(client)
        refused = _send(client, page).json()["comment"]
        settled = _settled(client, page, refused["id"], timeout=15.0)
        assert (settled["text"], settled["voice"]["state"]) == ("", "failed")
        assert len(recogniser.requests) == 1  # a refusal is not asked again

        other = _send(client, _page(client)).json()["comment"]["id"]
        for query, content_type, body, status in (
            ({}, "audio/flac", RECORD, 422),
            ({}, "audio/webm", b"", 422),
            ({"dur": "abc"}, "audio/webm", RECORD, 422),
            ({"dur": "-1"}, "audio/webm", RECORD, 422),
            ({"team": "maybe"}, "audio/webm", RECORD, 422),
            ({"lang": "de"}, "audio/webm", RECORD, 422),
            ({"page": "goal/ZZZZZZZZ"}, "audio/webm", RECORD, 404),
            ({"parent": other}, "audio/webm", RECORD, 404),
            ({"parent": "ZZZZZZZZ"}, "audio/webm", RECORD, 404),
        ):
            answer = _send(client, query.pop("page", page), body, content_type=content_type, **query)
            assert answer.status_code == status, (query, content_type, len(body), answer.text)
        assert _declared(client, f"/api/kit/voice?page={page}&dur=1", 10_000_001, "audio/webm") == 413

        big = _send(client, page, b"y" * 1_500_000)  # past the 1 MB every JSON body keeps, inside a record's 10 MB
        assert big.status_code == 201, big.text

    kept = sorted(p.name for p in (data / "voice").iterdir())
    assert len(kept) == 3 and all(name.endswith(".webm") for name in kept), kept


# --- one phrase of a call ----------------------------------------------------------------------------------------


def test_a_phrase_is_passed_through_with_the_recognisers_wait(server_factory, tmp_path: Path,
                                                             recogniser: Recogniser) -> None:
    recogniser.script = [
        (503, {"Retry-After": "7"}, {"error": "waking"}),
        (200, {}, {"text": " hello there ", "lang": "en", "dur": 1.2}),
        (500, {}, {"error": "broken"}),
        (503, {}, {"error": "waking"}),
    ]
    with _voice_server(server_factory, tmp_path / "data", recogniser) as client:
        page = _page(client)

        def phrase(body: bytes = RECORD, content_type: str = "audio/wav", **query: str) -> httpx.Response:
            params = {"page": page, "lang": "en", "cont": "1", **query}
            return client.post("/api/kit/voice/live", params=params, content=body, headers={"Content-Type": content_type})

        waking = phrase()
        assert (waking.status_code, waking.json()) == (503, {"retry": 7})
        words = phrase()
        assert (words.status_code, words.json()) == (200, {"text": "hello there"})
        assert phrase().status_code == 502
        assert phrase(cont="0").json() == {"retry": 5}  # no Retry-After: the widget's default wait
        # The kit sends its page's language, English here whoever speaks: the recogniser is asked to hear it for itself.
        assert [recogniser.query(i) for i in range(4)] == [{"lang": ["auto"], "cont": ["1"]}] * 3 + [
            {"lang": ["auto"], "cont": ["0"]}
        ]
        sent_types = {v for r in recogniser.requests for k, v in r["headers"].items() if k.lower() == "content-type"}
        assert sent_types == {"audio/wav"}

        assert phrase(content_type="audio/webm").status_code == 422
        assert phrase(b"").status_code == 422
        assert phrase(page="goal/ZZZZZZZZ").status_code == 404
        assert _declared(client, f"/api/kit/voice/live?page={page}", 2_000_001, "audio/wav") == 413
        assert phrase(b"w" * 1_500_000).status_code == 200  # past the JSON bodies' 1 MB, inside a phrase's 2 MB
        assert len(recogniser.requests) == 5  # the four above and this one: no refused phrase reached it
        assert client.get("/api/kit/comments", params={"page": page}).json() == {"comments": []}  # nothing kept
