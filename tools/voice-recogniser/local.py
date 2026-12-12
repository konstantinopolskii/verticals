"""A speech recogniser for Vertical's voice comments (docs/design/comments-kit.md), on your own computer: Whisper through
faster-whisper. The same one route as worker.mjs: POST /?lang=ru|en|auto with `Authorization: Bearer <your key>` and a
record as the body (audio/wav, audio/webm, audio/mp4 or audio/ogg, at most 10 MB), answered with {"text", "lang", "dur"}.

    python3 -m pip install faster-whisper     # the model itself downloads on first start: about 0.5 GB for "small"
    VOICE_KEY=<a long random key> python3 tools/voice-recogniser/local.py --model small

Then put its address and the same key into `stt.env` in Vertical's data folder:

    VERTICALS_STT_URL=http://127.0.0.1:8771/
    VERTICALS_STT_KEY=<the key>

It listens on this computer only (127.0.0.1). A bigger model ("medium", "large-v3") reads better and slower; on a Mac
without a graphics card "small" answers a short phrase in a second or two.
"""

from __future__ import annotations

import argparse
import hmac
import json
import os
import sys
import tempfile
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

MAX_BYTES = 10_000_000
LANGS = {"ru", "en", "auto"}
# What reads a record: (path to the audio file, language or None for any) -> (text, language, seconds).
Transcribe = Callable[[str, "str | None"], "tuple[str, str, float]"]


def make_handler(transcribe: Transcribe, key: str) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def reply(self, status: int, body: dict) -> None:
            data = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self) -> None:  # noqa: N802 - the standard library's name
            given = self.headers.get("Authorization") or ""
            if not key or not given.startswith("Bearer ") or not hmac.compare_digest(given[7:].encode(), key.encode()):
                return self.reply(401, {"error": "wrong or missing key"})
            lang = (parse_qs(urlsplit(self.path).query).get("lang") or ["auto"])[0]
            if lang not in LANGS:
                return self.reply(400, {"error": "lang is ru, en or auto"})
            kind = (self.headers.get("Content-Type") or "").split(";")[0].strip().lower()
            if not kind.startswith("audio/"):
                return self.reply(415, {"error": "the body is not audio"})
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= MAX_BYTES:
                return self.reply(413, {"error": "the record is empty or over 10 MB"})
            body = self.rfile.read(size)
            with tempfile.NamedTemporaryFile(suffix="." + kind.split("/", 1)[1]) as record:
                record.write(body)
                record.flush()
                try:
                    text, said, seconds = transcribe(record.name, None if lang == "auto" else lang)
                except Exception:  # noqa: BLE001 - a record it cannot read is an answer, not a crash
                    return self.reply(502, {"error": "the recogniser failed"})
            self.reply(200, {"text": text.strip(), "lang": said or lang, "dur": round(seconds, 1)})

        def log_message(self, format: str, *args: object) -> None:  # noqa: A002 - keeps what was said out of the log
            pass

    return Handler


def whisper(model_name: str) -> Transcribe:
    from faster_whisper import WhisperModel  # installed by the person, see the header

    model = WhisperModel(model_name, device="auto", compute_type="auto")

    def transcribe(path: str, lang: str | None) -> tuple[str, str, float]:
        segments, info = model.transcribe(path, language=lang, vad_filter=True)
        return " ".join(s.text.strip() for s in segments), info.language, info.duration

    return transcribe


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--model", default="small", help="a faster-whisper model name: tiny, base, small, medium, large-v3")
    ap.add_argument("--port", type=int, default=8771)
    args = ap.parse_args()
    key = os.environ.get("VOICE_KEY", "")
    if len(key) < 16:
        sys.exit("local.py: set VOICE_KEY to a long random key (16 characters or more)")
    server = ThreadingHTTPServer(("127.0.0.1", args.port), make_handler(whisper(args.model), key))
    print(f"local.py: listening on http://127.0.0.1:{args.port}/ with the {args.model} model")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
