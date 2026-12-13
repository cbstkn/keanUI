// The open tail of a streaming answer, made well-formed before it is parsed,
// so that half a construct never shows its markers as text. An open fence or
// `$$` block is closed. A table header without its delimiter row yet is left
// out. In the last paragraph (or heading, item or table row): an unfinished
// link shows its words and an unfinished image nothing; a marker at the very
// end that opens nothing yet is dropped; open code (and math, when math is
// on), emphasis, strong and strikethrough are closed at the end, innermost
// first. A bracket pair at the very end is a link whose address has not
// arrived yet, so it shows its words. Repairing is applied
// until nothing changes, so repairing twice is repairing once, and a
// well-formed source comes back as it is.
import { bare, closer, isBlank, openAtEnd } from './lines.ts';

export interface RepairOptions {
  /** Whether `$$` blocks and `$` spans are math, as in the policy. */
  readonly math?: boolean;
}

const QUOTES = /^(?:[ \t]{0,3}>[ \t]?)*/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const FENCE_LINE = /^[ \t]{0,3}(?:`{3,}|~{3,})/;
const MATH_LINE = /^[ \t]{0,3}\$\$/;
const HEADING = /^[ \t]{0,3}#{1,6}(?:[ \t]+|$)/;
const ITEM = /^[ \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)+(?:\[[ xX]\](?:[ \t]+|$))?/;
const PIPE = /^[ \t]{0,3}\|/;
const DELIMITER_CELL = /^[ \t]*:?-+:?[ \t]*$/;
/** How far back the last paragraph is followed. */
const MAX_CONTEXT_LINES = 64;

type Kind = 'structure' | 'table' | 'heading' | 'item' | 'plain';

/** What a line is, and where its inline content starts. */
function classify(raw: string, math: boolean): { readonly kind: Kind; readonly prefix: number } {
  const line = bare(raw);
  const quotes = (QUOTES.exec(line) as RegExpExecArray)[0].length;
  const rest = line.slice(quotes);
  if (isBlank(rest) || THEMATIC_BREAK.test(rest) || SETEXT_UNDERLINE.test(rest) || FENCE_LINE.test(rest) || (math && MATH_LINE.test(rest))) {
    return { kind: 'structure', prefix: quotes };
  }
  if (PIPE.test(rest)) return { kind: 'table', prefix: quotes };
  const heading = HEADING.exec(rest);
  if (heading) return { kind: 'heading', prefix: quotes + heading[0].length };
  const item = ITEM.exec(rest);
  if (item) return { kind: 'item', prefix: quotes + item[0].length };
  return { kind: 'plain', prefix: quotes };
}

// ---------------------------------------------------------------- tables

const unquoted = (raw: string) => {
  const line = bare(raw);
  return line.slice((QUOTES.exec(line) as RegExpExecArray)[0].length);
};

function cells(raw: string): string[] {
  let row = unquoted(raw).trim();
  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|') && !row.endsWith('\\|')) row = row.slice(0, -1);
  return row.split(/(?<!\\)\|/);
}

/** Whether line `index` is a delimiter row for the line above it, which makes them a table. */
function delimits(lines: readonly string[], index: number): boolean {
  const above = lines[index - 1];
  if (above === undefined || isBlank(unquoted(above))) return false;
  const row = cells(lines[index] as string);
  return row.every((cell) => DELIMITER_CELL.test(cell)) && row.length === cells(above).length;
}

/** Whether line `index`, which starts with a pipe, is part of a table that has its delimiter row. */
function inTable(lines: readonly string[], index: number): boolean {
  for (let line = index; line >= 1; line -= 1) {
    if (delimits(lines, line)) return true;
    if (!PIPE.test(unquoted(lines[line - 1] as string))) return false;
  }
  return false;
}

// ---------------------------------------------------------------- inline

const WHITESPACE = /\s/u;
const PUNCTUATION = /[\p{P}\p{S}]/u;
const WORD = /[\p{L}\p{N}]/u;
const AUTOLINK_OR_TAG =
  /<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^\s<>]*>|<[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+>|<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<!--[\s\S]*?-->/y;
const BARE_URL = /(?:https?:\/\/|www\.)[^\s<]*/y;

const before = (text: string, at: number): string => {
  if (at <= 0) return '';
  const code = text.charCodeAt(at - 1);
  return code >= 0xdc00 && code <= 0xdfff && at >= 2 ? text.slice(at - 2, at) : (text[at - 1] as string);
};
const after = (text: string, at: number): string => {
  const code = text.codePointAt(at);
  return code === undefined ? '' : String.fromCodePoint(code);
};
const isSpace = (char: string) => char === '' || WHITESPACE.test(char);
const isPunctuation = (char: string) => char !== '' && PUNCTUATION.test(char);

function runLength(text: string, at: number, char: string): number {
  let end = at;
  while (text[end] === char) end += 1;
  return end - at;
}

/** Where the next run of exactly `size` of `char` starts, from `from`; -1 when there is none. */
function findRun(text: string, from: number, char: string, size: number): number {
  for (let at = text.indexOf(char, from); at !== -1; ) {
    const length = runLength(text, at, char);
    if (length === size) return at;
    at = text.indexOf(char, at + length);
  }
  return -1;
}

/** The `)` that closes a link destination opened before `from`; -1 when it has not arrived. */
function parenClose(text: string, from: number): number {
  let depth = 1;
  for (let at = from; at < text.length; at += 1) {
    const char = text[at];
    if (char === '\\') at += 1;
    else if (char === '(') depth += 1;
    else if (char === ')' && (depth -= 1) === 0) return at;
  }
  return -1;
}

/** The `]` that closes a reference label opened before `from`; -1 when it has not arrived. */
function bracketClose(text: string, from: number): number {
  for (let at = from; at < text.length; at += 1) {
    if (text[at] === '\\') at += 1;
    else if (text[at] === ']') return at;
  }
  return -1;
}

interface Bracket {
  readonly at: number;
  readonly image: boolean;
}

interface Delimiter {
  readonly char: string;
  /** What is left of the run to open with. */
  size: number;
  /** The run's length as written, for the rule of three. */
  readonly length: number;
  readonly at: number;
  readonly canClose: boolean;
}

interface Scan {
  /** A link or image whose `](…` or `][…` has not closed. */
  readonly unfinished?: { readonly open: Bracket; readonly close: number };
  /** Brackets that no `]` matched. */
  readonly brackets: readonly Bracket[];
  /** A code span (or, with math, a math span) that has not closed. */
  readonly code?: { readonly at: number; readonly size: number; readonly char: string };
  /** Emphasis, strong and strikethrough still open, innermost last. */
  readonly stack: readonly Delimiter[];
  /** Whether a run that ends at the end of the text closed something. */
  readonly closedAtEnd: boolean;
}

/**
 * One pass over inline text, close to CommonMark's: escapes, code spans, math
 * spans, autolinks, tags and bare addresses are skipped; brackets are matched
 * and followed into their destination or label; delimiter runs open and close
 * by the flanking rules. The pass stops where an open code span or an
 * unfinished link begins, since what follows belongs to it.
 */
function scan(text: string, math: boolean): Scan {
  const brackets: Bracket[] = [];
  const stack: Delimiter[] = [];
  let closedAtEnd = false;

  const delimiter = (char: string, at: number, length: number) => {
    const previous = before(text, at);
    const next = after(text, at + length);
    const left = !isSpace(next) && (!isPunctuation(next) || isSpace(previous) || isPunctuation(previous));
    const right = !isSpace(previous) && (!isPunctuation(previous) || isSpace(next) || isPunctuation(next));
    const canOpen = char === '_' ? left && (!right || isPunctuation(previous)) : left;
    const canClose = char === '_' ? right && (!left || isPunctuation(next)) : right;
    let remaining = length;
    let closed = false;
    if (canClose) {
      for (let index = stack.length - 1; index >= 0 && remaining > 0; index -= 1) {
        const opener = stack[index] as Delimiter;
        if (opener.char !== char) continue;
        if (char === '~' ? opener.size !== remaining : (opener.canClose || canOpen) && (opener.length + length) % 3 === 0 && (opener.length % 3 !== 0 || length % 3 !== 0)) {
          continue;
        }
        const take = char === '~' ? 2 : opener.size >= 2 && remaining >= 2 ? 2 : 1;
        opener.size -= take;
        remaining -= take;
        closed = true;
        // Openers inside the matched pair are left as text.
        stack.length = opener.size === 0 ? index : index + 1;
        index = stack.length;
      }
    }
    if (remaining > 0 && canOpen) stack.push({ char, size: remaining, length, at, canClose });
    if (closed && at + length === text.length) closedAtEnd = true;
  };

  // Delimiters inside a finished link's text cannot close outside it.
  const confine = (bracket: Bracket) => {
    while ((stack.at(-1)?.at ?? -1) > bracket.at) stack.pop();
  };

  for (let at = 0; at < text.length; ) {
    const char = text[at] as string;
    if (char === '\\') {
      at += 2;
    } else if (char === '`' || (char === '$' && math)) {
      const size = runLength(text, at, char);
      const close = findRun(text, at + size, char, size);
      if (close === -1) {
        return { brackets, code: { at, size, char }, stack, closedAtEnd };
      } else {
        at = close + size;
        if (at === text.length) closedAtEnd = true;
      }
    } else if (char === '<' && ((AUTOLINK_OR_TAG.lastIndex = at), AUTOLINK_OR_TAG.test(text))) {
      at = AUTOLINK_OR_TAG.lastIndex;
    } else if ((char === 'h' || char === 'w') && !WORD.test(before(text, at)) && ((BARE_URL.lastIndex = at), BARE_URL.test(text))) {
      let end = BARE_URL.lastIndex;
      // An address ends before trailing punctuation, as in GFM.
      while (end > at && /[?!.,:*_~'"]/.test(text[end - 1] as string)) end -= 1;
      at = end;
    } else if (char === '!' && text[at + 1] === '[') {
      brackets.push({ at, image: true });
      at += 2;
    } else if (char === '[') {
      brackets.push({ at, image: false });
      at += 1;
    } else if (char === ']' && brackets.length > 0) {
      const open = brackets.pop() as Bracket;
      const follower = text[at + 1];
      // `[words]` at the very end is a link whose address is still to come.
      if (at + 1 === text.length) return { unfinished: { open, close: at }, brackets, stack, closedAtEnd };
      if (follower === '(' || follower === '[') {
        const close = follower === '(' ? parenClose(text, at + 2) : bracketClose(text, at + 2);
        if (close === -1) return { unfinished: { open, close: at }, brackets, stack, closedAtEnd };
        confine(open);
        at = close + 1;
      } else {
        at += 1;
      }
    } else if (char === '*' || char === '_' || char === '~') {
      const length = runLength(text, at, char);
      // Strikethrough takes two tildes; one or three are text.
      if (char !== '~' || length === 2) delimiter(char, at, length);
      at += length;
    } else {
      at += 1;
    }
  }
  return { brackets, stack, closedAtEnd };
}

