// The comments of the document in front (docs/design/doc-comments-inline.md): which document the pills above the field
// speak for, and its threads as the comment kit has them (lib/commentKit.ts). The document claims the kit itself while it
// shows (DocDetail.tsx); these only read it.
import { computed } from '../reactivity'
import { store } from '../store'
import { frontWindow } from './windows'
import { commentKit, type KitThread } from './commentKit'

/** The document in front: the window in the centre when it is one, else the document Documents shows by itself (opened
 *  by its address or a link). A goal's window in front, or no document at all, is none. */
export const frontDocId = computed<string | null>(() => {
  const win = frontWindow.value
  if (win) return win.kind === 'doc' ? win.target : null
  const docs = store.state.docs
  return store.state.activeView === 'docs' && !docs.historyOpen && docs.current ? docs.current.id : null
})

/** Its threads; none while the kit is on something else. */
export const docThreads = computed<KitThread[]>(() => {
  const id = frontDocId.value
  return id && commentKit.target === `doc/${id}` ? commentKit.threads : []
})

export const openThreads = computed(() => docThreads.value.filter((thread) => thread.open))

/** The open comments nobody has answered: the last thing said on them is the person's. The threads are on the server, so
 *  this is still true after a reload or a reopened document (lib/checkAgain.ts offers Check again for them). */
export const unansweredThreads = computed(() => openThreads.value.filter((thread) => !thread.answered))
