"""The voice in comments (docs/design/comments-kit.md), through Chromium, the real server and Postgres: the person points at
words and talks, and each place gets its comment. The microphone is the test's own, a tone it turns on and off; the
recogniser is a small HTTP server in the test process, which hears a tone as `SAID` and silence as nothing, reached the way
the real one is, by its address and key in the server's environment."""

from __future__ import annotations

import json
import re
import threading
from collections.abc import Iterator
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import psycopg
import pytest
from playwright.sync_api import Browser, Page, expect

from verticals.core import docs as core_docs, morning as core_morning
from tests.ui.conftest import F2_OWNER, PINNED_DAY, UiSession, _backend, _make_ui_session
from tests.ui.doc_comments import _until
from tests.ui.test_agent_conversation import _agent_gateway
from tests.ui.test_comments_kit import BODY, KIT, PHONE, _goal, _kit_comments, _open_goal, _select

SAID = "Pixel 8 only."
WORDS = "The install check still fails on two phones."
KEY = "stt-test-key-not-a-real-deployment"
MIC = """() => {
  if (!navigator.mediaDevices) return
  navigator.mediaDevices.getUserMedia = async () => {
    const ac = new AudioContext(), out = ac.createMediaStreamDestination(), gain = ac.createGain(), tone = ac.createOscillator()
    gain.gain.value = 0
    tone.connect(gain).connect(out)
    tone.start()
    await ac.resume()
    let run = 0
    window.__mic = {
      talk() {
        const mine = ++run
        let at = ac.currentTime + 0.02
        const more = () => {
          if (mine !== run) return
          for (; at < ac.currentTime + 0.5; at += 0.18) { gain.gain.setValueAtTime(0.37, at); gain.gain.setValueAtTime(0, at + 0.12) }
          setTimeout(more, 100)
        }
        more()
      },
      hush() { run += 1; gain.gain.cancelScheduledValues(ac.currentTime); gain.gain.setValueAtTime(0, ac.currentTime) },
      on: () => out.stream.getAudioTracks()[0].readyState === 'live',
    }
    return out.stream
  }
}"""


class _Hears(BaseHTTPRequestHandler):
    def do_POST(self) -> None:  # noqa: N802 — http.server's own name
        sound = self.rfile.read(int(self.headers.get("Content-Length") or 0))[44:]
        loud = any(abs(int.from_bytes(sound[i:i + 2], "little", signed=True)) > 2000 for i in range(0, len(sound) - 1, 32))
        answer = json.dumps({"text": SAID if loud else ""}).encode()
        self.send_response(200 if self.headers.get("Authorization") == f"Bearer {KEY}" else 401)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(answer)))
        self.end_headers()
        self.wfile.write(answer)

    def log_message(self, *args: object) -> None:
        pass


@pytest.fixture
def ui_voice(
    browser: Browser, f2_dsn: str, tmp_path: Path, request: pytest.FixtureRequest, web_dist: None, ui_reduced_motion: str,
) -> Iterator[UiSession]:
    """`ui_agent` with a data folder and a recogniser, and a microphone the test turns on and off (`window.__mic`)."""
    with psycopg.connect(f2_dsn, autocommit=True) as conn:
        core_morning.take(conn, owner=F2_OWNER, day=date.fromisoformat(PINNED_DAY))
    hears = ThreadingHTTPServer(("127.0.0.1", 0), _Hears)
    threading.Thread(target=hears.serve_forever, daemon=True).start()
    (tmp_path / "voice-data").mkdir()
    voice = {
        "VERTICALS_DATA_DIR": str(tmp_path / "voice-data"),
        "VERTICALS_STT_URL": f"http://127.0.0.1:{hears.server_address[1]}/", "VERTICALS_STT_KEY": KEY,
    }
    try:
        with _backend(f2_dsn, F2_OWNER, tmp_path, voice) as backend, _agent_gateway(backend, tmp_path) as base_url:
            sessions = _make_ui_session(
                browser=browser, backend=backend, static_base_url=base_url, request=request, reduced_motion=ui_reduced_motion,
            )
            for session in sessions:
                session.context.grant_permissions(["microphone"], origin=base_url)
                session.context.add_init_script(script=f"({MIC})()")
                yield session
    finally:
        hears.shutdown()
        hears.server_close()


