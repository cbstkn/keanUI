// The growing text of a part, as rendered blocks. When the text only grows,
// the closed blocks are kept and only the text from the previous tail on is
// cut again. A closed block is parsed once and comes back as the same
// object, so a renderer that compares by identity does no work for it. The
// open tail is repaired and parsed again on each update while streaming, and
// parsed as it is when not; an open fenced code block at the tail is built by
// the scanner, without the parser, so a long code answer costs a slice per
// update. Definitions found in any block reach the blocks that may use them,
// and citations become chips numbered per message.
import { splitBlocks } from './blocks.ts';
import { citeNodes, leafSpans, type CitationRange } from './citations.ts';
import { closes, opens } from './lines.ts';
import type { SafeNode } from './nodes.ts';
import { definitionLines, parseBlock, type ParseContext } from './parse.ts';
import { DEFAULT_POLICY, type RenderPolicy } from './policy.ts';
import { repairTail } from './repair.ts';

export interface RenderedBlock {
  /** The block's index: blocks only append, so a key always names the same block. */
  readonly key: string;
  readonly closed: boolean;
  readonly nodes: readonly SafeNode[];
}

export interface UpdateOptions {
  /** True while the part is still arriving: the tail is repaired before it is parsed. */
  readonly streaming: boolean;
  /** Ranges of the text that sources support, in UTF-16 units. */
  readonly citations?: readonly CitationRange[];
  /** The chip number of a source; by default, the order in which sources first appear. */
  readonly numberOf?: (sourceId: string) => number;
}

export interface MarkdownStream {
  update(text: string, options: UpdateOptions): readonly RenderedBlock[];
  /** Forget the previous text; the next update starts again. */
  reset(): void;
}

/** How a block is parsed; the tests count the work through it. */
export type Parser = (source: string, policy: RenderPolicy, context: ParseContext) => SafeNode[];

interface Parsed {
  /** What was parsed (or, for an open fence, what the scanner built from), and with which definitions. */
  readonly input: string;
  readonly definitions: string;
  readonly nodes: SafeNode[];
}

interface Entry {
  readonly source: string;
  readonly offset: number;
  readonly closed: boolean;
  /** The block's own definitions, by label. */
  readonly definitions: Map<string, string>;
  parsed?: Parsed;
  /** The citations the rendered block was made with, and the block. */
  cited?: { readonly key: string; readonly from: SafeNode[]; readonly block: RenderedBlock };
  /** For an open fence: the language, read once from the opening line by the parser. */
  fence?: { readonly line: string; readonly lang?: string };
}

const NO_DEFINITIONS = new Map<string, string>();
const spanCache = new WeakMap<SafeNode[], ReturnType<typeof leafSpans>>();
const spansOf = (tree: SafeNode[]) => {
  let spans = spanCache.get(tree);
  if (spans === undefined) spanCache.set(tree, (spans = leafSpans(tree)));
  return spans;
};

