"""A comment pressed in the comment kit's list takes the column or the document to its words (docs/design/comments-kit.md),
through Chromium, the real server and Postgres. The kit does the scrolling; the board tells it what its own fold and its
own line hide. The kit marks the words of the comment one is in with the highlight `kkc-on`."""

from __future__ import annotations

from datetime import date

import psycopg
from playwright.sync_api import Page, expect

from verticals.core import comments as core_comments, docs as core_docs, goals as core_goals
from tests.ui.conftest import UiSession
from tests.ui.test_agent_conversation import ui_agent  # noqa: F401  (the fixture)
from tests.ui.test_comments_kit import KIT, _open_goal

ANCHOR = date(2026, 8, 8)  # the pinned clock date (tests/ui/conftest.py PINNED_CLOCK_ISO)
STEP = "Step {}: check the sample build on one more phone and write down what it shows."


def _steps(count: int) -> str:
    return "\n\n".join(STEP.format(n) for n in range(1, count + 1))


def _on(conn: psycopg.Connection, text: str, step: int, words: str, body: str, **target: str) -> None:
    """A comment on `words` in the given step of `text`."""
    at = text.index(words, text.index(f"Step {step}:"))
    core_comments.create_thread(conn, owner="t1", body=body, author="human", **target, anchor={
        "quote": words, "prefix": text[max(0, at - 32):at], "suffix": text[at + len(words):at + len(words) + 32]})


def _press(page: Page, comment: str) -> None:
    """Presses a comment in the open list and waits until the words it is about stand still."""
    page.locator(KIT).get_by_text(comment).click()
    page.wait_for_function("""() => new Promise((done) => {
      let last = null, still = 0;
      const look = () => {
        const words = [...(CSS.highlights.get('kkc-on') ?? [])][0];
        const top = words ? words.getBoundingClientRect().top : null;
        still = top !== null && top === last ? still + 1 : 0;
        last = top;
        if (still > 30) done(true); else requestAnimationFrame(look);
      };
      look();
    })""", timeout=10000)


def _put(page: Page, step: int, top: float) -> None:
    """Scrolls the notes or the document until the step stands at `top`."""
    stands = page.evaluate("""([step, top]) => {
      const text = document.querySelector('[data-comment-scope]');
      const line = [...text.querySelectorAll('p')].find((p) => p.textContent.startsWith(step));
      let box = text;
      while (!/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
      box.scrollTop += line.getBoundingClientRect().top - top;
      return line.getBoundingClientRect().top;
    }""", [f"Step {step}:", top])
    assert abs(stands - top) < 2, stands


def _words(page: Page) -> dict[str, float | str]:
    """Where the words of the comment one is in stand, and what an eye finds there."""
    return page.evaluate("""() => {
      const box = [...CSS.highlights.get('kkc-on')][0].getBoundingClientRect();
      const seen = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {top: box.top, bottom: box.bottom, on: seen?.closest('[data-comment-scope]') ? 'words' : seen?.localName ?? ''};
    }""")


def test_a_comment_under_the_fold_opens_the_notes(ui_agent: UiSession) -> None:
    """Long notes show ten lines and «N more lines». A comment on what shows leaves them so; a comment further down opens
    them, and the column goes to its words in one movement, the window itself staying where it is."""
    session, page = ui_agent, ui_agent.page
    notes = _steps(26)
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = core_goals.create(conn, owner="t1", title="SYN way fold", vertical="day", anchor_date=ANCHOR, body=notes).goal.id
        _on(conn, notes, 1, "sample build", "Which build?", goal_id=goal)
        _on(conn, notes, 26, "one more phone", "The last phone.", goal_id=goal)
    page.emulate_media(reduced_motion="no-preference")
    page.reload()
    _open_goal(page, goal)
    more = page.locator('[data-role="body-more"]')
    expect(more).to_be_visible()
    page.locator('[data-cap="open-comments"]').click()
    _press(page, "Which build?")
    expect(more).to_be_visible()
    assert _words(page)["on"] == "words"
    page.evaluate("""() => {
      window.__tops = [];
      const look = () => {
        const words = [...(CSS.highlights.get('kkc-on') ?? [])][0];
        if (words?.toString() === 'one more phone') window.__tops.push(Math.round(words.getBoundingClientRect().top));
        requestAnimationFrame(look);
      };
      look();
    }""")
    _press(page, "The last phone.")
    expect(more).to_have_count(0)
    found = _words(page)
    assert found["on"] == "words", found
    tops = page.evaluate("() => window.__tops")
    assert len(set(tops)) > 3 and tops == sorted(tops, reverse=True), tops
    assert page.evaluate("() => scrollY") == 0


def test_words_under_the_columns_line_come_out(ui_agent: UiSession) -> None:
    """The line pinned at a column's top covers what scrolls under it: words there are not in sight yet."""
    session, page = ui_agent, ui_agent.page
    notes = _steps(26)
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = core_goals.create(conn, owner="t1", title="SYN way line", vertical="day", anchor_date=ANCHOR, body=notes).goal.id
        _on(conn, notes, 12, "sample build", "Which build?", goal_id=goal)
        _on(conn, notes, 26, "one more phone", "The last phone.", goal_id=goal)
    page.reload()
    _open_goal(page, goal)
    page.locator('[data-cap="open-comments"]').click()
    _press(page, "The last phone.")
    line = page.locator(".period-slide--pinned:has([data-comment-scope]) > .column-line").bounding_box()
    assert line
    _put(page, 12, line["y"] + line["height"] / 2)
    _press(page, "Which build?")
    assert _words(page)["top"] >= line["y"] + line["height"]


def test_in_a_narrow_window_words_come_out_from_under_the_cards(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    text = _steps(60)
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        doc = core_docs.create(conn, owner="t1", path="syn-way/narrow.md", title="SYN way narrow", body=text).doc.id
        _on(conn, text, 2, "sample build", "Which build?", doc_id=doc)
        _on(conn, text, 30, "what it shows", "Shows where?", doc_id=doc)
    page.set_viewport_size({"width": 760, "height": 779})
    page.goto("about:blank")
    page.goto(f"{session.base_url}/#doc/{doc}")
    expect(page.locator(f'[data-comment-scope="doc/{doc}"]')).to_be_visible(timeout=10000)
    page.wait_for_function("() => window.kkComments && window.kkComments.mode === 'server'", timeout=15000)
    page.evaluate("() => window.kkComments.ready")
    page.locator('[data-role="doc-comments-count"]').click()
    card = page.locator(KIT).get_by_text("Which build?")
    expect(card).to_be_visible()
    page.wait_for_timeout(500)  # the cards have come in
    box = card.bounding_box()
    assert box
    _put(page, 30, box["y"])
    _press(page, "Shows where?")
    found = _words(page)
    assert found["on"] == "words", found
