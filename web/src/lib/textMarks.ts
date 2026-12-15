/** Marks over words in rendered text (lib/docChanges.ts lights what an agent rewrote with them). Comments mark their words
 *  with the comment kit's own highlights now (docs/design/comments-kit.md); this is what was left of the board's. */

/** A text node and where its text starts and ends in the concatenation of all of them. */
export interface FlatTextNode {
  node: Text
  start: number
  end: number
}

/** Wraps the flattened-text range `[start, end)` in one mark (made by `make`) PER TEXT NODE it spans, rather than one
 *  `Range.surroundContents()`: never one element across block boundaries, and no throw on a range that partially contains
 *  a non-Text node (a quote spanning into or out of a `<strong>`). `node.splitText` inserts its return value as the next
 *  sibling in place, so the two splits below (tail first, then head) leave the parts before and after exactly where they
 *  were; only the matched slice is pulled out and wrapped. Several ranges over one list of nodes are wrapped last range
 *  first: a split shortens its node to the part before it, so the offsets of the ranges before it hold. */
export function wrapRange(nodes: FlatTextNode[], start: number, end: number, make: () => HTMLElement): void {
  for (const entry of nodes) {
    if (entry.end <= start || entry.start >= end) continue
    const localStart = Math.max(0, start - entry.start)
    const localEnd = Math.min(entry.node.length, end - entry.start)
    if (localStart >= localEnd) continue
    if (localEnd < entry.node.length) entry.node.splitText(localEnd) // leaves the tail as a sibling
    const target = localStart > 0 ? entry.node.splitText(localStart) : entry.node
    const mark = make()
    target.replaceWith(mark)
    mark.append(target)
  }
}
