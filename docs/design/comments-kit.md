# Comments on the comment kit

The board's comments run on the comment kit: one file of plain JavaScript, made and released outside this repository and
used on its author's pages too. The kit draws itself in a shadow root over the page, marks the words a comment is about, and
talks to the server by itself. Its copy lives in `web/src/vendor/kk-comments.js`.

## Behaviour

- A goal's notes and a document's text take comments. Select words and the comment's field opens; a comment on the whole
  goal is «Comment» in the goal's ⋮ menu (key M), and «+» in the list for a goal or a document.
- «N comments» in the open goal's facts line, and the count above the field for a document, open the list of comments.
  The list lies over the board and pushes nothing aside. A comment in the list shows its first lines; its thread
  shows all of it.
- A comment pressed in the list takes the column or the document to its words, in one movement. The kit does the scrolling:
  the window itself stays, words under the list's cards come above them, and a column's pinned line counts as covered
  (`scroll-padding`). Words that long notes keep behind «N more lines» open the notes first: before it measures the way, the
  kit says which words it is going to (`kkc:words`), and `GoalDetail.tsx` opens its fold. On a phone, where the list lies
  over the page, the way is taken as the list closes.
- In a thread: reply, quick answers, edit or delete your own words, resolve («Done») and reopen.
- One black field. The board's field flies right to become the comment's field; after a comment it stays on the right
  as the kit's round button, and the next comment is written there. It flies home when the board needs it again: a letter
  typed on the board, ⌘K, a press where it stood, or the goal or document closing. A comment let go before one was left
  sends it home at once. On a phone it does not fly: the comment's field, or the list, takes its place while it is open. In a
  window too narrow for both, the row above the field on a document waits out of the way of an open comment.
- The voice: the key at the right of the comment's field. Point at words and talk: the sentence under the pointer turns
  black, and in the pause what was said becomes its comment. A click, a tap or a selection chooses a place at once, so while
  the voice is on a click on the notes never starts an edit; words that have a comment take what is said as a reply, and with
  no words under the pointer it is about the whole goal or document. The comment's field goes into the round button, which is
  the stop then, with the microphones in the «⋮» beside it. At the stop, or Esc, the list opens with what was said; each
  comment keeps its record, played by the key over its words. The board's field waits on the right until that list closes,
  and comes home at once for a letter typed on the board: the voice goes on. A goal or document closed in the middle ends the
  voice and keeps what was said. Shown only when the server has a recogniser (below) and the browser has not refused the
  microphone. The Mac app asks for the microphone once.
- Agents read and answer through MCP (`comments`, `comment_add`, `comment_resolve`): their notes show in the threads, signed
  with the agent's name (Claude, Codex) or «Agent» for notes from before the names. The person's comments and their edits
  and deletions reach the agent the same way. The comments made before the kit are the same rows: nothing is moved, and
  they count as read.
- What is typed in a comment stays in it: the board's keys, ⌘Z included, and a press inside the kit never act on the board.

## Server

`verticals/api/routes_kit.py`, under the API's usual token:

- `GET /api/kit/comments?page=goal/<id>|doc/<id>`: the target's comments in the kit's flat shape; `POST /api/kit/comments`
  makes a thread or a reply; `POST /api/kit/comments/{id}/done|reopen|edit|delete`. Deleting keeps the row (`deleted_at`),
  and every reader leaves it out.
- `POST /api/kit/voice` takes a record and makes its comment; the words are put in when the recogniser answers.
  `POST /api/kit/voice/live` reads one phrase while the person talks. `GET /api/kit/voice/{id}` plays a record back.

## A recogniser of your own

Voice is off until the server knows a recogniser: an address and a key, read at run time from `VERTICALS_STT_URL` and
`VERTICALS_STT_KEY`, or from the file `stt.env` in the server's data folder (`VERTICALS_DATA_DIR`; the desktop app's and
`tools/local.py`'s own state folder), lines of `NAME=value`. Nothing of it is in this repository, a log or a page: each
person runs their own.

The recogniser is one HTTP call: `POST <address>?lang=ru|en|auto` with `Authorization: Bearer <key>`, the record as the
body (`audio/wav`, `audio/webm`, `audio/mp4` or `audio/ogg`, at most 10 MB), answered with `200 {"text": "…"}`. While it
wakes it may answer `503` with `Retry-After` in seconds; the server asks again. The board asks for `auto`: it is in English
whoever speaks, so the recogniser hears the language for itself. `tools/voice-recogniser/` holds two ready ones:

- `worker.mjs`: on your own Cloudflare account, Whisper on Workers AI. See its header for `wrangler deploy` and the key.
- `local.py`: on your own computer, Whisper through `faster-whisper`. See its header.

## Updating the kit

```sh
python3 tools/kit_sync.py <path to the released kk-comments.js>
```

It copies the release with every comment taken out (the release's comments are in its author's words, with names and
dates), checks that the copy still parses, and stamps its version and release in the first line. Then a pull request, as
for any change. Never edit the copy by hand: the next sync replaces it. `tests/static/test_kit_copy.py` holds the copy to
this.

## Done when

UI tests at laptop and phone widths: a comment on selected words and on the whole goal, a reply, the count opening the
list, keys typed in a comment staying in it, the field going right and home, the voice from its key to its list; before and
after pictures; a check in a desktop build.
