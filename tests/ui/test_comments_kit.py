"""Comments on the comment kit (docs/design/comments-kit.md), through Chromium, the real server and Postgres, at a laptop's
width and a phone's. The kit draws itself in an open shadow root; Playwright's locators reach inside it. Threads are
seeded through `verticals.core.comments` and checked through `/api/kit/comments`, the routes the kit itself uses.

`ui_agent` throughout: F2 (owner t1) served by the desktop gateway, which adds the API's token to every `/api` request
the kit makes, as in the app. Comment tables start empty, so each test makes its own goal or document."""

from __future__ import annotations

import re
from datetime import date

import httpx
import psycopg
import pytest
from playwright.sync_api import Page, expect

from verticals.core import comments as core_comments, docs as core_docs, goals as core_goals
from tests.ui.conftest import UiSession
from tests.ui.doc_comments import _thread_open, _until
from tests.ui.test_agent_conversation import ui_agent  # noqa: F401  (the fixture)

ANCHOR = date(2026, 8, 8)  # the pinned clock date (tests/ui/conftest.py PINNED_CLOCK_ISO)
BODY = "Release notes are ready. The install check still fails on two phones. Ship once both pass."
KIT = "kk-comments"
PHONE = {"width": 390, "height": 844}


def _goal(conn: psycopg.Connection, title: str, body: str = BODY) -> str:
    return core_goals.create(conn, owner="t1", title=title, vertical="day", anchor_date=ANCHOR, body=body).goal.id


def _thread(conn: psycopg.Connection, goal_id: str, body: str, quote: str | None = None, author: str = "human") -> str:
    anchor = None
    if quote:
        at = BODY.index(quote)
        anchor = {"quote": quote, "prefix": BODY[max(0, at - 32):at], "suffix": BODY[at + len(quote):at + len(quote) + 32]}
    return core_comments.create_thread(conn, owner="t1", goal_id=goal_id, body=body, author=author, anchor=anchor).thread.id


def _kit_comments(session: UiSession, target: str) -> list[dict]:
    resp = httpx.get(f"{session.backend.base_url}/api/kit/comments", params={"page": target},
                     headers={"Authorization": f"Bearer {session.backend.token}"}, timeout=10)
    assert resp.status_code == 200, resp.text
    return resp.json()["comments"]


def _open_goal(page: Page, goal_id: str) -> None:
    page.locator(f'[data-goal-id="{goal_id}"] > .goal-card__row .goal-card__title').click()
    expect(page.locator(f'[data-comment-scope="goal/{goal_id}"]')).to_be_visible(timeout=10000)
    page.wait_for_function("() => window.kkComments && window.kkComments.mode === 'server'", timeout=15000)
    page.evaluate("() => window.kkComments.ready")


def _select(page: Page, scope: str, words: str) -> None:
    """Selects `words` inside `scope` the way a drag leaves them; the kit sees the selection change and opens the field."""
    page.evaluate("""([scope, words]) => {
      const root = document.querySelector(scope);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const at = n.data.indexOf(words);
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(n, at);
        range.setEnd(n, at + words.length);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      throw new Error('words not found: ' + words);
    }""", [scope, words])


def _comment_field(page: Page):
    return page.locator(f"{KIT} textarea").first


