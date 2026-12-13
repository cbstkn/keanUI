// One block of markdown to the closed tree. micromark parses it (CommonMark,
// the GFM pieces we use one by one, and math when the policy turns it on);
// the syntax tree is then copied node by node into the kinds of `nodes.ts`.
// Links and images pass the policy, references resolve through the same
// checks, raw HTML is dropped, and a block too deep, too large or too costly to
// parse becomes one paragraph of its own text. Nothing here throws.
import { fromMarkdown, type Options } from 'mdast-util-from-markdown';
import { gfmAutolinkLiteralFromMarkdown } from 'mdast-util-gfm-autolink-literal';
import { gfmStrikethroughFromMarkdown } from 'mdast-util-gfm-strikethrough';
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table';
import { gfmTaskListItemFromMarkdown } from 'mdast-util-gfm-task-list-item';
import { mathFromMarkdown } from 'mdast-util-math';
import { gfmAutolinkLiteral } from 'micromark-extension-gfm-autolink-literal';
import { gfmStrikethrough } from 'micromark-extension-gfm-strikethrough';
import { gfmTable } from 'micromark-extension-gfm-table';
import { gfmTaskListItem } from 'micromark-extension-gfm-task-list-item';
import { math } from 'micromark-extension-math';

import type { Pos, SafeBlock, SafeInline, SafeListItem, SafeNode } from './nodes.ts';
import type { RenderPolicy } from './policy.ts';
import { NO_RULES_OFF, type RulesOff } from './rules.ts';
import { checkImage, checkLink } from './url.ts';

export interface ParseContext {
  /** Where the block starts in the whole text of the part; added to every position. */
  readonly offset?: number;
  /** The definitions of earlier blocks, as `collectDefinitions` gives them. */
  readonly definitions?: string;
}

export interface Parsed {
  readonly nodes: SafeNode[];
  /** True when the block was shown as its own text: over a limit, or not parsed. */
  readonly degraded: boolean;
}

type Root = ReturnType<typeof fromMarkdown>;
type MdNode = Root | Root['children'][number];
type Of<T extends MdNode['type']> = Extract<MdNode, { type: T }>;

class LimitExceeded extends Error {}

let plainSyntax: Options | undefined;
let mathSyntax: Options | undefined;

function syntax(withMath: boolean): Options {
  const build = (): Options => ({
    // One tilde stays text: "~5 to ~10 minutes" is not struck through.
    extensions: [gfmTable(), gfmStrikethrough({ singleTilde: false }), gfmTaskListItem(), gfmAutolinkLiteral(), ...(withMath ? [math()] : [])],
    mdastExtensions: [
      gfmTableFromMarkdown(),
      gfmStrikethroughFromMarkdown(),
      gfmTaskListItemFromMarkdown(),
      gfmAutolinkLiteralFromMarkdown(),
      ...(withMath ? [mathFromMarkdown()] : []),
    ],
  });
  return withMath ? (mathSyntax ??= build()) : (plainSyntax ??= build());
}

