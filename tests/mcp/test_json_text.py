"""A client that reads only text still gets the data: every result that carries `structured_content` carries it again as
JSON, in a second text block after the short line, as the MCP spec asks (`verticals/mcp/shapes.py::ok`). The JSON parses
to exactly the structured object, and words in any script stay themselves, never `\\uXXXX`. `outline` is the one answer
whose text is the answer itself: its markdown is the first block and the structured object's `outline`, and the JSON block
carries the rest, so a client that reads only the structured object (Claude Code) and a client that reads only text each
read the outline once. Real stdio and streamable-http sessions on F2, no mocks."""

from __future__ import annotations

import json
from pathlib import Path

import anyio

from tests.mcp.conftest import TEST_TOKEN, mcp_http_subprocess, open_mcp_http_session, open_mcp_stdio

TITLE = "Проверить недельный отчёт"
DOC_PATH = "notes/release.md"
DOC_BODY = "# Релиз\n\nПроверить, что агенты видят «доску», поиск и документы."
OUTLINE_MODES = ("full", "headlines", "headlines+docs", "map")


def _json_block(result, *, text_as: str | None = None) -> str:
    """The second block's text, after checking that it is the structured object, written out. With `text_as`, that field of
    the object is the first block word for word, and the JSON block leaves it out."""
    assert result.is_error is False, result.content[0].text if result.content else result
    assert [block.type for block in result.content] == ["text", "text"], result.content
    text = result.content[1].text
    structured = dict(result.structured_content)
    if text_as is not None:
        assert structured.pop(text_as) == result.content[0].text
    assert json.loads(text) == structured
    return text


async def _reads(dsn: str, tmp_path: Path):
    async with open_mcp_stdio(dsn, tmp_path, label="json-text") as (session, streams):
        created = await session.call_tool(
            "create", {"title": TITLE, "parent_id": "SYNQ2R01", "vertical": "day", "anchor_date": "2026-08-08"}
        )
        doc = await session.call_tool("doc_create", {"path": DOC_PATH, "title": "Релиз", "body": DOC_BODY})
        goal_id = created.structured_content["goal"]["id"]
        reads = {
            "board": await session.call_tool("board", {"date": "2026-08-08"}),
            "search": await session.call_tool("search", {"q": "недельный"}),
            "goal": await session.call_tool("goal", {"id": goal_id}),
            "outline": await session.call_tool("outline", {"id": "SYNQ2R01"}),
            "doc_get": await session.call_tool("doc_get", {"path": DOC_PATH}),
            "doc_tree": await session.call_tool("doc_tree", {}),
        }
        refused = await session.call_tool("goal", {"id": "NOSUCHID"})
        streams.assert_hygiene(token=TEST_TOKEN)
    return created, doc, reads, refused


def test_every_structured_result_carries_its_json_as_text(f2_dsn: str, tmp_path: Path) -> None:
    created, doc, reads, refused = anyio.run(_reads, f2_dsn, tmp_path)

    texts = {
        name: _json_block(result, text_as="outline" if name == "outline" else None)
        for name, result in {"create": created, "doc_create": doc, **reads}.items()
    }

    # The words come through as themselves, never escaped, wherever the goal or the document shows.
    for name in ("create", "board", "search", "goal"):
        assert TITLE in texts[name], f"{name}: the title is not written as itself in {texts[name][:300]!r}"
        assert "\\u04" not in texts[name], f"{name}: Cyrillic was escaped"
    assert json.loads(texts["doc_get"])["doc"]["body"] == DOC_BODY
    assert "«доску»" in texts["doc_get"] and "\\u04" not in texts["doc_get"]
    assert "Релиз" in texts["doc_tree"]

    # The short line stays first: what a person reads, and the outline's markdown whole.
    assert reads["board"].content[0].text.startswith("Board for 2026-08-08: ")
    assert reads["search"].content[0].text == "1 result(s)"
    outline = reads["outline"].content[0].text
    assert outline.startswith("# Q4 follow-through") and TITLE in outline
    # The structured object carries the markdown word for word; the JSON block carries the evidence map alone, so the
    # markdown is not read twice.
    assert reads["outline"].structured_content["outline"] == outline
    assert json.loads(texts["outline"]) == {"evidence": reads["outline"].structured_content["evidence"]}
    assert TITLE not in texts["outline"]

    # A refusal has no structured object, so it stays one line.
    assert refused.is_error is True and refused.structured_content is None
    assert [block.type for block in refused.content] == ["text"]


async def _outlines(dsn: str, tmp_path: Path):
    async with open_mcp_stdio(dsn, tmp_path, label="json-text-outline") as (session, streams):
        results = {mode: await session.call_tool("outline", {"id": "SYNQ2R01", "mode": mode}) for mode in OUTLINE_MODES}
        streams.assert_hygiene(token=TEST_TOKEN)
    return results


def test_every_outline_mode_puts_the_outline_in_the_structured_object(f2_dsn: str, tmp_path: Path) -> None:
    for mode, result in anyio.run(_outlines, f2_dsn, tmp_path).items():
        _json_block(result, text_as="outline")
        assert list(result.structured_content) == ["outline", "evidence"], mode
        assert "Q4 follow-through" in result.structured_content["outline"], mode


async def _over_http(server):
    async with open_mcp_http_session(server) as session:
        await session.call_tool("doc_create", {"path": DOC_PATH, "title": "Релиз", "body": DOC_BODY})
        return (
            await session.call_tool("doc_get", {"path": DOC_PATH}),
            await session.call_tool("board", {"date": "2026-08-08"}),
            await session.call_tool("outline", {"id": "SYNQ2R01"}),
        )


def test_the_json_text_rides_the_http_transport_too(f2_dsn: str, tmp_path: Path) -> None:
    with mcp_http_subprocess(f2_dsn, tmp_path) as server:
        doc, board, outline = anyio.run(_over_http, server)

    assert json.loads(_json_block(doc))["doc"]["body"] == DOC_BODY
    assert "«доску»" in doc.content[1].text
    assert json.loads(_json_block(board))["date"] == "2026-08-08"
    assert json.loads(_json_block(outline, text_as="outline")) == {"evidence": outline.structured_content["evidence"]}
    assert outline.structured_content["outline"].startswith("# Q4 follow-through")
