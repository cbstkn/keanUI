// Citations index the markdown source of a part in UTF-16 units. The cited
// text is wrapped in `cited` nodes and a numbered `citation` chip follows the
// end of each range; the words of the tree never change. A range never cuts a
// character or a grapheme in two, a range inside text whose source differs
// from its words (escapes, entities) takes the whole text node, and a chip is
// never put inside a link.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { applyCitations, type CitationRange } from '../src/citations.ts';
import type { SafeInline, SafeNode } from '../src/nodes.ts';
import { parseBlock } from '../src/parse.ts';
import { DEFAULT_POLICY } from '../src/policy.ts';
import { plainText } from '../src/text.ts';
import { nodesOf } from './oracle.ts';

const parse = (source: string) => parseBlock(source, DEFAULT_POLICY);
const text = (value: string, start: number, end = start + value.length): SafeInline => ({ type: 'text', text: value, pos: [start, end] });
const cited = (sourceIds: string[], ...children: SafeInline[]): SafeInline => ({ type: 'cited', sourceIds, children });
const chip = (sourceId: string, number: number): SafeInline => ({ type: 'citation', sourceId, number });
const paragraph = (nodes: readonly SafeNode[]) => {
  const [first] = nodes;
  assert.ok(first?.type === 'paragraph');
  return first.children;
};
const citedText = (nodes: readonly SafeNode[]) => nodesOf(nodes, 'cited').map((node) => plainText(node.children));

describe('ranges in plain text', () => {
  test('the cited words are wrapped and a numbered chip follows the range', () => {
    const source = 'Fee is 30 euro. Renewal is automatic.';
    const nodes = applyCitations(parse(source), [{ sourceId: 's1', start: 0, end: 15 }]);
    assert.deepEqual(paragraph(nodes), [cited(['s1'], text('Fee is 30 euro.', 0)), chip('s1', 1), text(' Renewal is automatic.', 15)]);
    assert.equal(plainText(nodes), source);
  });

  test('the citations-codepoints recording: an emoji, a combining accent and a flag', () => {
    const golden = JSON.parse(
      readFileSync(new URL('../../../../contracts/agent-stream/fixtures/citations-codepoints.golden.json', import.meta.url), 'utf8'),
    ) as { messages: Record<string, { parts: { text: string; citations: CitationRange[] }[] }> };
    const part = golden.messages['turn:r1']?.parts[0];
    assert.ok(part);
    const nodes = applyCitations(parse(part.text), part.citations);
    assert.deepEqual(citedText(nodes), ['Fee: 30 € at the café.', 'Renewal 🇮🇹 is automatic.']);
    assert.deepEqual(
      nodesOf(nodes, 'citation').map(({ sourceId, number }) => [sourceId, number]),
      [
        ['s1', 1],
        ['s2', 2],
      ],
    );
    assert.deepEqual(paragraph(nodes)[0], text('👍 ', 0));
    assert.equal(plainText(nodes), part.text);
  });

  test('a range never ends inside a grapheme: a combining accent, a flag, a surrogate pair', () => {
    assert.deepEqual(citedText(applyCitations(parse('café.'), [{ sourceId: 's', start: 0, end: 4 }])), ['café']);
    assert.deepEqual(citedText(applyCitations(parse('a 🇮🇹 b'), [{ sourceId: 's', start: 0, end: 4 }])), ['a 🇮🇹']);
    assert.deepEqual(citedText(applyCitations(parse('x👍y'), [{ sourceId: 's', start: 0, end: 2 }])), ['x👍']);
    assert.deepEqual(citedText(applyCitations(parse('x👍y'), [{ sourceId: 's', start: 2, end: 4 }])), ['👍y']);
  });

  test('text whose source differs from its words is cited whole, and its chip follows it', () => {
    const escaped = applyCitations(parse('a\\*b c'), [{ sourceId: 's', start: 1, end: 2 }]);
    assert.deepEqual(paragraph(escaped), [cited(['s'], text('a*b c', 0, 6)), chip('s', 1)]);
    const entity = applyCitations(parse('Tom &amp; Jerry'), [{ sourceId: 's', start: 0, end: 3 }]);
    assert.deepEqual(citedText(entity), ['Tom & Jerry']);
  });

  test('overlapping ranges: each piece names every source that covers it', () => {
    const nodes = applyCitations(parse('abcdef'), [
      { sourceId: 's1', start: 0, end: 4 },
      { sourceId: 's2', start: 2, end: 6 },
    ]);
    assert.deepEqual(paragraph(nodes), [
      cited(['s1'], text('ab', 0)),
      cited(['s1', 's2'], text('cd', 2)),
      chip('s1', 1),
      cited(['s2'], text('ef', 4)),
      chip('s2', 2),
    ]);
  });

  test('two citations of one source keep one chip each', () => {
    const nodes = applyCitations(parse('one two'), [
      { sourceId: 's', start: 0, end: 3 },
      { sourceId: 's', start: 4, end: 7 },
    ]);
    assert.deepEqual(
      nodesOf(nodes, 'citation').map((node) => node.number),
      [1, 1],
    );
  });
});

