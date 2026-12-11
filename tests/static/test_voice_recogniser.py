"""The two sample recognisers in `tools/voice-recogniser/` (docs/design/comments-kit.md) answer the one call the server
makes: the key, the language, audio only, the words back. Whisper itself is replaced by a stand-in here: these test the
recognisers' own code, not the model."""

from __future__ import annotations

import base64
import http.client
import importlib.util
import json
import shutil
import subprocess
import threading
from http.server import ThreadingHTTPServer

import pytest

from tests.harness.report import gate
from tests.static.conftest import REPO_ROOT

FOLDER = REPO_ROOT / "tools" / "voice-recogniser"
KEY = "test-key-0123456789abcdef"


def _local():
    spec = importlib.util.spec_from_file_location("verticals_voice_local", FOLDER / "local.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture
def local_server():
    heard: list[tuple[bytes, str | None]] = []

    def transcribe(path: str, lang: str | None) -> tuple[str, str, float]:
        with open(path, "rb") as f:
            body = f.read()
        if body == b"broken":
            raise RuntimeError("cannot read")
        heard.append((body, lang))
        return "  hello there ", lang or "en", 1.25

    server = ThreadingHTTPServer(("127.0.0.1", 0), _local().make_handler(transcribe, KEY))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield server.server_address[1], heard
    finally:
        server.shutdown()


def _post(port: int, path: str, body: bytes, headers: dict[str, str]) -> tuple[int, dict]:
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    conn.request("POST", path, body=body, headers=headers)
    res = conn.getresponse()
    return res.status, json.loads(res.read() or b"{}")


def test_local_recogniser_reads_a_record(local_server) -> None:
    port, heard = local_server
    auth = {"Authorization": f"Bearer {KEY}", "Content-Type": "audio/wav"}
    assert _post(port, "/?lang=ru", b"RIFF....", auth) == (200, {"text": "hello there", "lang": "ru", "dur": 1.2})
    assert _post(port, "/", b"RIFF....", auth)[0] == 200
    assert heard == [(b"RIFF....", "ru"), (b"RIFF....", None)]


def test_local_recogniser_refuses(local_server) -> None:
    port, heard = local_server
    good = {"Authorization": f"Bearer {KEY}", "Content-Type": "audio/webm"}
    assert _post(port, "/", b"x", {"Content-Type": "audio/webm"})[0] == 401
    assert _post(port, "/", b"x", {**good, "Authorization": "Bearer nope"})[0] == 401
    assert _post(port, "/?lang=de", b"x", good)[0] == 400
    assert _post(port, "/", b"x", {**good, "Content-Type": "text/plain"})[0] == 415
    assert _post(port, "/", b"broken", good) == (502, {"error": "the recogniser failed"})
    assert heard == []


WORKER_CHECK = r"""
crypto.subtle.timingSafeEqual = (a, b) => a.byteLength === b.byteLength && a.every((x, i) => x === b[i])
const { default: worker } = await import(process.argv[1])
const seen = []
const env = { VOICE_KEY: 'KEY', AI: { run: async (model, input) => {
  seen.push({ model, input })
  if (input.audio === btoa('broken')) throw new Error('no')
  return { text: ' hello there ', transcription_info: { language: 'en', duration: 1.5 } }
} } }
const ask = async (path, body, headers) => {
  const res = await worker.fetch(new Request('https://voice.example' + path, { method: 'POST', body, headers }), env)
  return [res.status, await res.json()]
}
const auth = { Authorization: 'Bearer KEY', 'Content-Type': 'audio/wav' }
const out = {
  good: await ask('/?lang=ru', 'RIFF....', auth),
  auto: await ask('/', 'RIFF....', auth),
  nokey: (await ask('/', 'x', { 'Content-Type': 'audio/wav' }))[0],
  wrong: (await ask('/', 'x', { ...auth, Authorization: 'Bearer NOPE' }))[0],
  lang: (await ask('/?lang=de', 'x', auth))[0],
  text: (await ask('/', 'x', { ...auth, 'Content-Type': 'text/plain' }))[0],
  broken: (await ask('/', 'broken', auth))[0],
  seen: seen.map((s) => ({ model: s.model, audio: s.input.audio, language: s.input.language ?? null })),
}
console.log(JSON.stringify(out))
"""


def test_worker_recogniser_reads_a_record() -> None:
    node = shutil.which("node")
    if not node:
        gate("node is not installed")
    done = subprocess.run([node, "--input-type=module", "-e", WORKER_CHECK, str(FOLDER / "worker.mjs")],
                          capture_output=True, text=True, timeout=60)
    assert done.returncode == 0, done.stderr
    out = json.loads(done.stdout)
    assert out["good"] == [200, {"text": "hello there", "lang": "en", "dur": 1.5}]
    assert out["auto"][0] == 200
    assert (out["nokey"], out["wrong"], out["lang"], out["text"], out["broken"]) == (401, 401, 400, 415, 502)
    record = base64.b64encode(b"RIFF....").decode()
    assert out["seen"][:2] == [
        {"model": "@cf/openai/whisper-large-v3-turbo", "audio": record, "language": "ru"},
        {"model": "@cf/openai/whisper-large-v3-turbo", "audio": record, "language": None},
    ]
