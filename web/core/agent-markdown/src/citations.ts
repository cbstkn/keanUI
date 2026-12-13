// Citations index the markdown source of a part in UTF-16 units. A leaf whose
// source range meets a citation is cut where the citation starts and ends,
// never inside a grapheme; the cited pieces are wrapped in `cited` nodes that
// name every source covering them, and a numbered `citation` chip follows the
// piece where each citation ends. Text whose source differs from its words
// (escapes, entities, cleaned link text) cannot be cut by offset, so it is
// cited whole. A chip never goes inside a link: it follows the link. Words
// never change, and a tree that no citation lands on comes back as it is.
import type { Pos, SafeBlock, SafeInline, SafeListItem, SafeNode } from './nodes.ts';

/** A range of the markdown source that a source supports; agent-core's `Citation` fits. */
export interface CitationRange {
  readonly sourceId: string;
  readonly start: number;
  readonly end: number;
}

type Leaf = Extract<SafeInline, { readonly pos?: Pos }>;

interface Landing {
  readonly citation: CitationRange;
  /** Its order among the citations given, to keep chips at one place in that order. */
  readonly order: number;
}

/** How one leaf is cut: the pieces, the sources over each, the chips after each. */
interface Plan {
  readonly bounds: readonly number[];
  readonly sources: readonly (readonly string[])[];
  readonly chips: readonly (readonly CitationRange[])[];
}

const BLOCK_TYPES: ReadonlySet<string> = new Set(['paragraph', 'heading', 'list', 'blockquote', 'code', 'table', 'math', 'rule']);
let graphemes: Intl.Segmenter | undefined;

const isLeaf = (node: SafeInline): node is Leaf & { readonly pos: Pos } =>
  (node.type === 'text' || node.type === 'inlineCode' || node.type === 'inlineMath') && node.pos !== undefined;

const valid = (citation: CitationRange) =>
  typeof citation.sourceId === 'string' &&
  Number.isSafeInteger(citation.start) &&
  Number.isSafeInteger(citation.end) &&
  citation.start >= 0 &&
  citation.start < citation.end;

const meets = (pos: Pos, citation: CitationRange) => pos[0] < citation.end && citation.start < pos[1];

/** The leaves of a tree that carry a source range, in reading order. */
function leaves(nodes: readonly SafeNode[]): (Leaf & { readonly pos: Pos })[] {
  const found: (Leaf & { readonly pos: Pos })[] = [];
  const inline = (node: SafeInline): void => {
    if (isLeaf(node)) found.push(node);
    else if ('children' in node) node.children.forEach(inline);
  };
  const visit = (node: SafeNode): void => {
    if (!BLOCK_TYPES.has(node.type)) return inline(node as SafeInline);
    const block = node as SafeBlock;
    if (block.type === 'list') block.items.forEach((item) => item.children.forEach(visit));
    else if (block.type === 'table') [block.header, ...block.rows].forEach((row) => row.forEach((cell) => cell.forEach(inline)));
    else if ('children' in block) (block.children as readonly SafeNode[]).forEach(visit);
  };
  nodes.forEach(visit);
  return found;
}

/** The source ranges of the leaves of a tree. Internal: the stream uses it to find which block a citation ends in. */
export function leafSpans(nodes: readonly SafeNode[]): Pos[] {
  return leaves(nodes).map((leaf) => leaf.pos);
}

/** Where graphemes of `text` (which starts at `offset`) begin, and its end. */
function graphemeBounds(text: string, offset: number): number[] {
  graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return [...[...graphemes.segment(text)].map((segment) => offset + segment.index), offset + text.length];
}

function plan(leaf: Leaf & { readonly pos: Pos }, over: readonly Landing[], chipsHere: readonly Landing[]): Plan {
  const [from, to] = leaf.pos;
  // Only text whose words are its source can be cut by offset.
  const exact = leaf.type === 'text' && to - from === leaf.text.length;
  let bounds: number[] = [from, to];
  const ranges = new Map<Landing, readonly [number, number]>();
  if (exact) {
    let grid: number[] | undefined;
    const snap = (at: number, forward: boolean) => {
      if (at <= from || at >= to) return Math.min(Math.max(at, from), to);
      grid ??= graphemeBounds(leaf.text, from);
      return forward ? (grid.find((bound) => bound >= at) as number) : (grid.findLast((bound) => bound <= at) as number);
    };
    for (const landing of over) {
      const range = [snap(landing.citation.start, false), snap(landing.citation.end, true)] as const;
      ranges.set(landing, range);
      bounds.push(...range);
    }
    bounds = [...new Set(bounds)].sort((a, b) => a - b);
  } else {
    for (const landing of over) ranges.set(landing, [from, to]);
  }
  const sources: string[][] = [];
  const chips: CitationRange[][] = [];
  for (let index = 0; index + 1 < bounds.length; index += 1) {
    const start = bounds[index] as number;
    const end = bounds[index + 1] as number;
    const covering = over.filter((landing) => {
      const [a, b] = ranges.get(landing) as readonly [number, number];
      return a <= start && end <= b;
    });
    sources.push([...new Set(covering.map((landing) => landing.citation.sourceId))]);
    chips.push(chipsHere.filter((landing) => (ranges.get(landing) as readonly [number, number])[1] === end).map((landing) => landing.citation));
  }
  return { bounds, sources, chips };
}