def _middle(page: Page, scope: str, words: str) -> dict[str, float]:
    return page.evaluate("""([scope, words]) => {
      const walker = document.createTreeWalker(document.querySelector(scope), NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const at = n.data.indexOf(words)
        if (at < 0) continue
        const range = document.createRange()
        range.setStart(n, at)
        range.setEnd(n, at + words.length)
        const box = range.getClientRects()[0]
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }
      throw new Error('words not found: ' + words)
    }""", [scope, words])


def _stop(page: Page):
    """The kit's round button while the voice is on. Its card's own stop, there before it, carries the same name."""
    return page.locator(f"{KIT} .dock").get_by_role("button", name="Finish")


def _start(page: Page, scope: str, over: str = "install check") -> None:
    """From words selected: the comment's field, its voice key, and the pointer on words until the voice has the corner."""
    _select(page, scope, "Release notes")
    page.locator(KIT).get_by_role("button", name="Talk your comments").click(timeout=10000)
    page.wait_for_function("() => window.__mic", timeout=10000)
    at = _middle(page, scope, over)
    page.mouse.move(at["x"], at["y"], steps=4)
    expect(_stop(page)).to_be_visible(timeout=10000)
    page.wait_for_timeout(700)  # the hand rests on the words before the first one is said


def _say(page: Page) -> None:
    page.evaluate("() => window.__mic.talk()")
    page.wait_for_timeout(1300)
    page.evaluate("() => window.__mic.hush()")
    page.wait_for_timeout(700)


@pytest.mark.parametrize(("place", "width"), [("goal", 1458), ("goal", 760), ("doc", 1458)])
def test_the_voice_takes_the_corner_and_ends_in_its_list(ui_voice: UiSession, place: str, width: int) -> None:
    """The board's field waits while the voice has the round button as its stop. One Esc stops the voice and nothing under it;
    the list opens with what was said, and once it closes the field rests as the round button, until a letter calls it home."""
    session, page = ui_voice, ui_voice.page
    page.set_viewport_size({"width": width, "height": 779})
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        if place == "goal":
            target = _goal(conn, "SYN voice goal")
        else:
            target = core_docs.create(conn, owner="t1", path="syn-voice/notes.md", title="SYN voice doc", body=BODY).doc.id
    scope = f'[data-comment-scope="{place}/{target}"]'
    if place == "goal":
        page.reload()
        _open_goal(page, target)
    else:
        page.goto("about:blank")
        page.goto(f"{session.base_url}/#doc/{target}")
        expect(page.locator(scope)).to_be_visible(timeout=10000)
        page.wait_for_function("() => window.kkComments && window.kkComments.mode === 'server'", timeout=15000)
    root = page.locator("html")
    _start(page, scope)
    expect(root).to_have_attribute("data-comment-field", "away")
    _say(page)
    page.keyboard.press("Escape")
    expect(page.locator(KIT).get_by_text(SAID).first).to_be_visible(timeout=10000)
    expect(page.locator(scope)).to_be_visible()  # that Esc was the voice's: what lies under it is still open
    assert page.evaluate("() => window.__mic.on()") is False
    made = _until(page, lambda: _kit_comments(session, f"{place}/{target}"))
    assert [(c["quote"], c["who"], bool(c["voice"]["src"])) for c in made] == [(WORDS, "You", True)]
    page.keyboard.press("Escape")
    expect(page.locator(KIT).get_by_text(SAID)).to_have_count(0, timeout=5000)
    expect(root).to_have_attribute("data-comment-field", "away")
    expect(page.locator(KIT).get_by_role("button", name=re.compile(r"^Comments, 1$"))).to_be_visible()
    expect(page.locator(scope)).to_be_visible()
    page.keyboard.type("r")
    expect(root).not_to_have_attribute("data-comment-field", "away", timeout=5000)


def test_nothing_said_sends_the_field_home(ui_voice: UiSession) -> None:
    session, page = ui_voice, ui_voice.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN voice quiet")
    page.reload()
    _open_goal(page, goal)
    _start(page, f'[data-comment-scope="goal/{goal}"]')
    _stop(page).click()
    expect(page.locator("html")).not_to_have_attribute("data-comment-field", "away", timeout=5000)
    expect(page.locator(KIT).get_by_role("button", name=re.compile("^Comments"))).to_be_hidden()
    assert _kit_comments(session, f"goal/{goal}") == []


