// What a single line opens or closes among the constructs that may hold blank
// lines: fenced code, `$$` math (when math is on) and the HTML blocks that run
// to an end marker. Both the block scanner and the tail repair use it, so that
// they agree on where a construct is open. Quotes are not followed: a blank
// line ends a quote and everything open inside it.

export type Construct =
  | {
      readonly kind: 'fence' | 'math';
      /** The marker character and how many of it open the construct. */
      readonly char: '`' | '~' | '$';
      readonly size: number;
      /** Columns before the marker. */
      readonly indent: number;
      /** For a fence opened on a list item's line: the item's content column; -1 at the top level. */
      readonly content: number;
    }
  | { readonly kind: 'html'; readonly end: RegExp };

const TOP_FENCE = /^( {0,3})(`{3,}|~{3,}|\${2,})(.*)$/;
const ITEM_FENCE = /^( {0,3}(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)+)( {0,3})(`{3,}|~{3,}|\${2,})(.*)$/;
const HTML_STARTS: readonly (readonly [RegExp, RegExp])[] = [
  [/^ {0,3}<(?:script|pre|style|textarea)(?=[\s>]|$)/i, /<\/(?:script|pre|style|textarea)>/i],
  [/^ {0,3}<!--/, /-->/],
  [/^ {0,3}<\?/, /\?>/],
  [/^ {0,3}<!\[CDATA\[/, /\]\]>/],
  [/^ {0,3}<![A-Za-z]/, />/],
];

/** The line without a carriage return at its end. */
export const bare = (line: string): string => (line.endsWith('\r') ? line.slice(0, -1) : line);

/** Leading spaces of a line, a tab counting as one. */
export const indentOf = (line: string): number => (/^[ \t]*/.exec(line) as RegExpExecArray)[0].length;

/** Whether the line has nothing but spaces and tabs. */
export const isBlank = (line: string): boolean => /^[ \t\r]*$/.test(line);

function fence(marker: string, info: string, indent: number, content: number, math: boolean): Construct | undefined {
  const char = marker[0] as '`' | '~' | '$';
  if (char === '$') {
    if (!math || info.includes('$')) return undefined;
    return { kind: 'math', char, size: marker.length, indent, content };
  }
  if (char === '`' && info.includes('`')) return undefined;
  return { kind: 'fence', char, size: marker.length, indent, content };
}

/** The construct this line opens, if any. */
export function opens(raw: string, math: boolean): Construct | undefined {
  const line = bare(raw);
  const top = TOP_FENCE.exec(line);
  if (top) return fence(top[2] as string, top[3] as string, (top[1] as string).length, -1, math);
  const item = ITEM_FENCE.exec(line);
  if (item) {
    const prefix = item[1] as string;
    return fence(item[3] as string, item[4] as string, prefix.length + (item[2] as string).length, prefix.length, math);
  }
  for (const [start, end] of HTML_STARTS) {
    const match = start.exec(line);
    if (match) return end.test(line.slice(match[0].length)) ? undefined : { kind: 'html', end };
  }
  return undefined;
}

/**
 * What a line inside an open construct does to it: `inside` keeps it open,
 * `closed` is its closing line, `ended` means the line is outside it (a fence
 * of a list item meets a line indented less than the item's content) and the
 * line must be read again as an ordinary line.
 */
export function closes(construct: Construct, raw: string): 'inside' | 'closed' | 'ended' {
  const line = bare(raw);
  if (construct.kind === 'html') return construct.end.test(line) ? 'closed' : 'inside';
  const indent = indentOf(line);
  if (construct.content >= 0 && !isBlank(line) && indent < construct.content) return 'ended';
  const limit = construct.content >= 0 ? construct.content + 3 : 3;
  if (indent > limit) return 'inside';
  const rest = line.slice(indent);
  let size = 0;
  while (rest[size] === construct.char) size += 1;
  return size >= construct.size && /^[ \t]*$/.test(rest.slice(size)) ? 'closed' : 'inside';
}

/**
 * The line that closes a fence or math block. It takes the opener's indent
 * (or the item's content column), so that it also closes a fence that a list
 * item holds. An HTML block needs none: it is dropped as it is.
 */
export function closer(construct: Extract<Construct, { readonly kind: 'fence' | 'math' }>): string {
  return `${' '.repeat(construct.content >= 0 ? construct.content : construct.indent)}${construct.char.repeat(construct.size)}`;
}

/** The construct still open after these lines, if any. */
export function openAtEnd(lines: readonly string[], math: boolean): Construct | undefined {
  let open: Construct | undefined;
  for (const line of lines) {
    if (open !== undefined) {
      const state = closes(open, line);
      if (state === 'inside') continue;
      open = undefined;
      if (state === 'closed') continue;
    }
    open = opens(line, math);
  }
  return open;
}
