"""Copy the comment kit into the web app: `python3 tools/kit_sync.py <released kk-comments.js>`.

The board's comments run on the comment kit, one file of plain JavaScript made and released outside this repository
(docs/design/comments-kit.md). Its released file is full of comments in its maker's words, with names and dates; none
of them belong in a public repository, so this command copies only the code: every JavaScript comment, and every CSS
comment inside the kit's stylesheet strings, is taken out, nothing else is changed. The copy lands in
`web/src/vendor/kk-comments.js` with a short header saying which release it is, and is checked to still parse.

Updating the kit is this one command, then the usual pull request and release. Never edit the copy by hand: the next
sync replaces it.
"""

from __future__ import annotations

import argparse
import hashlib
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "src" / "vendor" / "kk-comments.js"

# Keywords after which a `/` starts a regular expression rather than a division.
_REGEX_AFTER_WORDS = {"return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else",
                      "yield", "await"}
_REGEX_AFTER_PUNCT = set("(,=:[!&|?{};+-*%~^<>")


def strip_comments(src: str) -> tuple[str, int, int]:
    """The source without its comments. Returns the code, the count of JavaScript comments removed and the count of CSS
    comments removed from template literals. Strings, template text and regular expressions are copied as they are."""
    out: list[str] = []
    i, n = 0, len(src)
    js_removed = css_removed = 0
    # A stack of what we are inside: 'code' (with the brace depth that ends a `${…}`), or 'tpl' (template literal text).
    stack: list[list] = [["code", 0]]
    last_sig = ""  # the last significant character or word emitted in code, for telling a regex from a division

    def last_word() -> str:
        m = re.search(r"([A-Za-z_$][\w$]*)\s*$", "".join(out[-40:]))
        return m.group(1) if m else ""

    while i < n:
        mode = stack[-1][0]
        c = src[i]
        if mode == "tpl":
            if c == "\\":
                out.append(src[i:i + 2]); i += 2; continue
            if c == "`":
                out.append(c); i += 1; stack.pop(); last_sig = "`"; continue
            if src.startswith("${", i):
                out.append("${"); i += 2; stack.append(["code", 0]); continue
            if src.startswith("/*", i):
                end = src.find("*/", i + 2)
                if end < 0:
                    raise ValueError("unclosed CSS comment in a template literal")
                css_removed += 1
                i = end + 2
                continue
            out.append(c); i += 1; continue
        # code
        if c in "'\"":
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == "\\" else 1
            out.append(src[i:j + 1]); i = j + 1; last_sig = c; continue
        if c == "`":
            out.append(c); i += 1; stack.append(["tpl", 0]); continue
        if c == "{":
            stack[-1][1] += 1; out.append(c); i += 1; last_sig = c; continue
        if c == "}":
            if len(stack) > 1 and stack[-1][1] == 0:
                stack.pop(); out.append(c); i += 1; continue  # the end of a `${…}`: back in the template's text
            stack[-1][1] -= 1; out.append(c); i += 1; last_sig = c; continue
        if src.startswith("//", i):
            end = src.find("\n", i)
            end = n if end < 0 else end
            js_removed += 1
            i = end
            continue
        if src.startswith("/*", i):
            end = src.find("*/", i + 2)
            if end < 0:
                raise ValueError("unclosed comment")
            js_removed += 1
            i = end + 2
            continue
        if c == "/":
            word = last_word() if last_sig.isalnum() or last_sig in "_$" else ""
            regex = (not last_sig) or last_sig in _REGEX_AFTER_PUNCT or word in _REGEX_AFTER_WORDS
            if regex:
                j, in_class = i + 1, False
                while j < n:
                    ch = src[j]
                    if ch == "\\":
                        j += 2; continue
                    if ch == "[":
                        in_class = True
                    elif ch == "]":
                        in_class = False
                    elif ch == "/" and not in_class:
                        break
                    elif ch == "\n":
                        raise ValueError(f"unterminated regular expression at offset {i}")
                    j += 1
                j += 1
                while j < n and (src[j].isalpha()):
                    j += 1  # flags
                out.append(src[i:j]); i = j; last_sig = "/"; continue
            out.append(c); i += 1; last_sig = c; continue
        out.append(c)
        if not c.isspace():
            last_sig = c
        i += 1
    if len(stack) != 1:
        raise ValueError("the source ends inside a template literal or an expression")
    code = "".join(out)
    # the lines the comments stood on go, and no line keeps trailing spaces
    lines = [line.rstrip() for line in code.splitlines()]
    kept, blank = [], False
    for line in lines:
        if not line:
            if not blank and kept:
                kept.append(line)
            blank = True
            continue
        kept.append(line)
        blank = False
    return "\n".join(kept).strip() + "\n", js_removed, css_removed


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("kit", help="the released kk-comments.js")
    ap.add_argument("--check", action="store_true", help="only say whether web/src/vendor/kk-comments.js is this release")
    args = ap.parse_args()
    src_path = Path(args.kit).expanduser()
    src = src_path.read_text(encoding="utf-8")
    digest = hashlib.sha256(src.encode("utf-8")).hexdigest()[:16]
    version = (re.search(r"VERSION = '([^']+)'", src) or [None, "?"])[1]
    code, js_removed, css_removed = strip_comments(src)
    header = (f"/* kk-comments {version}, release {digest}: the comment kit, copied by tools/kit_sync.py with its comments "
              "taken out.\n   Part of Vertical, GNU AGPL v3 (see LICENSE). Never edit this copy: the next sync replaces it. */\n")
    result = header + code
    if args.check:
        same = OUT.is_file() and OUT.read_text(encoding="utf-8") == result
        print(f"web/src/vendor/kk-comments.js {'is' if same else 'is not'} release {digest}")
        return 0 if same else 1
    for bad in ("</script", "<!--"):
        if bad in result.lower():
            sys.exit(f"kit_sync: the kit holds {bad!r}; refusing it")
    node = shutil.which("node")
    if node:
        tmp = OUT.with_suffix(".check.js")
        tmp.write_text(result, encoding="utf-8")
        try:
            done = subprocess.run([node, "--check", str(tmp)], capture_output=True, text=True)
        finally:
            tmp.unlink(missing_ok=True)
        if done.returncode != 0:
            sys.exit(f"kit_sync: the stripped kit does not parse:\n{done.stderr}")
    OUT.write_text(result, encoding="utf-8")
    print(f"kit_sync: kk-comments {version} (release {digest}) -> web/src/vendor/kk-comments.js; "
          f"{js_removed} JavaScript and {css_removed} CSS comments taken out, {len(src)} -> {len(result)} characters"
          + ("" if node else "; node not found, not parse-checked"))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