/** Unfinished links become their words, unfinished images nothing, unmatched brackets go. */
function dropBrackets(text: string, found: Scan): string {
  let cut = text.length;
  const removed: number[] = [];
  if (found.unfinished !== undefined) {
    const { open, close } = found.unfinished;
    if (open.image) cut = open.at;
    else {
      cut = close;
      removed.push(open.at);
    }
  }
  for (const bracket of found.brackets) {
    if (bracket.image) cut = Math.min(cut, bracket.at);
    else removed.push(bracket.at);
  }
  let out = text.slice(0, cut);
  for (const at of removed.filter((index) => index < cut).sort((a, b) => b - a)) out = out.slice(0, at) + out.slice(at + 1);
  return out;
}

function repairInline(text: string, math: boolean): string {
  const markers = math ? '*_~`$' : '*_~`';
  let current = text;
  for (;;) {
    const found = scan(current, math);
    if (found.unfinished !== undefined || found.brackets.length > 0) {
      current = dropBrackets(current, found);
      continue;
    }
    const { code } = found;
    // An open code span with nothing in it yet is its marker only.
    if (code !== undefined && current.slice(code.at + code.size).trim() === '') {
      current = current.slice(0, code.at);
      continue;
    }
    const last = current.at(-1) ?? '';
    if (code === undefined && last !== '' && markers.includes(last) && !found.closedAtEnd) {
      let start = current.length - 1;
      while (current[start - 1] === last) start -= 1;
      current = current.slice(0, start);
      continue;
    }
    const trimmed = current.trimEnd();
    // A span that ends in its own marker closes after a space, or the runs would join.
    let closers = code === undefined ? '' : `${trimmed.endsWith(code.char) ? ' ' : ''}${code.char.repeat(code.size)}`;
    for (let index = found.stack.length - 1; index >= 0; index -= 1) {
      const opener = found.stack[index] as Delimiter;
      closers += opener.char.repeat(opener.size);
    }
    return closers === '' ? current : `${trimmed}${closers}`;
  }
}

