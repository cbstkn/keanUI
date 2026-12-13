// Properties over documents made of the constructs the package supports:
// headings, paragraphs with marks and links, tight and loose lists, quotes,
// fences, tables, rules and math. Cutting a document into blocks never changes
// its tree; repairing any prefix is stable and gives only the closed kinds;
// however the text arrives, the stream ends where one update ends; citations
// never change the words and give one chip per citation that lands on text.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { splitBlocks } from '../src/blocks.ts';
import { applyCitations, type CitationRange } from '../src/citations.ts';
import { NODE_KINDS, type SafeNode } from '../src/nodes.ts';
import { parseBlock } from '../src/parse.ts';
import { renderPolicy } from '../src/policy.ts';
import { repairTail } from '../src/repair.ts';
import { createMarkdownStream } from '../src/stream.ts';
import { plainText } from '../src/text.ts';
import { kindsOf, nodesOf } from './oracle.ts';

const PLAIN = renderPolicy({ math: false });
const MATH = renderPolicy({ math: true });

const word = fc.constantFrom('alpha', 'beta', 'gamma', 'fee', 'note', 'one', '30', 'days', 'renewal', 'é', '👍');

function inline(math: boolean): fc.Arbitrary<string> {
  const marks = [
    word,
    word.map((w) => `*${w}*`),
    word.map((w) => `_${w}_`),
    word.map((w) => `**${w}**`),
    word.map((w) => `~~${w}~~`),
    word.map((w) => `\`${w}\``),
    word.map((w) => `[${w}](https://docs.example.com/${encodeURIComponent(w)})`),
    fc.tuple(word, word).map(([a, b]) => `**${a} *${b}***`),
  ];
  return fc.oneof(...marks, ...(math ? [word.map((w) => `$${w}$`)] : []));
}

const sentence = (math: boolean) => fc.array(inline(math), { minLength: 1, maxLength: 5 }).map((parts) => parts.join(' '));

function block(math: boolean): fc.Arbitrary<string> {
  const line = sentence(math);
  const lines = (min: number, max: number) => fc.array(line, { minLength: min, maxLength: max });
  const codeLine = fc.constantFrom('const a = 1;', '', '  indented', '# not a heading', '- not a list', '**not strong**', '| not | a table |');
  const cells = (columns: number) => fc.array(word, { minLength: columns, maxLength: columns }).map((row) => `| ${row.join(' | ')} |`);
  const table = fc.integer({ min: 1, max: 3 }).chain((columns) =>
    fc.tuple(cells(columns), fc.array(cells(columns), { maxLength: 3 })).map(([header, rows]) => [header, `|${'---|'.repeat(columns)}`, ...rows].join('\n')),
  );
  const blocks = [
    lines(1, 3).map((ls) => ls.join('\n')),
    fc.tuple(fc.integer({ min: 1, max: 6 }), line).map(([level, text]) => `${'#'.repeat(level)} ${text}`),
    lines(1, 4).map((ls) => ls.map((l) => `- ${l}`).join('\n')),
    lines(1, 4).map((ls) => ls.map((l, i) => `${i + 1}. ${l}`).join('\n')),
    lines(2, 4).map((ls) => ls.map((l) => `- ${l}`).join('\n\n')),
    fc.tuple(lines(2, 3), line).map(([ls, more]) => `${ls.map((l) => `* ${l}`).join('\n\n')}\n\n  ${more}`),
    lines(1, 3).map((ls) => ls.map((l) => `> ${l}`).join('\n')),
    fc
      .tuple(fc.constantFrom('```', '~~~', '````'), fc.constantFrom('', 'ts', 'sh'), fc.array(codeLine, { maxLength: 5 }))
      .map(([fence, lang, code]) => `${fence}${lang}\n${code.join('\n')}${code.length > 0 ? '\n' : ''}${fence}`),
    table,
    fc.constantFrom('---', '***', '___'),
    ...(math ? [fc.array(fc.constantFrom('x^2', '', '\\frac{a}{b}'), { maxLength: 3 }).map((ls) => `$$\n${ls.join('\n')}${ls.length > 0 ? '\n' : ''}$$`)] : []),
  ];
  return fc.oneof(...blocks);
}

const documents = (math: boolean) => fc.array(block(math), { minLength: 1, maxLength: 7 }).map((parts) => parts.join('\n\n'));
const both = fc.boolean().chain((math) => documents(math).map((markdown) => ({ markdown, math, policy: math ? MATH : PLAIN })));

function assertKinds(nodes: readonly SafeNode[], context: string) {
  for (const kind of kindsOf(nodes)) assert.ok(NODE_KINDS.includes(kind), `${kind} in ${context}`);
}

/** Leaves that carry a source range, for an oracle of which citations land on text. */
function leaves(nodes: readonly SafeNode[]): (readonly [number, number])[] {
  return [...nodesOf(nodes, 'text'), ...nodesOf(nodes, 'inlineCode'), ...nodesOf(nodes, 'inlineMath')].flatMap((leaf) =>
    leaf.pos === undefined ? [] : [leaf.pos],
  );
}

const RUNS = { numRuns: 60 };

