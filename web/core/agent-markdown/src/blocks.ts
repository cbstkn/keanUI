// The text of a part cut into blocks by one pass over its lines. A block ends
// at a blank line, except inside a fence, a `$$` block (with math) or an HTML
// block that runs to its end marker, and except where what follows the blank
// line goes on with the block: an indented line, or a list item after a block
// that holds a list. Only a complete line can start a new block where it may
// still go on with the one before; the last line without its newline belongs
// to the open tail. Every block but the last is closed and never changes as
// the text grows.
import { bare, closes, isBlank, opens, type Construct } from './lines.ts';

export interface Block {
  /** The block's index, as a string: blocks only append. */
  readonly key: string;
  /** The block's text, from its first line to its last line that is not blank. */
  readonly source: string;
  /** False for the last block, which may still grow. */
  readonly closed: boolean;
  /** Where the block starts in the whole text, in UTF-16 units. */
  readonly offset: number;
}

const LIST_ITEM = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
/** A line being written that may still become a list item. */
const LIST_ITEM_START = /^ {0,3}(?:[-+*]|\d{1,9}[.)]?)$/;

interface Building {
  readonly start: number;
  /** End of the last line, blank lines inside a construct included. */
  end: number;
  /** End of the last line that is not blank. */
  last: number;
  list: boolean;
}

export function splitBlocks(markdown: string, options: { readonly math?: boolean } = {}): readonly Block[] {
  const math = options.math === true;
  const blocks: Block[] = [];
  const push = (block: Building, closed: boolean, inside: boolean) => {
    const end = closed || !inside ? block.last : block.end;
    blocks.push({ key: String(blocks.length), source: markdown.slice(block.start, end), closed, offset: block.start });
  };

  let current: Building | undefined;
  let open: Construct | undefined;
  let blankSince = false;
  for (let at = 0; at < markdown.length; ) {
    const newline = markdown.indexOf('\n', at);
    const complete = newline !== -1;
    const line = bare(markdown.slice(at, complete ? newline : markdown.length));
    const end = at + line.length;
    const next = complete ? newline + 1 : markdown.length;

    if (current !== undefined && open !== undefined) {
      const state = closes(open, line);
      if (state !== 'ended') {
        current.end = end;
        if (!isBlank(line)) current.last = end;
        if (state === 'closed') open = undefined;
        at = next;
        continue;
      }
      // A less indented line ends the list item and the fence inside it.
      open = undefined;
      blankSince = current.last < current.end;
      current.end = current.last;
    }

    if (complete && isBlank(line)) {
      if (current !== undefined) blankSince = true;
      at = next;
      continue;
    }

    if (current === undefined) {
      current = { start: at, end, last: end, list: false };
    } else if (blankSince) {
      const goesOn = /^[ \t]/.test(line) || (current.list && (LIST_ITEM.test(line) || (!complete && LIST_ITEM_START.test(line))));
      if (!goesOn) {
        push(current, true, false);
        current = { start: at, end, last: end, list: false };
      }
    }
    blankSince = false;
    current.end = end;
    current.last = end;
    if (LIST_ITEM.test(line)) current.list = true;
    open = opens(line, math);
    at = next;
  }
  if (current !== undefined) push(current, false, open !== undefined);
  return blocks;
}