function cut(leaf: Leaf & { readonly pos: Pos }, how: Plan, numberOf: (sourceId: string) => number): SafeInline[] {
  const out: SafeInline[] = [];
  const whole = how.bounds.length === 2;
  for (let index = 0; index + 1 < how.bounds.length; index += 1) {
    const start = how.bounds[index] as number;
    const end = how.bounds[index + 1] as number;
    const piece: SafeInline = whole ? leaf : { type: 'text', text: leaf.text.slice(start - leaf.pos[0], end - leaf.pos[0]), pos: [start, end] };
    const sourceIds = how.sources[index] as readonly string[];
    out.push(sourceIds.length === 0 ? piece : { type: 'cited', sourceIds, children: [piece] });
    for (const citation of how.chips[index] as readonly CitationRange[]) out.push({ type: 'citation', sourceId: citation.sourceId, number: numberOf(citation.sourceId) });
  }
  return out;
}

/** Chips found inside a link, taken out to follow it. */
function hoist(children: readonly SafeInline[], chips: SafeInline[]): SafeInline[] {
  return children.flatMap((child): SafeInline[] => {
    if (child.type === 'citation') {
      chips.push(child);
      return [];
    }
    if ('children' in child && child.type !== 'link') return [{ ...child, children: hoist(child.children, chips) }];
    return [child];
  });
}

/**
 * `applyCitations` with a choice of which citations get their chip here.
 * Internal: the stream gives a citation that spans blocks its chip only in
 * the last block it lands on.
 */
export function citeNodes(
  nodes: SafeNode[],
  citations: readonly CitationRange[],
  numberOf: ((sourceId: string) => number) | undefined,
  chipHere: (citation: CitationRange) => boolean,
): SafeNode[] {
  const found = leaves(nodes);
  const landings = citations
    .map((citation, order): Landing => ({ citation, order }))
    .filter(({ citation }) => valid(citation) && found.some((leaf) => meets(leaf.pos, citation)));
  if (landings.length === 0) return nodes;

  let number = numberOf;
  if (number === undefined) {
    const numbers = new Map<string, number>();
    for (const { citation } of [...landings].sort((a, b) => a.citation.start - b.citation.start || a.order - b.order)) {
      if (!numbers.has(citation.sourceId)) numbers.set(citation.sourceId, numbers.size + 1);
    }
    number = (sourceId) => numbers.get(sourceId) as number;
  }

  // Each citation's chip follows the last leaf it lands on.
  const plans = new Map<Leaf, Plan>();
  for (const leaf of found) {
    const over = landings.filter(({ citation }) => meets(leaf.pos, citation));
    if (over.length === 0) continue;
    const chipsHere = over.filter(({ citation }) => chipHere(citation) && found.findLast((other) => meets(other.pos, citation)) === leaf);
    plans.set(leaf, plan(leaf, over, chipsHere));
  }

  const numbered = number;
  const inlines = (list: readonly SafeInline[]): readonly SafeInline[] => {
    let changed = false;
    const out = list.flatMap((node) => {
      const result = inline(node);
      if (result.length !== 1 || result[0] !== node) changed = true;
      return result;
    });
    return changed ? out : list;
  };
  const inline = (node: SafeInline): SafeInline[] => {
    if (isLeaf(node)) {
      const how = plans.get(node);
      return how === undefined ? [node] : cut(node, how, numbered);
    }
    if (!('children' in node)) return [node];
    const children = inlines(node.children);
    if (children === node.children) return [node];
    if (node.type !== 'link') return [{ ...node, children }];
    const chips: SafeInline[] = [];
    return [{ ...node, children: hoist(children, chips) }, ...chips];
  };
  const blocks = (list: readonly SafeBlock[]): readonly SafeBlock[] => {
    const out = list.map(block);
    return out.every((node, index) => node === list[index]) ? list : out;
  };
  const item = (entry: SafeListItem): SafeListItem => {
    const children = blocks(entry.children);
    return children === entry.children ? entry : { ...entry, children };
  };
  const row = (cells: readonly (readonly SafeInline[])[]) => {
    const out = cells.map(inlines);
    return out.every((cell, index) => cell === cells[index]) ? cells : out;
  };
  const block = (node: SafeBlock): SafeBlock => {
    switch (node.type) {
      case 'paragraph':
      case 'heading': {
        const children = inlines(node.children);
        return children === node.children ? node : { ...node, children };
      }
      case 'blockquote': {
        const children = blocks(node.children);
        return children === node.children ? node : { ...node, children };
      }
      case 'list': {
        const items = node.items.map(item);
        return items.every((entry, index) => entry === node.items[index]) ? node : { ...node, items };
      }
      case 'table': {
        const header = row(node.header);
        const rows = node.rows.map(row);
        return header === node.header && rows.every((entry, index) => entry === node.rows[index]) ? node : { ...node, header, rows };
      }
      default:
        return node;
    }
  };
  return nodes.flatMap((node): SafeNode[] => (BLOCK_TYPES.has(node.type) ? [block(node as SafeBlock)] : inline(node as SafeInline)));
}

/**
 * The tree with its cited text wrapped in `cited` nodes and a numbered
 * `citation` chip after the end of each citation that lands on text.
 * Numbers come from `numberOf`, or else follow the first appearance of each
 * source in the text. Citations that are empty, reversed, negative,
 * fractional or land on no text are ignored.
 */
export function applyCitations(nodes: SafeNode[], citations: readonly CitationRange[], numberOf?: (sourceId: string) => number): SafeNode[] {
  return citeNodes(nodes, citations, numberOf, () => true);
}
