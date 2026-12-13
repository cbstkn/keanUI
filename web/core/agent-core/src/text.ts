// The wire counts text in Unicode code points; a JavaScript string is indexed
// in UTF-16 code units. The two differ for every character outside the first
// plane (most emoji), so a range is converted once, where it enters the thread.

/**
 * Converts a code-point range `[start, end)` of `text` to UTF-16 indexes.
 * Returns `undefined` when the range is inverted or reaches past the text.
 */
export function toUtf16Range(text: string, start: number, end: number): readonly [start: number, end: number] | undefined {
  if (start > end) return undefined;
  let units = 0;
  let from = -1;
  for (let points = 0; ; points++) {
    if (points === start) from = units;
    if (points === end) return [from, units];
    if (units >= text.length) return undefined;
    const code = text.charCodeAt(units);
    const next = text.charCodeAt(units + 1);
    // A high surrogate followed by a low one is one code point in two units.
    units += code >= 0xd800 && code <= 0xdbff && next >= 0xdc00 && next <= 0xdfff ? 2 : 1;
  }
}
