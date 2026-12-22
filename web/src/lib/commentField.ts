/* One black field (docs/design/comments-kit.md): when the kit opens a comment to write, a thread to answer or the voice, the
   board's field flies right into it; after a comment it stays there as the kit's round button; it flies home when the board
   needs it (focus comes back to it: a letter typed on the board, ⌘K, a press) or when the goal or document closes. Let go
   before any comment was left, it flies straight back out of the card. While the voice is on, the round button is its stop,
   the kit's own, and the field waits until the list the voice ends in has closed. On a phone it does not fly: the kit's card
   or list takes its place. A kit that cannot hide its own button (no `dock`) leaves the field at home. */
import { timing } from './motion'
import { commentKit } from './commentKit'
import { watch } from '../reactivity'

type Box = { left: number; top: number; width: number; height: number }
/** A box as the kit gives it (and as a DOMRect has it too). */
type Rect = { x: number; y: number; width: number; height: number }
/** What the kit says when a card opens, stands (`kkc:place`, with its box) or closes: `swap` when another takes its place
    at once (for the voice's card: the round button, where the voice goes on), `sent` when it closed with a comment sent. */
type KitDetail = { kind?: string; rect?: Rect; swap?: boolean; sent?: boolean }

const ROOT = document.documentElement
const ATTR = 'data-comment-field'
/** A card or the list is open: what stands under it in a narrow window waits out of its way (docCheck.css). */
const CARD = 'data-comment-card'
/** The kit's own width for a phone. */
const phone = (): boolean => window.matchMedia('(max-width: 600px)').matches
/** The corners of the kit's comment card. */
const CARD_RADIUS = 24
/** The kit's cards that are the field itself: a comment being written, a thread with its reply, the voice before it starts. */
const FIELD_KINDS = new Set(['draft', 'thread', 'call'])
/** How long an opened card waits out of sight for the kit to say where it stands (`kkc:place`); a kit that never says
    it is flown to by the box it gave on opening. */
const PLACE_WAIT = 250
/** How long the kit takes to fade a card it closes. */
const CARD_FADE = 200
/** How long after the voice the kit takes at most (470 ms) to open the list of what was said; no list by then, and nothing
    was. */
const LIST_WAIT = 520
const detailOf = (event: Event): KitDetail => (event as CustomEvent<KitDetail>).detail ?? {}
const isField = (detail: KitDetail): boolean => !!detail.kind && FIELD_KINDS.has(detail.kind)

let away = false
/** A comment was left since the field went away. */
let leftOne = false
/** A card one types in is open. */
let writing = false
/** The voice's card has gone into the round button: the voice goes on with its stop there. */
let tucked = false
/** The voice ended with nothing left so far (a timer): the kit may still open its list. */
let ending = 0
let landing: Promise<void> | null = null
/** The field while it flies: a flight still under way turns back from where it is. */
let flight: HTMLElement | null = null
/** A card opened and not yet placed (a timer): it waits out of sight until the kit gives its box. */
let placing = 0
/** The box the kit gave on opening, before the card settled. */
let opened: Box | null = null

const shape = (): HTMLElement | null => document.querySelector<HTMLElement>('.circle-field__shape')
const boxOf = (rect: Rect): Box => ({ left: rect.x, top: rect.y, width: rect.width, height: rect.height })
const usable = (box: Box | null | undefined): box is Box => !!box && box.width > 0 && box.height > 0

/** A black shape over everything, from one box to the other: the field on its way. */
function fly(from: Box, to: Box, fromRadius: number, toRadius: number): Promise<void> {
  flight?.getAnimations().forEach((run) => run.cancel())
  const shapeOnTheWay = document.createElement('div')
  shapeOnTheWay.className = 'comment-field-flight'
  shapeOnTheWay.setAttribute('aria-hidden', 'true')
  document.body.append(shapeOnTheWay)
  flight = shapeOnTheWay
  const frame = (box: Box, radius: number) => ({
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: `${radius}px`,
  })
  const run = shapeOnTheWay.animate([frame(from, fromRadius), frame(to, toRadius)], timing('back', 'large', { fill: 'forwards' }))
  return run.finished.then(() => undefined, () => undefined).finally(() => {
    shapeOnTheWay.remove()
    if (flight === shapeOnTheWay) flight = null
  })
}

/** Where a flight under way stands now, and its corners. */
function midway(): { box: Box; radius: number } | null {
  if (!flight) return null
  return { box: boxOf(flight.getBoundingClientRect()), radius: parseFloat(getComputedStyle(flight).borderTopLeftRadius) || 0 }
}

/** The kit stays out of sight while the field flies to it, so one black thing moves. Transparent, not hidden: a hidden
    field would lose the caret, and the first letters typed would go to the board. */
function hideKit(hidden: boolean): void {
  const host = document.querySelector<HTMLElement>('kk-comments')
  // The kit's host sets `all: initial !important`, so only an important value holds.
  if (host) host.style.setProperty('opacity', hidden ? '0' : '1', 'important')
}

