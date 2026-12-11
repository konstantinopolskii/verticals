/* The board's comments run on the comment kit (docs/design/comments-kit.md): one file of plain JavaScript, copied into
   `vendor/kk-comments.js` by tools/kit_sync.py. It draws itself in a shadow root over the page, marks the words people
   comment on, and talks to the server's /api/kit routes by itself. This module puts it on the goal or document in front,
   one at a time, and keeps what the board shows about it: how many comments are open, which wait for an answer, whether
   its list or a new comment is open. The board's own controls reach it through here: the count opens the list, the
   goal's menu starts a comment on the whole goal. */
import kitUrl from '../vendor/kk-comments.js?url'
import { reactive } from '../reactivity'

/** What the kit is on: `goal/<id>` or `doc/<id>`, the server's name for the page (verticals/api/routes_kit.py). */
export type CommentTarget = `goal/${string}` | `doc/${string}`

/** A comment thread as the board counts it. */
export interface KitThread {
  id: string
  open: boolean
  /** The last word in it is an agent's: nothing waits on the agent. */
  answered: boolean
}

export const commentKit = reactive({
  /** The goal or document the kit is on, once it is up. */
  target: null as CommentTarget | null,
  threads: [] as KitThread[],
  /** Its list of comments is open. */
  list: false,
  /** A new comment is being written: words were selected, or the whole goal or document was asked for. */
  drafting: false,
})

/** The kit's own API (`window.kkComments`); the ones marked optional come with later releases, and are used when there. */
interface KitApi {
  ready: Promise<unknown>
  threads(): RawThread[]
  open(): void
  close(): void
  destroy(): void
  compose?(): void
  dock?(shown: boolean): void
}
interface RawThread {
  threadId: string
  resolved?: boolean
  archived?: boolean
  messages?: Array<{ role?: string; deleted?: boolean }>
}
declare global {
  interface Window { kkComments?: KitApi }
}

/* The bundle's token, sent the way lib/api.ts sends it: only when there is one (the desktop app's gateway adds its own). */
const TOKEN = (import.meta.env.VITE_VERTICALS_TOKEN as string | undefined) ?? ''
const AUTH: Record<string, string> = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}

/** The moment the board first ran the kit: older comments count as read (the board had hundreds of agents' notes before
 *  the kit, and a dot on each would mean nothing). Kept in this browser, like the kit's own record of what was read. */
