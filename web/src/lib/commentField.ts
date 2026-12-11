/* One black field (docs/design/comments-kit.md): the board's field and the comment kit's are one. Words selected for a
   comment, the field flies from its place to where the comment is written, on the right. Once a comment is left it stays
   there as the kit's round button, and the next comment is written in it. It flies home when the board needs it again
   (a letter typed on the board, ⌘K, a press where it stood, focus put in it), or when the goal or document closes, which
   takes the comments away. A comment let go before one was left (Esc) sends it home at once. On a phone it flies nowhere:
   the comment's field takes its place at the bottom while the comment is written.

   The kit hides its own button until told (`dock: 'host'`, `kkComments.dock()`), and says where it writes a comment
   (`rect` in `kkc:open`). A kit without them shows its button as it always did, and the field stays at home. */
import { timing } from './motion'
import { commentKit } from './commentKit'
import { watch } from '../reactivity'

type Box = { left: number; top: number; width: number; height: number }
interface Dock {
  dock?: (shown: boolean) => DOMRect | null | undefined
}

const ROOT = document.documentElement
const AWAY = 'data-comment-field'
/** The kit's own width for a phone. */
const phone = (): boolean => window.matchMedia('(max-width: 600px)').matches
/** The comment's card, as the kit draws it on a laptop. */
const CARD_RADIUS = 24

let away = false
let leftOne = false
let writing = false
let landing: Promise<void> | null = null

const shape = (): HTMLElement | null => document.querySelector<HTMLElement>('.circle-field__shape')
const kit = (): Dock | undefined => window.kkComments as (Dock | undefined)
const boxOf = (rect: DOMRect | Box): Box => ({ left: rect.left, top: rect.top, width: rect.width, height: rect.height })
const usable = (box: Box | null | undefined): box is Box => !!box && box.width > 0 && box.height > 0

/** A black shape over everything, from one box to the other: the field on its way. */
function fly(from: Box, to: Box, fromRadius: number, toRadius: number): Promise<void> {
  const flight = document.createElement('div')
  flight.className = 'comment-field-flight'
  flight.setAttribute('aria-hidden', 'true')
  document.body.append(flight)
  const frame = (box: Box, radius: number) => ({
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${radius}px`,
  })
  const run = flight.animate([frame(from, fromRadius), frame(to, toRadius)], timing('back', 'large', { fill: 'forwards' }))
  return run.finished.then(() => undefined, () => undefined).finally(() => flight.remove())
}

/** The kit's card and button stay out of sight while the field flies to them, so one black thing moves. */
function hideKit(hidden: boolean): void {
  const host = document.querySelector<HTMLElement>('kk-comments')
  if (host) host.style.visibility = hidden ? 'hidden' : ''
}

function go(card: Box | null): void {
  if (away) return
  away = true
  leftOne = false
  const from = shape()
  ROOT.setAttribute(AWAY, 'away')
  if (!from || !usable(card)) return
  const start = boxOf(from.getBoundingClientRect())
  hideKit(true)
  landing = fly(start, card, start.height / 2, CARD_RADIUS).finally(() => { hideKit(false); landing = null })
}

function home(): void {
  if (!away) return
  away = false
  const button = kit()?.dock?.(false)
  const to = shape()
  const back = () => ROOT.removeAttribute(AWAY)
  if (!to || !usable(button ? boxOf(button) : null)) { back(); return }
  const end = boxOf(to.getBoundingClientRect())
  const start = boxOf(button as DOMRect)
  void fly(start, end, start.height / 2, end.height / 2).finally(back)
}

function onOpen(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string; rect?: DOMRect | Box }>).detail ?? {}
  if (detail.kind !== 'draft') return
  writing = true
  if (phone()) { ROOT.setAttribute(AWAY, 'here'); return }
  if (!kit()?.dock) return // a kit with its own button always shown: the field stays at home
  go(detail.rect ? boxOf(detail.rect) : null)
}

function onChange(): void {
  if (writing) leftOne = true
}

function onClose(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string }>).detail ?? {}
  if (detail.kind !== 'draft') return
  writing = false
  if (ROOT.getAttribute(AWAY) === 'here') { ROOT.removeAttribute(AWAY); return }
  if (!away) return
  if (!leftOne) { home(); return }
  const show = () => { kit()?.dock?.(true) }
  if (landing) void landing.then(show)
  else show()
}

/* The board wants its field: focus goes into it (a letter typed on the board puts it there, as ⌘K and a press do). */
function onFocusIn(event: FocusEvent): void {
  if (away && !writing && event.target instanceof Element && event.target.closest('.circle-field')) home()
}

document.addEventListener('kkc:open', onOpen)
document.addEventListener('kkc:change', onChange)
document.addEventListener('kkc:close', onClose)
document.addEventListener('focusin', onFocusIn, true)
// The goal or document closed: its comments, and the kit's button with them, are gone; the field is simply home.
watch(() => commentKit.target, (target) => {
  if (target) return
  away = false
  writing = false
  ROOT.removeAttribute(AWAY)
})