function go(card: Box | null): void {
  if (away) return
  away = true
  leftOne = false
  const from = shape()
  ROOT.setAttribute(ATTR, 'away')
  if (!from || !usable(card)) return
  const turning = midway()
  const start = turning?.box ?? boxOf(from.getBoundingClientRect())
  hideKit(true)
  landing = fly(start, card, turning?.radius ?? start.height / 2, CARD_RADIUS).finally(() => {
    if (away) hideKit(false)
    landing = null
  })
}

/** Home from the kit's round button, or from the card that just closed (`card`, as the kit last gave it). */
function home(card: Box | null = null): void {
  if (!away) return
  away = false
  const button = window.kkComments?.dock?.(false)
  const to = shape()
  const back = () => ROOT.removeAttribute(ATTR)
  const turning = midway()
  const fromButton = !turning && !!button && usable(boxOf(button))
  const start = turning?.box ?? (fromButton ? boxOf(button) : card)
  if (!to || !usable(start)) { back(); return }
  const end = boxOf(to.getBoundingClientRect())
  if (!fromButton) hideKit(true)  // the closing card leaves at once: the field flies back out of it
  const radius = turning?.radius ?? (fromButton ? start.height / 2 : CARD_RADIUS)
  void fly(start, end, radius, end.height / 2).finally(() => {
    if (away) return  // it was called away again on the way
    hideKit(false)
    back()
  })
}

/** The card waiting for its box shows where it is after all, and the field stays home; a card closing first is let fade
    out of sight (`after`). */
function stopPlacing(after = 0): void {
  if (!placing) return
  window.clearTimeout(placing)
  placing = 0
  const show = () => { if (!away && !placing) hideKit(false) }
  if (after) window.setTimeout(show, after)
  else show()
}

function onOpen(event: Event): void {
  const detail = detailOf(event)
  window.clearTimeout(ending)
  ending = 0
  writing = isField(detail) && detail.kind !== 'call'
  ROOT.setAttribute(CARD, '')
  if (phone()) { ROOT.setAttribute(ATTR, 'here'); return }
  if (!isField(detail)) return
  if (!window.kkComments?.dock) return
  if (away) { window.kkComments.dock(false); return }  // the card is the field while it is open: no round button beside it
  hideKit(true)
  opened = detail.rect ? boxOf(detail.rect) : null
  window.clearTimeout(placing)
  placing = window.setTimeout(() => {
    if (!opened) { stopPlacing(); return }
    placing = 0
    go(opened)
  }, PLACE_WAIT)
}

function onPlace(event: Event): void {
  const detail = detailOf(event)
  if (!placing || !isField(detail) || !detail.rect) return
  window.clearTimeout(placing)
  placing = 0
  go(boxOf(detail.rect))
}

function onChange(): void {
  if (away) leftOne = true
}

/** No card is open any more: the field rests as the kit's round button once a comment was left, else it goes home, out of
    the card that closed last (`card`). */
function rest(card: Box | null = null): void {
  if (!away || writing || commentKit.voice) return
  if (!leftOne) { home(card); return }
  const show = () => { if (away && !writing && !commentKit.voice) window.kkComments?.dock?.(true) }
  if (landing) void landing.then(show)
  else show()
}

function onClose(event: Event): void {
  const detail = detailOf(event)
  const intoButton = !!detail.swap && detail.kind === 'call' && commentKit.voice
  if (detail.swap && !intoButton) return // another card is taking its place
  ROOT.removeAttribute(CARD)
  if (intoButton) { tucked = true; return }
  stopPlacing(CARD_FADE)
  writing = false
  if (detail.sent) leftOne = true
  if (ROOT.getAttribute(ATTR) === 'here') { ROOT.removeAttribute(ATTR); return }
  rest(isField(detail) && detail.rect ? boxOf(detail.rect) : null)
}

/** The voice started or ended. Ended while its card was still up, it is that card's close that says where the field goes. */
function onVoice(): void {
  if (commentKit.voice || !tucked) return
  tucked = false
  if (away) window.kkComments?.dock?.(true) // the stop is the comments' button again
  // What was said may still be on its way to the server: then the list opens, and its closing decides.
  ending = window.setTimeout(() => {
    ending = 0
    if (commentKit.list) return
    if (ROOT.getAttribute(ATTR) === 'here') ROOT.removeAttribute(ATTR)
    else rest()
  }, LIST_WAIT)
}

function onFocusIn(event: FocusEvent): void {
  if (away && !writing && event.target instanceof Element && event.target.closest('.circle-field')) home()
}

document.addEventListener('kkc:open', onOpen)
document.addEventListener('kkc:place', onPlace)
document.addEventListener('kkc:change', onChange)
document.addEventListener('kkc:close', onClose)
document.addEventListener('kkc:voice', onVoice)
document.addEventListener('kkc:hide', () => home()) // the \ key put the comments away, and the round button with them
document.addEventListener('focusin', onFocusIn, true)
// The goal or document closed: the kit and its button went with it, so the field is simply home.
watch(() => commentKit.target, (target) => {
  if (target) return
  window.clearTimeout(placing)
  window.clearTimeout(ending)
  placing = 0
  ending = 0
  away = false
  writing = false
  tucked = false
  ROOT.removeAttribute(ATTR)
  ROOT.removeAttribute(CARD)
})