// Bidi controls and marks, and zero-width characters, except a joiner between
// emoji (a family, a profession, a skin tone).
const INVISIBLE =
  /[\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]|(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|\u200D(?!\p{Extended_Pictographic})/gu;
const LANG = /^[a-z0-9+#.-]{1,32}$/i;

/** Link text without what could hide or reorder it. */
export const cleanText = (text: string): string => text.replace(INVISIBLE, '');

function clean(node: SafeInline): SafeInline {
  if ('text' in node) return { ...node, text: cleanText(node.text) };
  if (node.type === 'emphasis' || node.type === 'strong' || node.type === 'delete') return { ...node, children: node.children.map(clean) };
  return node;
}

// The parser spends time that grows faster than the text on some inputs (a
// paragraph of thousands of nested emphasis markers, or lists nested hundreds
// deep, take seconds). Before parsing, a line scan outside fenced code
// degrades a block when a line opens more levels of quotes and lists than the
// depth limit (a list counts two: the list and its item) or is indented more
// than four columns per level of the limit before a list marker or quote; when
// a paragraph holds more delimiter runs than max(64, maxNodes / 8); or when
// the block has more table pipes than four times the node limit (a table with
// that many pipes has more cells than the limit allows).
const FENCE = /^(?:[ >]|[-+*][ \t]|\d{1,9}[.)][ \t])*(`{3,}|~{3,})/;
const CONTAINER = /^ {0,3}(?:(>)[ \t]?|(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$))/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const BLANK = /^[ >]*$/;
const LIST_ITEM = /^[ >]*(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)/;
const HEADING = /^[ >]*#{1,6}(?:[ \t]|$)/;
const DELIMITER_ROW = /^[ >|:\-\t]*$/;
const RUNS = /[*_~]+|\[/g;
const PIPE = /(?<!\\)\|/g;

/** Levels of quotes and lists a line opens before its content, counted up to one past the limit. */
function nesting(line: string, maxDepth: number): number {
  if (THEMATIC_BREAK.test(line)) return 0;
  let depth = 0;
  let rest = line;
  for (let match = CONTAINER.exec(rest); match !== null && depth <= maxDepth; match = CONTAINER.exec(rest)) {
    depth += match[1] === undefined ? 2 : 1;
    rest = rest.slice(match[0].length);
  }
  return depth;
}

function tooDeep(line: string, maxDepth: number): boolean {
  const content = line.trimStart();
  return nesting(line, maxDepth) > maxDepth || (line.length - content.length > 4 * maxDepth && nesting(content, maxDepth) > 0);
}

function overBudget(source: string, policy: RenderPolicy, off: RulesOff): boolean {
  const runBudget = Math.max(64, Math.floor(policy.maxNodes / 8));
  let fence = '';
  let runs = 0;
  let pipes = 0;
  let table = false;
  for (const line of source.split(/\r\n?|\n/)) {
    const marker = FENCE.exec(line)?.[1];
    if (fence !== '') {
      if (marker !== undefined && marker[0] === fence[0] && marker.length >= fence.length) fence = '';
      continue;
    }
    if (marker !== undefined) {
      fence = marker;
      runs = 0;
      table = false;
      continue;
    }
    if (!off('max-depth') && tooDeep(line, policy.maxDepth)) return true;
    if (off('max-nodes')) continue;
    if (BLANK.test(line)) {
      runs = 0;
      table = false;
      continue;
    }
    // A list item, a heading and each row of a table are inline content of their own.
    if (table || LIST_ITEM.test(line) || HEADING.test(line)) runs = 0;
    if (!table && line.includes('|') && line.includes('-') && DELIMITER_ROW.test(line)) table = true;
    runs += line.match(RUNS)?.length ?? 0;
    pipes += line.match(PIPE)?.length ?? 0;
    if (runs > runBudget || pipes > 4 * policy.maxNodes) return true;
  }
  return false;
}

function definitionUrls(root: Root): Map<string, string> {
  const urls = new Map<string, string>();
  const stack: MdNode[] = [root];
  for (let node = stack.pop(); node !== undefined; node = stack.pop()) {
    if (node.type === 'definition' && !urls.has(node.identifier)) urls.set(node.identifier, node.url);
    if ('children' in node) for (let index = node.children.length - 1; index >= 0; index -= 1) stack.push(node.children[index] as MdNode);
  }
  return urls;
}

function convert(root: Root, own: readonly MdNode[], policy: RenderPolicy, off: RulesOff, shift: number): SafeBlock[] {
  let count = 0;
  let definitions: Map<string, string> | undefined;

  // Every node counts once and is checked before its children are built, so a
  // limit stops the descent instead of finding it after.
  const enter = (depth: number) => {
    if (depth > policy.maxDepth && !off('max-depth')) throw new LimitExceeded();
    count += 1;
    if (count > policy.maxNodes && !off('max-nodes')) throw new LimitExceeded();
  };

  const pos = (node: MdNode): { pos?: Pos } => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    return start === undefined || end === undefined ? {} : { pos: [start + shift, end + shift] };
  };

  const definition = (identifier: string) => (definitions ??= definitionUrls(root)).get(identifier) ?? '';

  const link = (url: string, children: readonly MdNode[], depth: number, reference: boolean): SafeInline[] => {
    const checked = reference && off('references') ? { href: url, host: '', external: true } : checkLink(url, policy.links, off);
    // A refused link is its text: the words stay, the address goes.
    if (checked === null) return inlines(children, depth);
    enter(depth);
    const inner = inlines(children, depth + 1);
    return [{ type: 'link', href: checked.href, host: checked.host, external: checked.external, children: off('link-text') ? inner : inner.map(clean) }];
  };

  const image = (url: string, alt: string | null | undefined, depth: number, reference: boolean): SafeInline[] => {
    enter(depth);
    const text = off('link-text') ? (alt ?? '') : cleanText(alt ?? '');
    const src = reference && off('references') ? url : checkImage(url, policy.images, off);
    // A blocked image keeps its words; the browser is never given its address.
    return [src === null ? { type: 'blockedImage', alt: text } : { type: 'image', src, alt: text }];
  };

  const inline = (node: MdNode, depth: number): SafeInline[] => {
    switch (node.type) {
      case 'text':
        enter(depth);
        return [{ type: 'text', text: node.value, ...pos(node) }];
      case 'emphasis':
      case 'strong':
      case 'delete':
        enter(depth);
        return [{ type: node.type, children: inlines(node.children, depth + 1) }];
      case 'inlineCode':
      case 'inlineMath':
        enter(depth);
        return [{ type: node.type, text: node.value, ...pos(node) }];
      case 'break':
        enter(depth);
        return [{ type: 'break' }];
      case 'link':
        return link(node.url, node.children, depth, false);
      case 'linkReference':
        return link(definition(node.identifier), node.children, depth, true);
      case 'image':
        return image(node.url, node.alt, depth, false);
      case 'imageReference':
        return image(definition(node.identifier), node.alt, depth, true);
      case 'html':
        if (!off('raw-html')) return [];
        enter(depth);
        return [{ type: 'text', text: node.value, ...pos(node) }];
      default:
        return [];
    }
  };

  const inlines = (children: readonly MdNode[], depth: number): SafeInline[] => children.flatMap((child) => inline(child, depth));

  const listItem = (node: Of<'listItem'>, depth: number): SafeListItem => {
    enter(depth);
    const children = blocks(node.children, depth + 1);
    return typeof node.checked === 'boolean' ? { checked: node.checked, children } : { children };
  };

  const table = (node: Of<'table'>, depth: number): SafeBlock => {
    enter(depth);
    const [head, ...body] = node.children;
    const columns = head?.children.length ?? 0;
    // Rows are as wide as the header: a missing cell is empty, an extra one is ignored (GFM).
    const row = (source: Of<'tableRow'> | undefined) =>
      Array.from({ length: columns }, (_, column) => {
        enter(depth + 1);
        return inlines(source?.children[column]?.children ?? [], depth + 2);
      });
    return {
      type: 'table',
      align: Array.from({ length: columns }, (_, column) => node.align?.[column] ?? null),
      header: row(head),
      rows: body.map(row),
    };
  };

  const block = (node: MdNode, depth: number): SafeBlock | undefined => {
    switch (node.type) {
      case 'paragraph': {
        enter(depth);
        const children = inlines(node.children, depth + 1);
        // A paragraph that held only HTML is gone with it.
        return children.length === 0 ? undefined : { type: 'paragraph', children };
      }
      case 'heading':
        enter(depth);
        return { type: 'heading', level: node.depth, children: inlines(node.children, depth + 1) };
      case 'thematicBreak':
        enter(depth);
        return { type: 'rule' };
      case 'blockquote':
        enter(depth);
        return { type: 'blockquote', children: blocks(node.children, depth + 1) };
      case 'list': {
        enter(depth);
        const ordered = node.ordered === true;
        const items = node.children.map((item) => listItem(item, depth + 1));
        return { type: 'list', ordered, ...(ordered && typeof node.start === 'number' ? { start: node.start } : {}), items };
      }
      case 'code': {
        enter(depth);
        const lang = typeof node.lang === 'string' && (off('code-lang') || LANG.test(node.lang)) ? node.lang : undefined;
        return { type: 'code', ...(lang === undefined ? {} : { lang }), text: node.value };
      }
      case 'math':
        enter(depth);
        return { type: 'math', text: node.value };
      case 'table':
        return table(node, depth);
      case 'html':
        if (!off('raw-html')) return undefined;
        enter(depth);
        enter(depth + 1);
        return { type: 'paragraph', children: [{ type: 'text', text: node.value, ...pos(node) }] };
      default:
        // Definitions never render; nothing else is drawn.
        return undefined;
    }
  };

  const blocks = (children: readonly MdNode[], depth: number): SafeBlock[] =>
    children.flatMap((child) => {
      const converted = block(child, depth);
      return converted === undefined ? [] : [converted];
    });

  return blocks(own, 1);
}

function degrade(source: string, offset: number): Parsed {
  return { nodes: [{ type: 'paragraph', children: [{ type: 'text', text: source, pos: [offset, offset + source.length] }] }], degraded: true };
}

/** `parseBlock` with what the tests need: whether the block was degraded, and rules switched off. Internal. */
export function parseDetailed(source: string, policy: RenderPolicy, context: ParseContext = {}, off: RulesOff = NO_RULES_OFF): Parsed {
  const offset = Number.isSafeInteger(context.offset) && (context.offset as number) >= 0 ? (context.offset as number) : 0;
  if (typeof source !== 'string' || source === '') return { nodes: [], degraded: false };
  try {
    if (overBudget(source, policy, off)) return degrade(source, offset);
    // Earlier definitions go first, so that an open construct of the block cannot swallow them.
    const definitions = context.definitions ? collectDefinitions(context.definitions) : '';
    const base = definitions === '' ? 0 : definitions.length + 2;
    const root = fromMarkdown(base === 0 ? source : `${definitions}\n\n${source}`, syntax(policy.math));
    const own = root.children.filter((child) => (child.position?.start.offset ?? 0) >= base);
    return { nodes: convert(root, own, policy, off, offset - base), degraded: false };
  } catch {
    // Over a limit, or anything unexpected: the block is shown as its own text.
    return degrade(source, offset);
  }
}

/** One block of markdown as a tree of the closed kinds, under a policy. Never throws. */
export function parseBlock(source: string, policy: RenderPolicy, context: ParseContext = {}): SafeNode[] {
  return parseDetailed(source, policy, context).nodes;
}

/**
 * The definitions of a block (`[label]: address`), one per line in document
 * order, rewritten so that they parse back the same; '' when there are none.
 * The addresses are not checked here: a reference meets the policy where it
 * is used.
 */
export function collectDefinitions(source: string): string {
  return [...definitionLines(source).values()].join('\n');
}

/** The definitions of a block by label, each as the line `collectDefinitions` writes. Internal: the stream keeps them per block. */
export function definitionLines(source: string): Map<string, string> {
  const lines = new Map<string, string>();
  if (typeof source !== 'string' || !source.includes('[')) return lines;
  for (const [identifier, url] of definitionUrls(fromMarkdown(source))) {
    lines.set(identifier, `[${identifier}]: <${url.replaceAll(/[\\<>&]/g, '\\$&')}>`);
  }
  return lines;
}
