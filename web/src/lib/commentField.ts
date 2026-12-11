/* One black field (docs/design/comments-kit.md): words selected for a comment, the board's field flies right to where the
   comment is written; after a comment it stays there as the kit's round button; it flies home when the board needs it (focus
   comes back to it: a letter typed on the board, ⌘K, a press) or when the goal or document closes. A comment let go before
   any was left sends it home at once. On a phone it does not fly: the comment takes its place while it is written. A kit
   that cannot hide its own button (no `dock`) leaves the field at home. */
import { timing } from './motion'
import { commentKit } from './commentKit'
import { watch } from '../reactivity'

type Box = { left: number; top: number; width: number; height: number }
/** A box as the kit gives it (and as a DOMRect has it too). */
type Rect = { x: number; y: number; width: number; height: number }

const ROOT = document.documentElement
const ATTR = 'data-comment-field'
/** The kit's own width for a phone. */
const phone = (): boolean => window.matchMedia('(max-width: 600px)').matches
/** The corners of the kit's comment card. */
const CARD_RADIUS = 24

let away = false
let leftOne = false
let writing = false
let landing: Promise<void> | null = null

const shape = (): HTMLElement | null => document.querySelector<HTMLElement>('.circle-field__shape')
const boxOf = (rect: Rect): Box => ({ left: rect.x, top: rect.y, width: rect.width, height: rect.height })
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

/** The kit stays out of sight while the field flies to it, so one black thing moves. */
function hideKit(hidden: boolean): void {
  const host = document.querySelector<HTMLElement>('kk-comments')
  // The kit's host sets `all: initial !important`, so only an important value holds.
  if (host) host.style.setProperty('visibility', hidden ? 'hidden' : 'visible', 'important')
}

function go(card: Box | null): void {
  if (away) return
  away = true
  leftOne = false
  const from = shape()
  ROOT.setAttribute(ATTR, 'away')
  if (!from || !usable(card)) return
  const start = boxOf(from.getBoundingClientRect())
  hideKit(true)
  landing = fly(start, card, start.height / 2, CARD_RADIUS).finally(() => { hideKit(false); landing = null })
}

function home(): void {
  if (!away) return
  away = false
  const button = window.kkComments?.dock?.(false)
  const to = shape()
  const back = () => ROOT.removeAttribute(ATTR)
  if (!to || !button || !usable(boxOf(button))) { back(); return }
  const start = boxOf(button)
  const end = boxOf(to.getBoundingClientRect())
  void fly(start, end, start.height / 2, end.height / 2).finally(back)
}

function onOpen(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string; rect?: Rect }>).detail ?? {}
  if (detail.kind !== 'draft') return
  writing = true
  if (phone()) { ROOT.setAttribute(ATTR, 'here'); return }
  if (!window.kkComments?.dock) return
  go(detail.rect ? boxOf(detail.rect) : null)
}

function onChange(): void {
  if (writing) leftOne = true
}

function onClose(event: Event): void {
  const detail = (event as CustomEvent<{ kind?: string }>).detail ?? {}
  if (detail.kind !== 'draft') return
  writing = false
  if (ROOT.getAttribute(ATTR) === 'here') { ROOT.removeAttribute(ATTR); return }
  if (!away) return
  if (!leftOne) { home(); return }
  const show = () => { window.kkComments?.dock?.(true) }
  if (landing) void landing.then(show)
  else show()
}

function onFocusIn(event: FocusEvent): void {
  if (away && !writing && event.target instanceof Element && event.target.closest('.circle-field')) home()
}

document.addEventListener('kkc:open', onOpen)
document.addEventListener('kkc:change', onChange)
document.addEventListener('kkc:close', onClose)
document.addEventListener('focusin', onFocusIn, true)
// The goal or document closed: the kit and its button went with it, so the field is simply home.
watch(() => commentKit.target, (target) => {
  if (target) return
  away = false
  writing = false
  ROOT.removeAttribute(ATTR)
})