describe('ranges across structure', () => {
  test('a range across strong text wraps the leaves where they are', () => {
    const nodes = applyCitations(parse('a **bold** c'), [{ sourceId: 's', start: 0, end: 12 }]);
    assert.deepEqual(paragraph(nodes), [
      cited(['s'], text('a ', 0)),
      { type: 'strong', children: [cited(['s'], text('bold', 4))] },
      cited(['s'], text(' c', 10)),
      chip('s', 1),
    ]);
  });

  test('a chip that would end inside a link follows the link', () => {
    const nodes = applyCitations(parse('See [docs](https://docs.example.com/x) now'), [{ sourceId: 's', start: 5, end: 9 }]);
    const children = paragraph(nodes);
    assert.equal(children[1]?.type, 'link');
    assert.deepEqual(children[1]?.type === 'link' ? children[1].children : [], [cited(['s'], text('docs', 5))]);
    assert.deepEqual(children[2], chip('s', 1));
    assert.deepEqual(children[3], text(' now', 38));
  });

  test('inline code is cited whole', () => {
    const nodes = applyCitations(parse('use `x` now'), [{ sourceId: 's', start: 5, end: 6 }]);
    assert.deepEqual(paragraph(nodes).slice(1, 3), [cited(['s'], { type: 'inlineCode', text: 'x', pos: [4, 7] }), chip('s', 1)]);
  });

  test('headings, list items, quotes and table cells are cited', () => {
    const source = '# Head\n\n- item\n\n> quote\n\n| a |\n|---|\n| cell |';
    const ranges = ['Head', 'item', 'quote', 'cell'].map((word, index) => ({ sourceId: `s${index}`, start: source.indexOf(word), end: source.indexOf(word) + word.length }));
    const nodes = applyCitations(parse(source), ranges);
    assert.deepEqual(citedText(nodes), ['Head', 'item', 'quote', 'cell']);
    assert.equal(nodesOf(nodes, 'citation').length, 4);
    assert.equal(plainText(nodes), plainText(parse(source)));
  });

  test('a range that covers only markup, code blocks or images has no chip', () => {
    const source = '```\ncode\n```\n\n![alt](https://i.example/a.png)\n\n**x**';
    const nodes = applyCitations(parse(source), [
      { sourceId: 'code', start: 4, end: 8 },
      { sourceId: 'image', start: 15, end: 18 },
      { sourceId: 'markup', start: 47, end: 49 },
    ]);
    assert.deepEqual(nodes, parse(source));
  });
});

describe('nodes without text', () => {
  test('images, breaks and leaves without a position pass through', () => {
    const nodes = applyCitations(parse('a ![x](https://i.example/a.png)  \nb'), [{ sourceId: 's', start: 0, end: 40 }]);
    assert.deepEqual(
      paragraph(nodes).map((node) => node.type),
      ['cited', 'blockedImage', 'break', 'cited', 'citation'],
    );
    const loose: SafeNode[] = [{ type: 'paragraph', children: [{ type: 'text', text: 'no position' }, text('placed', 20)] }];
    assert.deepEqual(citedText(applyCitations(loose, [{ sourceId: 's', start: 0, end: 30 }])), ['placed']);
  });

  test('a list of inline nodes is cited as it is given', () => {
    assert.deepEqual(applyCitations([text('abc', 0)], [{ sourceId: 's', start: 1, end: 2 }]), [text('a', 0), cited(['s'], text('b', 1)), chip('s', 1), text('c', 2)]);
  });
});

describe('numbers and what is ignored', () => {
  test('numbers follow the first appearance of each source, or the given function', () => {
    const ranges = [
      { sourceId: 'late', start: 6, end: 7 },
      { sourceId: 'early', start: 0, end: 1 },
    ];
    assert.deepEqual(
      nodesOf(applyCitations(parse('a b c d'), ranges), 'citation').map(({ sourceId, number }) => [sourceId, number]),
      [
        ['early', 1],
        ['late', 2],
      ],
    );
    assert.deepEqual(
      nodesOf(applyCitations(parse('a b c d'), ranges, (id) => (id === 'late' ? 7 : 9)), 'citation').map((node) => node.number),
      [9, 7],
    );
  });

  test('citations that start together are numbered in the order given', () => {
    const ranges = [
      { sourceId: 'second', start: 0, end: 3 },
      { sourceId: 'first', start: 0, end: 5 },
    ];
    assert.deepEqual(
      nodesOf(applyCitations(parse('one two'), ranges), 'citation').map(({ sourceId, number }) => [sourceId, number]),
      [
        ['second', 1],
        ['first', 2],
      ],
    );
  });

  test('empty, reversed, negative, fractional and out-of-range citations are ignored, and the tree is returned as it is', () => {
    const nodes = parse('Some text.');
    for (const range of [
      { sourceId: 's', start: 3, end: 3 },
      { sourceId: 's', start: 5, end: 2 },
      { sourceId: 's', start: -4, end: 2 },
      { sourceId: 's', start: 0.5, end: 2 },
      { sourceId: 's', start: Number.NaN, end: 2 },
      { sourceId: 's', start: 50, end: 80 },
    ]) {
      assert.equal(applyCitations(nodes, [range]), nodes, JSON.stringify(range));
    }
    assert.equal(applyCitations(nodes, []), nodes);
  });

  test('a citation that starts before the text and ends inside it is cut to the text', () => {
    const source = 'Some text.';
    const nodes = applyCitations(parseBlock(source, DEFAULT_POLICY, { offset: 10 }), [{ sourceId: 's', start: 0, end: 14 }]);
    assert.deepEqual(citedText(nodes), ['Some']);
  });
});