def test_a_click_while_the_voice_is_on_chooses_words_and_edits_nothing(ui_voice: UiSession) -> None:
    session, page = ui_voice, ui_voice.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN voice click")
    page.reload()
    _open_goal(page, goal)
    scope = f'[data-comment-scope="goal/{goal}"]'
    _start(page, scope)
    at = _middle(page, scope, "Ship once")
    page.mouse.move(at["x"], at["y"], steps=3)
    page.wait_for_timeout(150)  # a hand reaches the words before it presses
    page.mouse.click(at["x"], at["y"])
    page.mouse.move(at["x"], at["y"] + 260)  # the click chose the words: what is said next is about them
    _say(page)
    expect(page.locator(f'{scope}[contenteditable="true"], {scope} [contenteditable="true"]')).to_have_count(0)
    _stop(page).click()
    made = _until(page, lambda: _kit_comments(session, f"goal/{goal}"))
    assert [c["quote"] for c in made] == ["Ship once both pass."]


def test_a_letter_typed_while_the_voice_is_on_brings_the_field_home_and_the_voice_goes_on(ui_voice: UiSession) -> None:
    session, page = ui_voice, ui_voice.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN voice letter")
    page.reload()
    _open_goal(page, goal)
    _start(page, f'[data-comment-scope="goal/{goal}"]')
    page.keyboard.type("r")
    expect(page.locator("html")).not_to_have_attribute("data-comment-field", "away", timeout=5000)
    expect(page.locator(".circle-field textarea, .circle-field input").first).to_have_value("r")
    expect(_stop(page)).to_be_visible()
    _say(page)
    _stop(page).click()
    _until(page, lambda: _kit_comments(session, f"goal/{goal}"))
    expect(page.locator("html")).not_to_have_attribute("data-comment-field", "away")


def test_a_goal_closed_while_the_person_talks_keeps_what_was_said(ui_voice: UiSession) -> None:
    session, page = ui_voice, ui_voice.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN voice closed")
    page.reload()
    _open_goal(page, goal)
    scope = f'[data-comment-scope="goal/{goal}"]'
    _start(page, scope)
    page.evaluate("() => window.__mic.talk()")
    page.wait_for_timeout(1300)
    size = page.viewport_size
    page.mouse.click(size["width"] / 2, size["height"] - 60)  # the empty board beside the goal
    expect(page.locator(scope)).to_have_count(0, timeout=5000)
    expect(page.locator("html")).not_to_have_attribute("data-comment-field", "away", timeout=5000)
    assert page.evaluate("() => window.__mic.on()") is False
    made = _until(page, lambda: _kit_comments(session, f"goal/{goal}"))
    assert [(c["quote"], bool(c["voice"]["src"])) for c in made] == [(WORDS, True)]


def test_on_a_phone_the_voice_keeps_the_fields_place_until_it_ends(ui_voice: UiSession) -> None:
    session, page = ui_voice, ui_voice.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN voice phone")
    page.set_viewport_size(PHONE)
    page.reload()
    _open_goal(page, goal)
    scope, root = f'[data-comment-scope="goal/{goal}"]', page.locator("html")
    _select(page, scope, "Release notes")
    page.locator(KIT).get_by_role("button", name="Comment", exact=True).click()
    page.locator(KIT).get_by_role("button", name="Talk your comments").click(timeout=10000)
    page.wait_for_function("() => window.__mic", timeout=10000)
    page.evaluate("() => window.__mic.talk()")
    expect(_stop(page)).to_be_visible(timeout=10000)
    expect(root).to_have_attribute("data-comment-field", "here")
    page.wait_for_timeout(1200)
    page.evaluate("() => window.__mic.hush()")
    _stop(page).click()
    expect(page.locator(KIT).get_by_text(SAID).first).to_be_visible(timeout=10000)
    expect(root).to_have_attribute("data-comment-field", "here")  # the list lies over the board there
    page.keyboard.press("Escape")
    expect(root).not_to_have_attribute("data-comment-field", "here", timeout=5000)
    made = _until(page, lambda: _kit_comments(session, f"goal/{goal}"))
    assert [c["quote"] for c in made] == ["Release notes"]
