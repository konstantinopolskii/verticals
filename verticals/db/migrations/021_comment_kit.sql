-- verticals/db/migrations/021_comment_kit.sql — goal and document comments move onto the comment kit (one widget,
-- `kk-comments.js` in server mode, `api/routes_kit.py` its routes), which lets a person change or delete what they wrote
-- and leave a voice record. `015_comments.sql` kept messages append-only ("v1 has no edit/delete"); the kit has both, so
-- a message now carries when it was edited and when it was deleted, and a thread when it was deleted.
--
-- **Deleted, not removed.** `deleted_at` hides a message or a whole thread from every read (`core/comments.py`), and the
-- row stays: an agent's reply that quoted it still has something to point at, and nothing is lost by a slip of the hand.
-- A thread is deleted with its first message (the kit's own rule: deleting a thread's first comment takes the thread).
--
-- **Who answered.** `agent_name` is the agent behind an `author='agent'` message ("Claude", "Codex"), taken from the
-- MCP client's own name (`mcp/comments.py`); NULL for a human and for every message written before this migration.
--
-- **A voice record.** `voice_id` names the record's file (`<data dir>/voice/<voice_id><ext>`), `voice_type` its
-- Content-Type, `voice_dur` its length in seconds and `voice_state` how far its words are: 'pending' while the recogniser
-- is asked, then 'done' (the words are the body), 'empty' (it heard no words) or 'failed'. A voice message's body may be
-- '' until its words come — a rule kept in `core/comments.py`, not a CHECK, the same call 015 made for the anchor.
-- One record belongs to one message: the unique index below, per owner, which is also how the record is found again.
--
-- Forward-only and safe on a populated database: every column is new and NULL for the rows already there, nothing is
-- rewritten, and no old row changes.

ALTER TABLE comment_messages
  ADD COLUMN edited_at   TIMESTAMPTZ,
  ADD COLUMN deleted_at  TIMESTAMPTZ,
  ADD COLUMN agent_name  TEXT,
  ADD COLUMN voice_id    TEXT,
  ADD COLUMN voice_type  TEXT,
  ADD COLUMN voice_dur   REAL,
  ADD COLUMN voice_state TEXT,
  ADD CONSTRAINT comment_messages_voice_state CHECK (voice_state IN ('pending', 'done', 'empty', 'failed'));

ALTER TABLE comment_threads
  ADD COLUMN deleted_at TIMESTAMPTZ;

CREATE UNIQUE INDEX comment_messages_voice_id ON comment_messages (owner, voice_id) WHERE voice_id IS NOT NULL;
