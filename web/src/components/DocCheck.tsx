/* Above the field: the count of the document's comments (the comment kit's list of them on a press) and Check again,
   which hands the comments and edits to the agent; for a report, Send to developers and Improve it in the same row. It
   rises with the field and is out of the way while the conversation is open, a message is typed or a goal is moved. */
import { computed, watch } from '../reactivity'
import { agentChat } from '../lib/agentChat'
import { circle } from '../lib/circle'
import { commandFilter } from '../lib/commandFilter'
import { checkAgain, checkShown } from '../lib/checkAgain'
import { docThreads, frontDocId, openThreads } from '../lib/docComments'
import { closeCommentList, commentKit, openCommentList } from '../lib/commentKit'
import { altHeld, improveIt, improveShown, links, reportShown, sendShown } from '../lib/reportActions'
import { cx, fallthrough } from '../bind'
import { tracked } from '../tracked'
import { useSetup } from '../setup'
import { TransitionGroup } from '../Transition'
import './docCheck.css'

export const DocCheck = tracked(function DocCheck(attrs: Record<string, unknown>) {
  const s = useSetup({}, () => {
    const count = computed(() => openThreads.value.length)
    const resolved = computed(() => docThreads.value.length - count.value)
    /** The document has comments, and none of them is open. */
    const resolvedOnly = computed(() => count.value === 0 && resolved.value > 0)
    const hasThreads = computed(() => docThreads.value.length > 0)
    const label = computed(() => (resolvedOnly.value ? `${resolved.value} resolved` : `${count.value} ${count.value === 1 ? 'comment' : 'comments'}`))
    const name = computed(() => (resolvedOnly.value ? `${resolved.value} resolved ${resolved.value === 1 ? 'comment' : 'comments'}` : undefined))
    const out = computed(() => agentChat.open || !!commandFilter.text || circle.moving)
    const docPills = computed(() => !!frontDocId.value && (hasThreads.value || checkShown.value))
    const shown = computed(() => !out.value && (docPills.value || reportShown.value))
    const listOpen = computed(() => commentKit.list && !!frontDocId.value && commentKit.target === `doc/${frontDocId.value}`)

    // With nothing to stand over the list goes; with only resolved comments left it stays, and shows them.
    watch(shown, (now) => { if (!now) closeCommentList() })

    /** The kit's list of the document's comments: it closes itself with Esc or a press beside it. */
    function toggle(): void {
      if (listOpen.value) closeCommentList()
      else openCommentList()
    }

    /* A pill that goes keeps its place while it fades, out of the row, so the one beside it glides to its new place at once. */
    function holdPlace(el: Element): void {
      const pill = el as HTMLElement
      const home = pill.offsetParent?.getBoundingClientRect()
      const box = pill.getBoundingClientRect()
      if (!home) return
      pill.style.left = `${box.left - home.left}px`
      pill.style.top = `${box.top - home.top}px`
    }

    return { resolvedOnly, hasThreads, label, name, shown, listOpen, toggle, holdPlace }
  })

  if (!s.shown.value) return null
  const listOpen = s.listOpen.value
  const hasThreads = s.hasThreads.value
  const resolvedOnly = s.resolvedOnly.value
  const send = sendShown.value ? links.value : null
  return (
    <div {...fallthrough({ className: 'doc-check', 'data-role': 'doc-check' }, attrs)}>
      <div className="doc-check__row">
        <TransitionGroup name="doc-check-pill" onBeforeLeave={s.holdPlace}>
          {hasThreads ? (
            <button
              key="count"
              type="button"
              className={cx('doc-check__pill doc-check__count', { 'doc-check__count--resolved': resolvedOnly })}
              data-role="doc-comments-count"
              aria-label={s.name.value}
              aria-expanded={listOpen}
              onClick={s.toggle}
            >{!resolvedOnly ? <i className="doc-check__dot" aria-hidden="true"></i> : null}{s.label.value}</button>
          ) : null}
          {checkShown.value ? (
            <button
              key="check"
              type="button"
              className="doc-check__pill doc-check__again"
              data-role="doc-check-again"
              onClick={() => void checkAgain()}
            >Check again</button>
          ) : null}
          {send ? (
            <a
              key="send"
              className="doc-check__pill doc-check__send"
              data-role="report-send"
              href={altHeld.value ? send.mail : send.issue}
              target="_blank"
              rel="noopener noreferrer"
              title="Opens a GitHub issue with this report for you to read and submit. Hold Option for an email draft."
            >{altHeld.value ? 'Send by email' : 'Send to developers'}</a>
          ) : null}
          {improveShown.value ? (
            <button
              key="improve"
              type="button"
              className="doc-check__pill doc-check__improve"
              data-role="report-improve"
              onClick={() => void improveIt()}
            >Improve it</button>
          ) : null}
        </TransitionGroup>
      </div>
    </div>
  )
})
