// The number of each source in a message: 1 for the first source the answer cites, 2 for the next, the same number
// every time a source comes back. The chips in the text and the list of the source panel both read it, so they
// agree. Framework-free.
import type { Locator, Message } from '../thread.ts';

export function citationNumbers(message: Message): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>();
  for (const part of message.parts) {
    if (part.type !== 'text') continue;
    // By where the cited passage starts; two that start together keep the order the stream gave them.
    for (const citation of part.citations.toSorted((a, b) => a.start - b.start)) {
      if (!numbers.has(citation.sourceId)) numbers.set(citation.sourceId, numbers.size + 1);
    }
  }
  return numbers;
}

/** Milliseconds as a time a player shows: `0:05`, `1:02:05`. */
function clock(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const [hours, minutes, rest] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  const two = (value: number): string => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`;
}

/**
 * Where in its source a citation points, in a few signs every language reads (the panel puts it after "Location:"):
 * a range of characters, `p. 3, § 7.2`, a span of time, the sheet, row and column of a cell. A kind this version does
 * not know is nothing.
 */
export function locatorText(locator: Locator): string {
  switch (locator.kind) {
    case 'text':
    case 'message':
      return `${locator.start}–${locator.end}`;
    case 'page':
      return locator.clause === undefined ? `p. ${locator.page}` : `p. ${locator.page}, § ${locator.clause}`;
    case 'media':
      return `${clock(locator.startMs)}–${clock(locator.endMs)}`;
    case 'table':
      return `${locator.sheet}, ${locator.rowId}, ${locator.column}`;
    default:
      return '';
  }
}
