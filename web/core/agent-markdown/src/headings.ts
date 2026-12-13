// Where the headings of an answer sit in the outline of the page. A heading is placed under the heading of its
// message (`base`), keeps its own level for the look, and never skips a level from the heading before it: an answer
// that starts at `##`, or jumps from `#` to `###`, still reads as an outline (WCAG 1.3.1, axe heading-order).
// Framework-free, so that the other adapter can share it.
import type { SafeNode } from './nodes.ts';

/** The headings of a tree, in the order of the text: in a quotation and in the items of a list too. */
function headings(nodes: readonly SafeNode[], found: SafeNode[] = []): SafeNode[] {
  for (const node of nodes) {
    if (node.type === 'heading') found.push(node);
    else if (node.type === 'blockquote') headings(node.children, found);
    else if (node.type === 'list') for (const item of node.items) headings(item.children, found);
  }
  return found;
}

/**
 * The element level of each heading of a block (by node), and the level of its last heading, given the level of the
 * heading before the block (`after`; the message's own, `base`, before the first). Each is the deeper of the two
 * places it could take, but never more than one below the heading before it, and never past 6.
 */
export function placeHeadings(nodes: readonly SafeNode[], base: number, after: number): { readonly levels: ReadonlyMap<SafeNode, number>; readonly last: number } {
  const levels = new Map<SafeNode, number>();
  let last = after;
  for (const node of headings(nodes)) {
    const own = (node as Extract<SafeNode, { type: 'heading' }>).level;
    last = Math.min(6, base + own, last + 1);
    levels.set(node, last);
  }
  return { levels, last };
}

/** The level of the heading before each block: `base` before the first, then the last heading of the blocks before it. */
export function levelsBefore(blocks: readonly (readonly SafeNode[])[], base: number): number[] {
  let last = base;
  return blocks.map((nodes) => {
    const before = last;
    last = placeHeadings(nodes, base, before).last;
    return before;
  });
}
