"""The comment kit's changes as an agent sees them (`verticals/mcp/comments.py`, `021_comment_kit.sql`): a real MCP
session against a real server subprocess, real F2, no mocks.

What a person does in the kit (edits a reply, deletes one, deletes a whole thread, speaks) is written here the way the
API writes it, through `core/` on the server's database, then read back over MCP: deleted comments are left out, and
every message carries `edited_at`, `agent_name` and `voice`. `comment_add` stamps `agent_name` from the name the
agent's own MCP client gives in its handshake (`clientInfo.name`), over stdio and over streamable HTTP alike.
"""

from __future__ import annotations

from pathlib import Path

import anyio
import psycopg
from mcp import types

from tests.mcp.conftest import TEST_OWNER, TEST_TOKEN, mcp_http_subprocess, open_mcp_http_session, open_mcp_stdio
from verticals.core import comment_edits, comment_voice
from verticals.core import comments as core_comments
from verticals.mcp.comments import agent_name_for

GOAL_ID = "SYNDAY01"  # F2's own fixed id (docs/E2E.md §2), as tests/mcp/test_comment_tools.py uses it


def _client(name: str) -> types.Implementation:
    return types.Implementation(name=name, version="1.0")


def _what_a_person_did(dsn: str) -> dict[str, str]:
    """Threads on F2's goal as the kit leaves them: an edited reply and a deleted one, a deleted thread, a spoken one."""
    with psycopg.connect(dsn, autocommit=True) as conn:
        kept = core_comments.create_thread(conn, owner=TEST_OWNER, goal_id=GOAL_ID, body="first words", author="human")
        tid = kept.thread.id
        reply = core_comments.add_message(conn, owner=TEST_OWNER, thread_id=tid, body="a reply", author="human")
        comment_edits.edit_message(conn, owner=TEST_OWNER, thread_id=tid, message_id=reply.message.id,
                                   body="a reply, edited")
        slip = core_comments.add_message(conn, owner=TEST_OWNER, thread_id=tid, body="a slip", author="human")
        comment_edits.delete_message(conn, owner=TEST_OWNER, thread_id=tid, message_id=slip.message.id)

        gone = core_comments.create_thread(conn, owner=TEST_OWNER, goal_id=GOAL_ID, body="taken back", author="human")
        comment_edits.delete_message(conn, owner=TEST_OWNER, thread_id=gone.thread.id, message_id=None)

        voice_id = comment_voice.new_voice_id()
        spoken = core_comments.create_thread(
            conn, owner=TEST_OWNER, goal_id=GOAL_ID, body="", author="human",
            voice={"id": voice_id, "type": "audio/webm", "dur": 2.46},
        )
        comment_edits.set_voice_words(conn, owner=TEST_OWNER, voice_id=voice_id, text="spoken words", state="done")
    return {"kept": tid, "gone": gone.thread.id, "spoken": spoken.thread.id}


async def _over_stdio(f2_dsn: str, tmp_path: Path, ids: dict[str, str]):
    async with open_mcp_stdio(f2_dsn, tmp_path, label="comment-kit", client_info=_client("claude-code")) as (
        session, streams,
    ):
        replied = await session.call_tool("comment_add", {"thread_id": ids["kept"], "body": "an agent's answer"})
        opened = await session.call_tool("comment_add", {"goal_id": GOAL_ID, "body": "an agent's own thread"})
        listed = await session.call_tool("comments", {"goal_id": GOAL_ID})
        worklist = await session.call_tool("comments", {})
        streams.assert_hygiene(token=TEST_TOKEN)
    return replied, opened, listed, worklist


def test_comments_leave_out_deleted_and_carry_edits_names_and_voice(f2_dsn: str, tmp_path: Path) -> None:
    ids = _what_a_person_did(f2_dsn)
    replied, opened, listed, worklist = anyio.run(_over_stdio, f2_dsn, tmp_path, ids)

    for result in (replied, opened, listed, worklist):
        assert result.is_error is False, result.content[0].text if result.content else result
    assert replied.structured_content["message"]["agent_name"] == "Claude"
    assert opened.structured_content["thread"]["messages"][0]["agent_name"] == "Claude"

    threads = {t["id"]: t for t in listed.structured_content["threads"]}
    assert ids["gone"] not in threads
    kept = threads[ids["kept"]]["messages"]
    assert [m["body"] for m in kept] == ["first words", "a reply, edited", "an agent's answer"]
    assert [(m["author"], m["agent_name"], m["voice"]) for m in kept] == [
        ("human", None, None), ("human", None, None), ("agent", "Claude", None),
    ]
    assert kept[0]["edited_at"] is None and kept[1]["edited_at"] is not None and kept[2]["edited_at"] is None
    spoken = threads[ids["spoken"]]["messages"]
    assert [(m["body"], m["voice"]) for m in spoken] == [("spoken words", {"dur": 2.5, "state": "done"})]

    unresolved = {t["id"] for t in worklist.structured_content["threads"]}
    assert {ids["kept"], ids["spoken"]} <= unresolved and ids["gone"] not in unresolved


async def _over_http(f2_dsn: str, tmp_path: Path):
    with mcp_http_subprocess(f2_dsn, tmp_path) as server:
        async with open_mcp_http_session(server, client_info=_client("codex-mcp-client")) as session:
            return await session.call_tool("comment_add", {"goal_id": GOAL_ID, "body": "from the other agent"})


def test_comment_add_names_the_agent_over_streamable_http(f2_dsn: str, tmp_path: Path) -> None:
    opened = anyio.run(_over_http, f2_dsn, tmp_path)
    assert opened.is_error is False, opened.content[0].text if opened.content else opened
    assert opened.structured_content["thread"]["messages"][0]["agent_name"] == "Codex"


def test_agent_name_for_maps_a_client_name_to_the_name_a_reader_sees() -> None:
    assert agent_name_for("claude-code") == "Claude"
    assert agent_name_for("Claude Desktop") == "Claude"
    assert agent_name_for("codex-mcp-client") == "Codex"
    assert agent_name_for("  cursor-agent ") == "cursor-agent"
    assert agent_name_for("two\nlines") == "twolines"
    assert agent_name_for("x" * 60) == "x" * 40
    assert agent_name_for("   ") is None and agent_name_for("") is None and agent_name_for(None) is None
