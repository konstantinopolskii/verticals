/* Comments run on the comment kit (docs/design/comments-kit.md), copied into `vendor/kk-comments.js` by tools/kit_sync.py.
   It draws itself in a shadow root and talks to /api/kit by itself. This puts it on the goal or document whose words show,
   one at a time, and keeps what the board shows about it: the open count, which comments wait for the agent, whether its
   list or a new comment is open. */
import kitUrl from '../vendor/kk-comments.js?url'
import { reactive } from '../reactivity'

/** What the kit is on: the server's name for the page (verticals/api/routes_kit.py). */
export type CommentTarget = `goal/${string}` | `doc/${string}`

export interface KitThread {
  id: string
  open: boolean
  /** The last word in it is an agent's. */
  answered: boolean
}

export const commentKit = reactive({
  target: null as CommentTarget | null,
  threads: [] as KitThread[],
  /** The kit's list of comments is open. */
  list: false,
  /** A new comment is being written. */
  drafting: false,
  /** The voice is on: the person talks about places on the page, and a click on the words chooses one. */
  voice: false,
})

/** `window.kkComments`; the optional ones come with later kit releases and are used when there. */
export interface KitApi {
  ready: Promise<unknown>
  threads(): RawThread[]
  open(): void
  close(): void
  destroy(): void
  compose?(): void
  /** Shows or hides the kit's own round button (`dock: 'host'`); gives its box. */
  dock?(shown: boolean): DOMRect | null | undefined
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

/* Sent only when the bundle has a token, as lib/api.ts does: the desktop app's gateway adds its own. */
const TOKEN = (import.meta.env.VITE_VERTICALS_TOKEN as string | undefined) ?? ''
const AUTH: Record<string, string> = TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}

/** When this browser first ran the kit: comments older than that count as read, so the notes from before it carry no
 *  unread dot each. */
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

/** A comment as /api/kit gives it: a thread's first message carries the thread's id, replies point at it. */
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

/* One change at a time, each reading the latest ask: a goal opened and closed fast leaves no kit behind, and the kit's file
   never runs without its data (without it the kit saves to a page server the board does not have). */
let wanted: { target: CommentTarget; scope: string } | null = null
let up: { target: CommentTarget; scope: string } | null = null
let queue: Promise<void> = Promise.resolve()

function want(next: typeof wanted): void {
  wanted = next
  queue = queue.then(settle, settle)
}

async function settle(): Promise<void> {
  const ask = wanted
  if (up && ask && up.target === ask.target && up.scope === ask.scope) return
  if (up) takeDown()
  if (!ask) return
  const list = `/api/kit/comments?page=${encodeURIComponent(ask.target)}`
  const [found, voice] = await Promise.all([
    getJson<{ comments: unknown[] }>(list),
    getJson<{ voice: boolean }>('/api/kit/voice'),
  ])
  if (wanted !== ask) return // another goal or document came meanwhile: the queue's next turn puts that one up
  const data = {
    me: { who: 'You', side: 'team' },
    page: ask.target,
    post: '/api/kit/comments',
    done: '/api/kit/comments/{id}/done',
    reopen: '/api/kit/comments/{id}/reopen',
    edit: '/api/kit/comments/{id}/edit',
    remove: '/api/kit/comments/{id}/delete',
    list,
    comments: found?.comments ?? [],
    teamToggle: false,
    dock: 'host',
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
  script.dataset.scope = ask.scope
  script.dataset.page = `/${ask.target}`
  script.dataset.role = 'comment-kit'
  const loaded = new Promise<void>((done) => {
    script.addEventListener('load', () => done(), { once: true })
    script.addEventListener('error', () => done(), { once: true })
  })
  up = ask
  commentKit.target = ask.target
  document.body.append(script)
  await loaded
  const kit = window.kkComments
  if (!kit) return
  await kit.ready
  if (up === ask) commentKit.threads = counted(kit.threads())
}

function takeDown(): void {
  try { window.kkComments?.destroy() } catch { /* already gone */ }
  document.getElementById('kkc-data')?.remove()
  for (const script of document.querySelectorAll('script[data-role="comment-kit"]')) script.remove()
  up = null
  commentKit.target = null
  commentKit.threads = []
  commentKit.list = false
  commentKit.drafting = false
  commentKit.voice = false
}

/* The goals and documents whose words show, in the order they came: the last one still there has the kit, so a document
   window over an open goal takes it and gives it back when it closes. */
const claims: Array<{ target: CommentTarget; scope: string }> = []

/** Puts the kit on `target`, marking only inside `scope`, while its words show. Returns the way to let go. */
export function claimComments(target: CommentTarget, scope: string): () => void {
  const claim = { target, scope }
  claims.push(claim)
  want(claim)
  return () => {
    const at = claims.indexOf(claim)
    if (at < 0) return
    claims.splice(at, 1)
    want(claims[claims.length - 1] ?? null)
  }
}

/* One click or key does one thing. The kit takes them on the document while they go down and leaves them unmarked; this
   listener, there before it, counts them, so the board can tell whether the kit acted on the one it is handling. */
let inputs = 0
let actedOn = -1
for (const name of ['click', 'keydown']) document.addEventListener(name, () => { inputs += 1 }, true)

/** The kit opened or closed something on the click or key being handled: a click on commented words is not one on the
 *  notes, and an Esc that closed a comment closes nothing under it. */
export function kitActedOnThisInput(): boolean {
  return actedOn === inputs
}

/** Counts again from the server, as after Check again; the kit's own list catches up at its next look, so what is open in
 *  it stays open. */
export async function reloadComments(): Promise<void> {
  const target = commentKit.target
  if (!target) return
  const found = await getJson<{ comments: ServerComment[] }>(`/api/kit/comments?page=${encodeURIComponent(target)}`)
  if (found && commentKit.target === target) commentKit.threads = countedFromServer(found.comments)
}

export function openCommentList(): void {
  window.kkComments?.open()
}

export function closeCommentList(): void {
  if (commentKit.list) window.kkComments?.close()
}

/** A comment on the whole goal; a kit that cannot start one opens its list, where «+» does. */
export function commentOnWhole(): void {
  const kit = window.kkComments
  if (kit?.compose) kit.compose()
  else kit?.open()
}

export function openCommentCount(target: CommentTarget): number {
  return commentKit.target === target ? commentKit.threads.filter((t) => t.open).length : 0
}

/** An event from inside the kit: its shadow root makes the kit's own element the target the page sees. */
export function fromKit(event: Event): boolean {
  const target = event.target
  return target instanceof Element && target.localName === 'kk-comments'
}

function onKitEvent(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string; threads?: RawThread[]; on?: boolean }>).detail ?? {}
  switch (event.type) {
    case 'kkc:ready':
    case 'kkc:change':
      if (up && detail.threads) commentKit.threads = counted(detail.threads)
      break
    case 'kkc:open':
    case 'kkc:close': {
      const open = event.type === 'kkc:open'
      actedOn = inputs
      if (detail.kind === 'list') commentKit.list = open
      if (detail.kind === 'draft') commentKit.drafting = open
      break
    }
    case 'kkc:voice': // the Esc that stops it closes nothing else
      actedOn = inputs
      commentKit.voice = !!detail.on
      break
  }
}
for (const name of ['kkc:ready', 'kkc:change', 'kkc:open', 'kkc:close', 'kkc:voice']) document.addEventListener(name, onKitEvent)
