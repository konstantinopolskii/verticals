// The steps with no date an opened goal lists after its dated ones (docs/design/checklist-steps.md, `cardFamily.ts`).
// The board carries every direct child of each goal it draws; for any other goal, such as an undated step opened in turn,
// they come from its detail (`detailSurface.ts`).

import { reactive } from '../reactivity'
import type { BoardResponse, GoalCard, GoalDetail } from './api'

/** The board's columns. A goal window, the Inbox and a search list a goal's steps their own way. */
const BOARD_COLUMNS: ReadonlySet<string> = new Set(['day', 'week', 'month', 'quarter', 'year', 'decade', 'life'])

/** The direct children of every goal whose detail was read. */
const fromDetails = reactive<Record<string, GoalCard[]>>({})

export function noteDetail(detail: GoalDetail): void {
  fromDetails[detail.id] = detail.children
}

/** Every direct child of a goal, as the board or else its detail knows them. */
export function stepsOf(board: BoardResponse | null, id: string): GoalCard[] {
  return board?.children[id] ?? fromDetails[id] ?? []
}

/** The steps with no date that a card drawn in `column` lists once it is open. A Life value lists none: under a value they
 *  are its ideas, which its detail keeps apart (`core/ideas.py`). */
export function undatedSteps(
  board: BoardResponse | null, card: { id: string; parentId: string | null }, column: string | null | undefined,
): GoalCard[] {
  if (!column || !BOARD_COLUMNS.has(column) || (column === 'life' && card.parentId === null)) return []
  return stepsOf(board, card.id).filter((goal) => goal.vertical === null)
}

/** A step known only from a detail (a step of an undated step), for the writes that look a goal up on the board. */
export function detailStep(id: string): GoalCard | undefined {
  for (const kids of Object.values(fromDetails)) {
    const hit = kids.find((goal) => goal.id === id)
    if (hit) return hit
  }
  return undefined
}

/** Takes a goal out of the steps read from details, and hands back what puts it back. */
export function liftStep(id: string): () => void {
  const held = Object.entries(fromDetails).filter(([, kids]) => kids.some((goal) => goal.id === id))
  for (const [parent, kids] of held) fromDetails[parent] = kids.filter((goal) => goal.id !== id)
  return () => { for (const [parent, kids] of held) fromDetails[parent] = kids }
}