const SINCE_KEY = 'verticals:comments-kit-since'
function since(): string {
  try {
    const kept = localStorage.getItem(SINCE_KEY)
    if (kept) return kept
    const now = new Date().toISOString()
    localStorage.setItem(SINCE_KEY, now)
    return now
  } catch {
    return new Date().toISOString()
  }
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(path, { headers: AUTH, cache: 'no-store' })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

/** A comment as the server gives it to the kit: a thread's first message carries the thread, replies point at it. */
interface ServerComment {
  id: string
  parent: string | null
  side?: string
  state?: string
  created?: string
}

function countedFromServer(list: ServerComment[]): KitThread[] {
  const last = new Map<string, ServerComment>()
  for (const c of list) {
    const root = c.parent ?? c.id
    const kept = last.get(root)
    if (!kept || String(c.created ?? '') >= String(kept.created ?? '')) last.set(root, c)
  }
  return list.filter((c) => c.parent === null).map((c) => ({
    id: c.id, open: c.state !== 'done', answered: last.get(c.id)?.side === 'agent',
  }))
}

function counted(raw: RawThread[]): KitThread[] {
  return raw.filter((t) => !t.archived).map((t) => {
    const said = (t.messages ?? []).filter((m) => !m.deleted)
    return { id: t.threadId, open: !t.resolved, answered: said.length > 0 && said[said.length - 1].role === 'agent' }
  })
}

/** What the page asks for, and what is up. One change at a time, each reading the latest ask: a goal opened and closed
 *  fast never leaves a kit behind, and the kit's file never runs without its data (it would take the board for one of
 *  KK's pages and save to a server the board does not have). */
let wanted: { target: CommentTarget; scope: string } | null = null
let up: { target: CommentTarget; scope: string } | null = null
let queue: Promise<void> = Promise.resolve()

/** Puts the kit on `target`, marking words only inside `scope` (a selector for one element). */
export function showComments(target: CommentTarget, scope: string): void {
  wanted = { target, scope }
  queue = queue.then(settle, settle)
}

/** Takes the kit off the page. */
export function hideComments(): void {
  wanted = null
  queue = queue.then(settle, settle)
}

async function settle(): Promise<void> {
  const want = wanted
  if (up && want && up.target === want.target && up.scope === want.scope) return
  if (up) takeDown()
  if (!want) return
  const [list, voice] = await Promise.all([
    getJson<{ comments: unknown[] }>(`/api/kit/comments?page=${encodeURIComponent(want.target)}`),
    getJson<{ voice: boolean }>('/api/kit/voice'),
  ])
  if (wanted !== want) return // another goal or document came meanwhile: the next turn of the queue puts that one up
  const data = {
    me: { who: 'You', side: 'team' },
    page: want.target,
    post: '/api/kit/comments',
    done: '/api/kit/comments/{id}/done',
    reopen: '/api/kit/comments/{id}/reopen',
    edit: '/api/kit/comments/{id}/edit',
    remove: '/api/kit/comments/{id}/delete',
    list: `/api/kit/comments?page=${encodeURIComponent(want.target)}`,
    comments: list?.comments ?? [],
    teamToggle: false,
    seenBefore: since(),
    ...(voice?.voice ? { voice: '/api/kit/voice', voiceLive: '/api/kit/voice/live' } : {}),
    ...(TOKEN ? { headers: AUTH } : {}),
  }
  const tag = document.createElement('script')
  tag.type = 'application/json'
  tag.id = 'kkc-data'
  tag.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
  document.body.append(tag)
  const script = document.createElement('script')
  script.src = kitUrl
  script.dataset.scope = want.scope
  script.dataset.page = `/${want.target}`
  script.dataset.role = 'comment-kit'
  const loaded = new Promise<void>((done) => {
    script.addEventListener('load', () => done(), { once: true })
    script.addEventListener('error', () => done(), { once: true })
  })
  up = want
  commentKit.target = want.target
  document.body.append(script)
  await loaded
  const kit = window.kkComments
  if (!kit) return
  await kit.ready
  if (up === want) commentKit.threads = counted(kit.threads())
}

function takeDown(): void {
  try { window.kkComments?.destroy() } catch { /* the kit is gone with its page */ }
  document.getElementById('kkc-data')?.remove()
  for (const script of document.querySelectorAll('script[data-role="comment-kit"]')) script.remove()
  up = null
  commentKit.target = null
  commentKit.threads = []
  commentKit.list = false
  commentKit.drafting = false
}

/** The goals and documents whose words show, in the order they came: the last one still there has the kit, so a
 *  document opened in a window over an open goal takes it, and gives it back when it closes. */
const claims: Array<{ target: CommentTarget; scope: string }> = []

/** A goal's or a document's words show: the kit goes on them, marking only inside `scope`. Returns the way to let go. */
export function claimComments(target: CommentTarget, scope: string): () => void {
  const claim = { target, scope }
  claims.push(claim)
  showComments(target, scope)
  return () => {
    const at = claims.indexOf(claim)
    if (at < 0) return
    claims.splice(at, 1)
    const last = claims[claims.length - 1]
    if (last) showComments(last.target, last.scope)
    else hideComments()
  }
}

/* One press or key does one thing. A click on words with a comment opens it, and is then no click on the words (the notes
   would start an edit); an Esc that closes the kit's list or comment closes nothing under it (the open goal would close).
   The kit takes keys and clicks on the document while they go down, and does not mark them taken; this listener, there
   before it, counts them, so the board can tell afterwards whether the kit acted on the one being handled. */
let inputs = 0
let actedOn = -1
for (const name of ['click', 'keydown']) document.addEventListener(name, () => { inputs += 1 }, true)

/** The kit opened or closed something on the click or key being handled. */
export function kitActedOnThisInput(): boolean {
  return actedOn === inputs
}

/** Counts again from what the server has now: after the agent was asked to look at the comments (Check again), what
 *  it answered and resolved counts at once. The kit's own list catches up at its next look (every 20 seconds), so a list
 *  or a comment open in it stays as it is. */
export async function reloadComments(): Promise<void> {
  const target = commentKit.target
  if (!target) return
  const list = await getJson<{ comments: ServerComment[] }>(`/api/kit/comments?page=${encodeURIComponent(target)}`)
  if (list && commentKit.target === target) commentKit.threads = countedFromServer(list.comments)
}

/** The list of comments, from the count on the goal or above the document. */
export function openCommentList(): void {
  window.kkComments?.open()
}

export function closeCommentList(): void {
  if (commentKit.list) window.kkComments?.close()
}

/** A comment on the whole goal or document, from the goal's menu. Until the kit can start one itself, its list opens,
 *  where «+» starts it. */
export function commentOnWhole(): void {
  const kit = window.kkComments
  if (!kit) return
  if (kit.compose) kit.compose()
  else kit.open()
}

/** How many comments are open on `target`; 0 while the kit is on something else. */
export function openCommentCount(target: CommentTarget): number {
  return commentKit.target === target ? commentKit.threads.filter((t) => t.open).length : 0
}

/** The open comments on `target` whose last word is the person's: the agent has not answered them yet. */
export function unansweredComments(target: CommentTarget): KitThread[] {
  return commentKit.target === target ? commentKit.threads.filter((t) => t.open && !t.answered) : []
}

/** An event from inside the kit. The kit lives in a shadow root, so a key or press in it reaches the page's listeners with
 *  the kit's own element as its target, never the field inside: to the board it is a press on nothing in particular. The
 *  kit keeps its keys from bubbling past it, but the board's capturing listeners run before it, and a press bubbles. */
export function fromKit(event: Event): boolean {
  const target = event.target
  return target instanceof Element && target.localName === 'kk-comments'
}

function onKitEvent(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string; threads?: RawThread[] }>).detail ?? {}
  switch (event.type) {
    case 'kkc:ready':
    case 'kkc:change':
      if (up && detail.threads) commentKit.threads = counted(detail.threads)
      break
    case 'kkc:open':
      actedOn = inputs
      if (detail.kind === 'list') commentKit.list = true
      if (detail.kind === 'draft') commentKit.drafting = true
      break
    case 'kkc:close':
      actedOn = inputs
      if (detail.kind === 'list') commentKit.list = false
      if (detail.kind === 'draft') commentKit.drafting = false
      break
  }
}
for (const name of ['kkc:ready', 'kkc:change', 'kkc:open', 'kkc:close']) document.addEventListener(name, onKitEvent)
