"""The comment kit's copy in `web/src/vendor/kk-comments.js` is code only (docs/design/comments-kit.md).

The kit is released outside this repository with comments written in its maker's words, names and dates; the copy here
is made by `tools/kit_sync.py`, which takes every comment out. These tests hold the copy to that: one header line of
ours, then code with nothing left to strip, and no path, address or key of the machine it was made on. They also hold
the stripper itself to what it must not touch: strings, template text and regular expressions."""

from __future__ import annotations

import importlib.util
import re

from tests.static.conftest import REPO_ROOT

COPY = REPO_ROOT / "web" / "src" / "vendor" / "kk-comments.js"
HEADER = re.compile(r"\A/\* kk-comments [\w.-]+, release [0-9a-f]{16}: .*?\*/\n", re.S)


def _sync():
    spec = importlib.util.spec_from_file_location("verticals_kit_sync", REPO_ROOT / "tools" / "kit_sync.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_the_copy_starts_with_our_header() -> None:
    text = COPY.read_text(encoding="utf-8")
    assert HEADER.match(text), "web/src/vendor/kk-comments.js must be made by tools/kit_sync.py (its header is missing)"


def test_the_copy_has_no_comments_left() -> None:
    text = COPY.read_text(encoding="utf-8")
    body = HEADER.sub("", text, count=1)
    stripped, js_left, css_left = _sync().strip_comments(body)
    assert (js_left, css_left) == (0, 0), "the kit's copy still holds comments: run tools/kit_sync.py on the release"
    assert stripped == body


def test_the_copy_names_no_machine() -> None:
    text = COPY.read_text(encoding="utf-8")
    for marker in ("/Users/", "/home/", ".workers.dev", "mac-offload", "Bearer "):
        assert marker not in text, f"the kit's copy holds {marker!r}"


def test_the_stripper_keeps_strings_templates_and_regexes() -> None:
    strip = _sync().strip_comments
    src = (
        "const a = 'http://x//y'; // gone\n"
        "const b = \"/* not a comment */\";\n"
        "/* gone too */\n"
        "const re = /\\/\\/[^/]*\\//g, half = 4 / 2 / 1;\n"
        "const css = `.a { color: red; /* css note */ } ${ 1 /* gone */ + 1 } .b { x: '//' }`;\n"
        "if (x) return /a\\/b/.test(s);\n"
    )
    code, js, css = strip(src)
    assert (js, css) == (3, 1)
    assert "'http://x//y'" in code and '"/* not a comment */"' in code
    assert "/\\/\\/[^/]*\\//g" in code and "4 / 2 / 1" in code and "/a\\/b/.test(s)" in code
    assert ".a { color: red;  }" in code and "${ 1  + 1 }" in code and ".b { x: '//' }" in code
    assert "gone" not in code and "css note" not in code