/** `createMarkdownStream` with the parser given. Internal: the tests count what the parser reads. */
export function createMarkdownStreamWith(policy: RenderPolicy, parse: Parser): MarkdownStream {
  const math = policy.math;
  let previous: string | undefined;
  let entries: Entry[] = [];

  const entry = (source: string, offset: number, closed: boolean, before: Entry | undefined): Entry => {
    if (before !== undefined && before.source === source && before.offset === offset && before.closed === closed) return before;
    // A definition needs `]:`; most blocks have none and are not parsed for them.
    const definitions = before?.source === source ? before.definitions : source.includes(']:') ? definitionLines(source) : NO_DEFINITIONS;
    // A block that starts where it started keeps its last parse, which serves again when the input is the same.
    const same = before?.offset === offset ? before : undefined;
    return { source, offset, closed, definitions, ...(same?.parsed ? { parsed: same.parsed } : {}), ...(same?.fence ? { fence: same.fence } : {}) };
  };

  /** The definitions a block may use: earlier blocks' first, then later blocks' for labels it does not define. */
  const definitionsFor = (index: number): string => {
    if (entries.every((other) => other.definitions.size === 0)) return '';
    const own = (entries[index] as Entry).definitions;
    const lines: string[] = [];
    entries.forEach((other, at) => {
      if (at === index) return;
      for (const [label, line] of other.definitions) if (at < index || !own.has(label)) lines.push(line);
    });
    return lines.join('\n');
  };

  /** An open fenced code block at the tail, built from the text by the scanner. */
  const openFence = (current: Entry, text: string): SafeNode[] | undefined => {
    const lines = current.source.split('\n');
    const opener = opens(lines[0] as string, math);
    if (opener === undefined || opener.kind !== 'fence' || opener.content >= 0) return undefined;
    for (let index = 1; index < lines.length; index += 1) if (closes(opener, lines[index] as string) !== 'inside') return undefined;
    const line = lines[0] as string;
    if (current.fence?.line !== line) {
      const first = parse(line, policy, { offset: current.offset })[0];
      current.fence = { line, ...(first?.type === 'code' && first.lang !== undefined ? { lang: first.lang } : {}) };
    }
    const start = current.offset + line.length + 1;
    let body = text.slice(start);
    if (body.endsWith('\n')) body = body.slice(0, -1);
    const rows = body.split('\n');
    // A line being written that may still close the fence is not code yet.
    const last = rows.at(-1);
    if (!text.endsWith('\n') && last !== undefined && new RegExp(`^ {0,3}\\${opener.char}+$`).test(last)) rows.pop();
    const indent = new RegExp(`^ {0,${opener.indent}}`);
    const code = rows.map((row) => row.replace(indent, '')).join('\n');
    return [{ type: 'code', ...(current.fence.lang === undefined ? {} : { lang: current.fence.lang }), text: code }];
  };

  const nodesOf = (current: Entry, index: number, text: string, streaming: boolean): SafeNode[] => {
    const definitions = current.source.includes('[') ? definitionsFor(index) : '';
    let input = current.source;
    if (!current.closed && streaming) {
      const fence = openFence(current, text);
      if (fence !== undefined) {
        const built = `\u0000${(fence[0] as { text: string }).text}`;
        if (current.parsed?.input !== built) current.parsed = { input: built, definitions: '', nodes: fence };
        return current.parsed.nodes;
      }
      input = repairTail(current.source, { math });
    }
    if (current.parsed?.input !== input || current.parsed.definitions !== definitions) {
      current.parsed = { input, definitions, nodes: parse(input, policy, { offset: current.offset, definitions }) };
    }
    return current.parsed.nodes;
  };

  return {
    update(text, options) {
      // Text that only grew is cut again from the previous tail on; any other text starts again.
      const before = previous !== undefined && text.startsWith(previous) ? entries : [];
      const kept = before.slice(0, -1);
      const from = before.at(-1)?.offset ?? 0;
      entries = [
        ...kept,
        ...splitBlocks(text.slice(from), { math }).map((block, index) => entry(block.source, block.offset + from, block.closed, before[kept.length + index])),
      ];
      previous = text;

      const trees = entries.map((current, index) => nodesOf(current, index, text, options.streaming));
      const citations = (options.citations ?? []).filter((citation) => citation.end > citation.start);
      // Each citation lands in the blocks whose text it meets; its chip goes in the last of them.
      const spans = citations.length === 0 ? [] : trees.map(spansOf);
      const lastBlock = citations.map((citation) => spans.findLastIndex((list) => list.some(([start, end]) => start < citation.end && citation.start < end)));
      let numberOf = options.numberOf;
      if (numberOf === undefined) {
        const numbers = new Map<string, number>();
        const order = citations.map((citation, index) => ({ citation, index })).filter(({ index }) => (lastBlock[index] as number) >= 0);
        for (const { citation } of order.sort((a, b) => a.citation.start - b.citation.start || a.index - b.index)) {
          if (!numbers.has(citation.sourceId)) numbers.set(citation.sourceId, numbers.size + 1);
        }
        numberOf = (sourceId) => numbers.get(sourceId) ?? 0;
      }
      const number = numberOf;

      return entries.map((current, index) => {
        const nodes = trees[index] as SafeNode[];
        const end = entries[index + 1]?.offset ?? Number.POSITIVE_INFINITY;
        const here = citations.filter((citation) => citation.start < end && citation.end > current.offset);
        const chips = new Set(here.filter((citation) => lastBlock[citations.indexOf(citation)] === index));
        const key = JSON.stringify(here.map((citation) => [citation.sourceId, citation.start, citation.end, number(citation.sourceId), chips.has(citation)]));
        const cited = current.cited;
        if (cited !== undefined && cited.key === key && cited.from === nodes && cited.block.closed === current.closed) return cited.block;
        const block: RenderedBlock = {
          key: String(index),
          closed: current.closed,
          nodes: here.length === 0 ? nodes : citeNodes(nodes, here, number, (citation) => chips.has(citation)),
        };
        current.cited = { key, from: nodes, block };
        return block;
      });
    },
    reset() {
      previous = undefined;
      entries = [];
    },
  };
}

/** A stream of rendered blocks for one part's text, under a policy. */
export function createMarkdownStream(policy: RenderPolicy = DEFAULT_POLICY): MarkdownStream {
  return createMarkdownStreamWith(policy, parseBlock);
}