// ---------------------------------------------------------------- the tail

function repairOnce(source: string, math: boolean): string {
  const lines = source.split('\n');
  const open = openAtEnd(lines, math);
  if (open !== undefined) {
    return open.kind === 'html' ? source : `${source}${source.endsWith('\n') ? '' : '\n'}${closer(open)}`;
  }

  let last = lines.length - 1;
  while (last >= 0 && isBlank(lines[last] as string)) last -= 1;
  if (last < 0) return source;

  // A row that starts with a pipe and has no delimiter row cannot be a table yet.
  if (PIPE.test(unquoted(lines[last] as string)) && !inTable(lines, last)) return lines.slice(0, last).join('\n');

  const kind = classify(lines[last] as string, math);
  if (kind.kind === 'structure') return source;
  let first = last;
  let prefix = kind.prefix;
  if (kind.kind === 'plain') {
    for (let index = last - 1; index >= Math.max(0, last - MAX_CONTEXT_LINES); index -= 1) {
      const line = classify(lines[index] as string, math);
      if (line.kind === 'structure' || line.kind === 'table' || line.kind === 'heading') break;
      first = index;
      prefix = line.prefix;
      if (line.kind === 'item') break;
    }
  }
  let start = 0;
  for (let index = 0; index < first; index += 1) start += (lines[index] as string).length + 1;
  start += prefix;
  let end = start - prefix;
  for (let index = first; index <= last; index += 1) end += (lines[index] as string).length + 1;
  end -= 1;
  return `${source.slice(0, start)}${repairInline(source.slice(start, end), math)}${source.slice(end)}`;
}

/** `repairTail` with its number of passes bounded. Internal: a test holds the bound. */
export function repairPasses(source: string, math: boolean, passes: number): string {
  let current = source;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = repairOnce(current, math);
    if (next === current) return current;
    current = next;
  }
  return current;
}

/** The open tail of a streaming answer, made well-formed. Idempotent; a well-formed source is returned unchanged. */
export function repairTail(source: string, options: RepairOptions = {}): string {
  // A pass only closes, drops or shortens; the bound is a guard, never reached in the properties.
  return typeof source === 'string' ? repairPasses(source, options.math === true, 16) : '';
}