def test_the_count_opens_the_list_and_esc_closes_only_the_list(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit count")
        _thread(conn, goal, "Which two phones?", quote="two phones")
        _thread(conn, goal, "Two Pixels on Android 16.", author="agent")
    page.reload()
    _open_goal(page, goal)
    count = page.locator('[data-cap="open-comments"]')
    expect(count).to_have_text("2 comments")
    count.click()
    expect(count).to_have_attribute("aria-expanded", "true")
    expect(page.locator(KIT).get_by_text("Which two phones?")).to_be_visible()
    page.keyboard.press("Escape")
    expect(count).to_have_attribute("aria-expanded", "false")
    expect(page.locator(f'[data-comment-scope="goal/{goal}"]')).to_be_visible()


def test_a_comment_on_selected_words_keeps_its_keys_and_reaches_the_server(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit selection")
    page.reload()
    _open_goal(page, goal)
    scope = f'[data-comment-scope="goal/{goal}"]'
    _select(page, scope, "install check")
    field = _comment_field(page)
    expect(field).to_be_visible(timeout=5000)
    page.keyboard.type("Pixel 8 only")
    expect(field).to_have_value("Pixel 8 only")
    expect(page.locator(".circle-field textarea, .circle-field input").first).to_have_value("")
    field.click()  # a press in the comment is no press beside the goal
    expect(page.locator(scope)).to_be_visible()
    page.keyboard.press("Enter")
    expect(page.locator('[data-cap="open-comments"]')).to_have_text("1 comment", timeout=10000)
    made = _kit_comments(session, f"goal/{goal}")
    assert [(c["quote"], c["text"], c["who"], c["side"]) for c in made] == [("install check", "Pixel 8 only", "You", "team")]


def test_a_click_on_commented_words_opens_them_not_the_notes(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit click")
        _thread(conn, goal, "Both must pass first.", quote="Ship once both pass")
    page.reload()
    _open_goal(page, goal)
    scope = f'[data-comment-scope="goal/{goal}"]'
    words = page.evaluate("""(scope) => {
      const root = document.querySelector(scope);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const at = n.data.indexOf('both pass');
        if (at < 0) continue;
        const range = document.createRange(); range.setStart(n, at); range.setEnd(n, at + 4);
        const box = range.getBoundingClientRect(); return {x: box.left + box.width / 2, y: box.top + box.height / 2};
      }
      return null; }""", scope)
    page.mouse.click(words["x"], words["y"])
    expect(page.locator(KIT).get_by_text("Both must pass first.")).to_be_visible(timeout=5000)
    expect(page.locator(scope)).to_have_attribute("contenteditable", "false")
    page.keyboard.press("Escape")
    expect(page.locator(scope)).to_be_visible()


def test_an_agents_note_shows_with_its_name(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit agent")
        thread = _thread(conn, goal, "Can you check the logs?")
        core_comments.add_message(conn, owner="t1", thread_id=thread, body="Logs show a missing ABI split.", author="agent",
                                  agent_name="Claude")
    page.reload()
    _open_goal(page, goal)
    page.locator('[data-cap="open-comments"]').click()
    kit = page.locator(KIT)
    expect(kit.get_by_text("Logs show a missing ABI split.")).to_be_visible()
    expect(kit.get_by_text("Claude", exact=True).first).to_be_visible()


def test_the_goals_menu_comments_on_the_whole_goal(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit menu")
    page.reload()
    _open_goal(page, goal)
    page.locator(f'[data-goal-id="{goal}"] .goal-card__tools button').first.click()
    page.locator('[data-menu-item="comment"]').click()
    field = _comment_field(page)
    expect(field).to_be_visible(timeout=5000)
    field.fill("Whole goal: ask for the release date.")
    page.keyboard.press("Enter")
    expect(page.locator('[data-cap="open-comments"]')).to_have_text("1 comment", timeout=10000)
    made = _kit_comments(session, f"goal/{goal}")
    assert [(c["quote"], c["text"]) for c in made] == [(None, "Whole goal: ask for the release date.")]


def test_the_field_flies_right_and_comes_home(ui_agent: UiSession) -> None:
    """One black field: words selected, the board's field leaves its place for the comment; after the comment it stays on
    the right as the kit's button; a letter typed on the board brings it home."""
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit field")
    page.reload()
    _open_goal(page, goal)
    root = page.locator("html")
    expect(root).not_to_have_attribute("data-comment-field", "away")
    # Every frame of the flight, how the kit stands: it waits out of sight, so one black thing moves.
    page.evaluate("""() => {
      window.__kitInFlight = [];
      new MutationObserver((records) => {
        for (const record of records) for (const node of record.addedNodes) {
          if (!(node instanceof Element) || !node.classList.contains('comment-field-flight')) continue;
          const host = document.querySelector('kk-comments');
          const look = () => {
            if (!node.isConnected) return;
            window.__kitInFlight.push(getComputedStyle(host).opacity);
            requestAnimationFrame(look);
          };
          look();
        }
      }).observe(document.body, { childList: true });
    }""")
    _select(page, f'[data-comment-scope="goal/{goal}"]', "Release notes")
    expect(_comment_field(page)).to_be_visible(timeout=5000)
    expect(root).to_have_attribute("data-comment-field", "away")
    expect(page.locator(".comment-field-flight")).to_have_count(0, timeout=5000)
    in_flight = page.evaluate("() => window.__kitInFlight")
    assert in_flight and set(in_flight) == {"0"}, in_flight
    expect(page.locator(KIT)).to_have_css("opacity", "1")
    page.keyboard.type("Draft is in the doc")
    page.keyboard.press("Enter")
    expect(page.locator('[data-cap="open-comments"]')).to_have_text("1 comment", timeout=10000)
    expect(root).to_have_attribute("data-comment-field", "away")  # it stays on the right after the comment
    expect(page.locator(KIT).get_by_role("button", name=re.compile(r"^Comments, \d+$"))).to_be_visible()
    page.mouse.click(5, 5)
    page.keyboard.type("r")
    expect(root).not_to_have_attribute("data-comment-field", "away", timeout=5000)


def test_an_opened_thread_takes_the_field_and_a_reply_keeps_it_there(ui_agent: UiSession) -> None:
    """A thread opened on the board is the black field too: the field flies into it; closed without a reply it goes home,
    and after a reply it stays on the right."""
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit thread field")
        thread = _thread(conn, goal, "Both must pass first.", quote="Ship once both pass")
    page.reload()
    _open_goal(page, goal)
    root = page.locator("html")
    _thread_open(page, thread)
    expect(root).to_have_attribute("data-comment-field", "away")
    page.keyboard.press("Escape")
    expect(root).not_to_have_attribute("data-comment-field", "away", timeout=5000)
    reply = _thread_open(page, thread)
    expect(root).to_have_attribute("data-comment-field", "away")
    reply.click()
    page.keyboard.type("Both pass now")
    page.keyboard.press("Enter")
    _until(page, lambda: len(_kit_comments(session, f"goal/{goal}")) == 2)
    # The server has the reply; the page has it once the answer is back, and Esc before that would let the thread go unanswered.
    page.wait_for_function("() => window.kkComments.threads().some((t) => t.messages.length === 2)", timeout=10000)
    page.keyboard.press("Escape")
    expect(root).to_have_attribute("data-comment-field", "away")
    button = page.locator(KIT).get_by_role("button", name=re.compile(r"^Comments, \d+$"))
    expect(button).to_be_visible()
    _thread_open(page, thread)
    expect(button).to_be_hidden()  # the open thread is the field: no round button beside it
    page.keyboard.press("Escape")
    expect(button).to_be_visible()


def test_on_a_phone_the_comment_takes_the_fields_place(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit phone")
    page.set_viewport_size(PHONE)
    page.reload()
    _open_goal(page, goal)
    root = page.locator("html")
    _select(page, f'[data-comment-scope="goal/{goal}"]', "Release notes")
    page.locator(KIT).get_by_role("button", name="Comment", exact=True).click()  # on a phone the kit asks first
    expect(_comment_field(page)).to_be_visible(timeout=5000)
    expect(root).to_have_attribute("data-comment-field", "here")
    page.keyboard.press("Escape")
    expect(root).not_to_have_attribute("data-comment-field", "here", timeout=5000)


def test_on_a_phone_the_list_takes_the_fields_place_too(ui_agent: UiSession) -> None:
    """The list lies over the whole page there: the board's black circle would show through the blur under it."""
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        goal = _goal(conn, "SYN kit phone list")
        _thread(conn, goal, "Both must pass first.", quote="Ship once both pass")
    page.set_viewport_size(PHONE)
    page.reload()
    _open_goal(page, goal)
    circle = page.locator(".circle-field__shape")
    page.locator('[data-cap="open-comments"]').click()
    expect(page.locator(KIT).get_by_text("Both must pass first.")).to_be_visible()
    expect(circle).to_have_css("opacity", "0")
    page.keyboard.press("Escape")
    expect(circle).to_have_css("opacity", "1", timeout=5000)


@pytest.mark.parametrize(("width", "seen"), [(1458, "1"), (760, "0")])
def test_a_documents_row_waits_out_of_the_way_of_a_comment_in_a_narrow_window(
    ui_agent: UiSession, width: int, seen: str,
) -> None:
    """The comment's card would cover the end of the row above the field; where there is room for both, the row stays."""
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        doc = core_docs.create(conn, owner="t1", path="syn-kit/narrow.md", title="SYN kit narrow", body=BODY).doc.id
        core_comments.create_thread(conn, owner="t1", doc_id=doc, body="Name the phones.", author="human",
                                    anchor={"quote": "two phones", "prefix": "", "suffix": ""})
    page.set_viewport_size({"width": width, "height": 779})
    page.goto("about:blank")
    page.goto(f"{session.base_url}/#doc/{doc}")
    expect(page.locator(f'[data-comment-scope="doc/{doc}"]')).to_be_visible(timeout=10000)
    page.wait_for_function("() => window.kkComments && window.kkComments.mode === 'server'", timeout=15000)
    row = page.locator('[data-role="doc-check"]')
    expect(row).to_have_css("opacity", "1")
    _select(page, f'[data-comment-scope="doc/{doc}"]', "Release notes")
    expect(_comment_field(page)).to_be_visible(timeout=5000)
    page.wait_for_timeout(500)  # past the row's own fade
    expect(row).to_have_css("opacity", seen)
    page.keyboard.press("Escape")
    expect(row).to_have_css("opacity", "1", timeout=5000)


def test_a_documents_count_above_the_field_opens_its_list(ui_agent: UiSession) -> None:
    session, page = ui_agent, ui_agent.page
    with psycopg.connect(session.backend.dsn, autocommit=True) as conn:
        doc = core_docs.create(conn, owner="t1", path="syn-kit/notes.md", title="SYN kit doc", body=BODY).doc.id
        core_comments.create_thread(conn, owner="t1", doc_id=doc, body="Name the phones.", author="human",
                                    anchor={"quote": "two phones", "prefix": "", "suffix": ""})
    page.goto("about:blank")
    page.goto(f"{session.base_url}/#doc/{doc}")
    expect(page.locator(f'[data-comment-scope="doc/{doc}"]')).to_be_visible(timeout=10000)
    page.wait_for_function("() => window.kkComments && window.kkComments.mode === 'server'", timeout=15000)
    count = page.locator('[data-role="doc-comments-count"]')
    expect(count).to_have_text("1 comment", timeout=10000)
    count.click()
    expect(page.locator(KIT).get_by_text("Name the phones.")).to_be_visible()