describe('properties', () => {
  test('the trees of the blocks, put together, are the tree of the whole document', () => {
    fc.assert(
      fc.property(both, ({ markdown, math, policy }) => {
        const pieces = splitBlocks(markdown, { math }).flatMap((piece) => parseBlock(piece.source, policy, { offset: piece.offset }));
        assert.deepEqual(pieces, parseBlock(markdown, policy));
      }),
      RUNS,
    );
  });

  test('the closed blocks of every prefix are the first blocks of the whole document', () => {
    fc.assert(
      fc.property(both, fc.nat(), ({ markdown, math }, seed) => {
        const whole = splitBlocks(markdown, { math });
        const end = seed % (markdown.length + 1);
        const closed = splitBlocks(markdown.slice(0, end), { math }).filter((piece) => piece.closed);
        assert.deepEqual(closed, whole.slice(0, closed.length).map((piece) => ({ ...piece, closed: true })));
      }),
      { numRuns: 200 },
    );
  });

  test('for every prefix, repairing the tail is stable and its tree has only the closed kinds', () => {
    fc.assert(
      fc.property(both, ({ markdown, math, policy }) => {
        for (let end = 0; end <= markdown.length; end += 1) {
          const tail = splitBlocks(markdown.slice(0, end), { math }).at(-1)?.source ?? '';
          const repaired = repairTail(tail, { math });
          assert.equal(repairTail(repaired, { math }), repaired, JSON.stringify(tail));
          assertKinds(parseBlock(repaired, policy), JSON.stringify(tail));
        }
      }),
      { numRuns: 40 },
    );
  });

  test('repairing any string of markdown characters is stable', () => {
    const characters = fc.constantFrom('*', '_', '~', '`', '[', ']', '(', ')', '!', '|', '-', '#', '>', '$', '\\', ' ', '\n', 'a', 'b', '1', '.', ':', '<', '/');
    fc.assert(
      fc.property(fc.string({ unit: characters, maxLength: 40 }), fc.boolean(), (source, math) => {
        const repaired = repairTail(source, { math });
        assert.equal(repairTail(repaired, { math }), repaired);
        assertKinds(parseBlock(repaired, math ? MATH : PLAIN), JSON.stringify(source));
      }),
      { numRuns: 2000 },
    );
  });

  test('however the text is cut into chunks, the stream ends with the blocks of one update', () => {
    fc.assert(
      fc.property(both, fc.array(fc.nat(), { maxLength: 12 }), ({ markdown, policy }, cuts) => {
        const stream = createMarkdownStream(policy);
        for (const cut of [...new Set(cuts.map((value) => value % (markdown.length + 1)))].sort((a, b) => a - b)) {
          assertKinds(
            stream.update(markdown.slice(0, cut), { streaming: true }).flatMap((piece) => piece.nodes),
            `cut ${cut}`,
          );
        }
        assert.deepEqual(stream.update(markdown, { streaming: false }), createMarkdownStream(policy).update(markdown, { streaming: false }));
      }),
      RUNS,
    );
  });

  test('citations keep the words and give one chip per citation that lands on text', () => {
    const withCitations = both.chain((document) =>
      fc
        .array(
          fc.tuple(fc.constantFrom('s1', 's2', 's3'), fc.nat({ max: document.markdown.length }), fc.integer({ min: -2, max: 40 })),
          { maxLength: 6 },
        )
        .map((raw) => ({ ...document, citations: raw.map(([sourceId, start, length]): CitationRange => ({ sourceId, start, end: start + length })) })),
    );
    fc.assert(
      fc.property(withCitations, ({ markdown, policy, citations }) => {
        const nodes = parseBlock(markdown, policy);
        const cited = applyCitations(nodes, citations);
        assert.equal(plainText(cited), plainText(nodes));
        const spans = leaves(nodes);
        const landing = citations.filter(({ start, end }) => start < end && spans.some(([from, to]) => from < end && start < to));
        assert.equal(nodesOf(cited, 'citation').length, landing.length);
        assertKinds(cited, markdown);
        for (const link of nodesOf(cited, 'link')) assert.equal(nodesOf(link.children, 'citation').length, 0, 'no chip inside a link');
      }),
      RUNS,
    );
  });

  test('the stream with citations keeps the words of the stream without them', () => {
    const withCitations = both.chain((document) =>
      fc
        .array(fc.tuple(fc.constantFrom('s1', 's2'), fc.nat({ max: document.markdown.length }), fc.integer({ min: 1, max: 60 })), { maxLength: 5 })
        .map((raw) => ({ ...document, citations: raw.map(([sourceId, start, length]): CitationRange => ({ sourceId, start, end: start + length })) })),
    );
    fc.assert(
      fc.property(withCitations, ({ markdown, policy, citations }) => {
        const plain = createMarkdownStream(policy).update(markdown, { streaming: false });
        const cited = createMarkdownStream(policy).update(markdown, { streaming: false, citations });
        assert.equal(plainText(cited.flatMap((piece) => piece.nodes)), plainText(plain.flatMap((piece) => piece.nodes)));
        const spans = leaves(plain.flatMap((piece) => piece.nodes));
        const landing = citations.filter(({ start, end }) => spans.some(([from, to]) => from < end && start < to));
        assert.equal(nodesOf(cited.flatMap((piece) => piece.nodes), 'citation').length, landing.length);
      }),
      RUNS,
    );
  });
});
