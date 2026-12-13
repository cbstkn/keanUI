// The stream turns the growing text of a part into rendered blocks. Closed
// blocks are parsed once and come back as the same objects, so a renderer
// that compares by identity does no work for them; only the open tail is
// repaired and parsed again. A long open code block is built by the scanner,
// definitions found later reach the blocks that may use them, and citations
// become chips with numbers per message.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import type { CitationRange } from '../src/citations.ts';
import { NODE_KINDS, type SafeNode } from '../src/nodes.ts';
import { parseBlock } from '../src/parse.ts';
import { DEFAULT_POLICY, renderPolicy, type RenderPolicy } from '../src/policy.ts';
import { createMarkdownStream, createMarkdownStreamWith, type RenderedBlock } from '../src/stream.ts';
import { plainText } from '../src/text.ts';
import { kindsOf, nodesOf } from './oracle.ts';

const counting = (policy: RenderPolicy = DEFAULT_POLICY) => {
  const calls: string[] = [];
  const stream = createMarkdownStreamWith(policy, (source, using, context) => {
    calls.push(source);
    return parseBlock(source, using, context);
  });
  return { stream, calls };
};
const nodes = (blocks: readonly RenderedBlock[]): SafeNode[] => blocks.flatMap((block) => block.nodes);
const fixture = (name: string) => new URL(`../../../../contracts/agent-stream/fixtures/${name}`, import.meta.url);

/** The deltas of the first assistant text of a recording, in order. */
function deltas(name: string): string[] {
  return readFileSync(fixture(`${name}.jsonl`), 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => (JSON.parse(line) as { event: { type: string; delta?: string } }).event)
    .filter((event) => event.type === 'TEXT_MESSAGE_CONTENT')
    .map((event) => event.delta ?? '');
}

/** Text a reader would see as a marker rather than as words. */
const DANGLING = /\*|`|\||~~|\[|\]|^#|^>|\$\$/m;
function leafTexts(tree: readonly SafeNode[]): string[] {
  return [...nodesOf(tree, 'text'), ...nodesOf(tree, 'inlineCode')].map((node) => node.text);
}

describe('updates', () => {
  test('no text gives no blocks', () => {
    assert.deepEqual(createMarkdownStream().update('', { streaming: true }), []);
  });

  test('blocks carry their key, whether they are closed, and their tree with positions in the whole text', () => {
    const blocks = createMarkdownStream().update('# Title\n\nSome *text*', { streaming: false });
    assert.deepEqual(blocks, [
      { key: '0', closed: true, nodes: [{ type: 'heading', level: 1, children: [{ type: 'text', text: 'Title', pos: [2, 7] }] }] },
      {
        key: '1',
        closed: false,
        nodes: [
          {
            type: 'paragraph',
            children: [
              { type: 'text', text: 'Some ', pos: [9, 14] },
              { type: 'emphasis', children: [{ type: 'text', text: 'text', pos: [15, 19] }] },
            ],
          },
        ],
      },
    ]);
  });

  test('a closed block is the same object on every later update, and is parsed once', () => {
    const { stream, calls } = counting();
    const first = stream.update('Intro paragraph.\n\nSecond', { streaming: true });
    const intro = first[0];
    let text = 'Intro paragraph.\n\nSecond';
    for (const piece of [' grows', ' more', '\n\nThird', ' block', '\n\n- a list']) {
      text += piece;
      const blocks = stream.update(text, { streaming: true });
      assert.equal(blocks[0], intro);
    }
    assert.equal(calls.filter((source) => source === 'Intro paragraph.').length, 1);
  });

  test('the same text twice gives the same objects, tail included', () => {
    const stream = createMarkdownStream();
    const first = stream.update('A\n\nB **c', { streaming: true });
    const second = stream.update('A\n\nB **c', { streaming: true });
    assert.equal(second[0], first[0]);
    assert.equal(second[1], first[1]);
  });

  test('a tail that closes keeps its tree when its repair changed nothing', () => {
    const { stream, calls } = counting();
    const open = stream.update('A plain line', { streaming: true });
    const closed = stream.update('A plain line\n\nNext', { streaming: true });
    assert.notEqual(closed[0], open[0]);
    assert.equal(closed[0]?.closed, true);
    assert.equal(closed[0]?.nodes, open[0]?.nodes);
    assert.equal(calls.filter((source) => source === 'A plain line').length, 1);
  });

  test('text that does not extend the previous text starts again', () => {
    const stream = createMarkdownStream();
    stream.update('First answer\n\nwith two blocks', { streaming: false });
    const blocks = stream.update('Other', { streaming: true });
    assert.deepEqual(
      blocks.map((block) => [block.key, plainText(block.nodes)]),
      [['0', 'Other']],
    );
  });

  test('reset forgets the previous text', () => {
    const { stream, calls } = counting();
    stream.update('Same\n\ntext', { streaming: false });
    stream.reset();
    stream.update('Same\n\ntext', { streaming: false });
    assert.equal(calls.filter((source) => source === 'Same').length, 2);
  });

  test('while streaming the tail is repaired; when not, it is parsed as it is', () => {
    const stream = createMarkdownStream();
    assert.deepEqual(kindsOf(nodes(stream.update('Done **bo', { streaming: true }))).has('strong'), true);
    assert.equal(plainText(nodes(stream.update('Done **bo', { streaming: false }))), 'Done **bo');
  });
});

describe('an open code block', () => {
  test('is built by the scanner, without the parser, and equals the parser’s block once closed', () => {
    const { stream, calls } = counting();
    let text = 'Intro\n\n```ts\n';
    stream.update(text, { streaming: true });
    const before = calls.length;
    for (let line = 0; line < 50; line += 1) {
      text += `const value${line} = ${line};\n`;
      const blocks = stream.update(text, { streaming: true });
      const code = blocks[1]?.nodes[0];
      assert.equal(code?.type, 'code');
      assert.equal(code?.type === 'code' ? code.lang : undefined, 'ts');
      assert.equal(code?.type === 'code' ? code.text.split('\n').length : 0, line + 1);
    }
    assert.ok(calls.length - before <= 1, `the parser ran ${calls.length - before} times`);
    const open = stream.update(text, { streaming: true })[1]?.nodes;
    const closed = createMarkdownStream().update(`${text}\`\`\``, { streaming: false })[1]?.nodes;
    assert.deepEqual(open, closed);
  });

  test('a line being written that may close the fence is not shown as code', () => {
    const stream = createMarkdownStream();
    assert.deepEqual(stream.update('```\na\n``', { streaming: true })[0]?.nodes, [{ type: 'code', text: 'a' }]);
    assert.deepEqual(stream.update('```\na\n`` b', { streaming: true })[0]?.nodes, [{ type: 'code', text: 'a\n`` b' }]);
  });

  test('keeps the indent rules of the parser and drops a language the policy refuses', () => {
    const stream = createMarkdownStream();
    assert.deepEqual(stream.update('  ```\n    a\n b\nc', { streaming: true })[0]?.nodes, [{ type: 'code', text: '  a\nb\nc' }]);
    assert.deepEqual(createMarkdownStream().update('```"><x>\nz', { streaming: true })[0]?.nodes, [{ type: 'code', text: 'z' }]);
  });

  test('a fence in a list item is repaired and parsed, not built by the scanner', () => {
    const blocks = createMarkdownStream().update('1. Run:\n   ```sh\n   npm i', { streaming: true });
    assert.equal(blocks[0]?.nodes[0]?.type, 'list');
  });
});

describe('the markdown-split recording', () => {
  test('replayed delta by delta, no frame shows a marker as text, and the end equals one update', () => {
    const stream = createMarkdownStream();
    let text = '';
    for (const delta of deltas('markdown-split')) {
      text += delta;
      const blocks = stream.update(text, { streaming: true });
      for (const leaf of leafTexts(nodes(blocks))) assert.doesNotMatch(leaf, DANGLING, `frame ${JSON.stringify(text)}: ${JSON.stringify(leaf)}`);
      for (const kind of kindsOf(nodes(blocks))) assert.ok(NODE_KINDS.includes(kind));
    }
    const final = stream.update(text, { streaming: false });
    assert.deepEqual(final, createMarkdownStream().update(text, { streaming: false }));
    assert.deepEqual(nodes(final), parseBlock(text, DEFAULT_POLICY));
    assert.deepEqual(
      final.map((block) => block.nodes[0]?.type),
      ['heading', 'table', 'code', 'paragraph'],
    );
  });

  test('every split into two chunks ends the same', () => {
    const text = deltas('markdown-split').join('');
    const whole = createMarkdownStream().update(text, { streaming: false });
    for (let cut = 0; cut <= text.length; cut += 1) {
      const stream = createMarkdownStream();
      stream.update(text.slice(0, cut), { streaming: true });
      assert.deepEqual(stream.update(text, { streaming: false }), whole, `cut at ${cut}`);
    }
  });
});

describe('definitions', () => {
  test('a definition that arrives later turns an earlier reference into a link, and only blocks with a bracket are parsed again', () => {
    const { stream, calls } = counting();
    const first = stream.update('See [the guide] now.\n\nPlain words.\n\nMore', { streaming: true });
    assert.equal(nodesOf(nodes(first), 'link').length, 0);
    const second = stream.update('See [the guide] now.\n\nPlain words.\n\nMore\n\n[the guide]: https://docs.example.com/guide\n\n', { streaming: true });
    assert.deepEqual(
      nodesOf(nodes(second), 'link').map((link) => link.href),
      ['https://docs.example.com/guide'],
    );
    assert.notEqual(second[0], first[0]);
    assert.equal(second[1], first[1]);
    assert.equal(calls.filter((source) => source === 'Plain words.').length, 1);
  });

  test('the first definition of a label wins, in the order of the document', () => {
    const text = '[x]: https://one.example/\n\n[a][x]\n\n[x]: https://two.example/';
    const blocks = createMarkdownStream().update(text, { streaming: false });
    assert.deepEqual(
      nodesOf(nodes(blocks), 'link').map((link) => link.href),
      ['https://one.example/'],
    );
    assert.deepEqual(nodes(blocks), parseBlock(text, DEFAULT_POLICY));
  });

  test('a block’s own definition wins over a later block’s', () => {
    const text = '[a][x]\n[x]: https://own.example/\n\n[x]: https://later.example/';
    const blocks = createMarkdownStream().update(text, { streaming: false });
    assert.deepEqual(nodes(blocks), parseBlock(text, DEFAULT_POLICY));
  });

  test('references still go through the policy', () => {
    const blocks = createMarkdownStream().update('[a][x]\n\n[x]: javascript:alert(1)', { streaming: false });
    assert.equal(nodesOf(nodes(blocks), 'link').length, 0);
  });
});

describe('citations', () => {
  const text = 'First claim here.\n\nSecond claim, and a third.';
  const ranges: CitationRange[] = [
    { sourceId: 'b', start: 0, end: 5 },
    { sourceId: 'a', start: 19, end: 25 },
    { sourceId: 'b', start: 38, end: 45 },
  ];

  test('chips are numbered per message by first appearance, across blocks', () => {
    const blocks = createMarkdownStream().update(text, { streaming: false, citations: ranges });
    assert.deepEqual(
      nodesOf(nodes(blocks), 'citation').map(({ sourceId, number }) => [sourceId, number]),
      [
        ['b', 1],
        ['a', 2],
        ['b', 1],
      ],
    );
    assert.equal(plainText(nodes(blocks)), plainText(nodes(createMarkdownStream().update(text, { streaming: false }))));
  });

  test('a range across two blocks has one chip, after its end', () => {
    const blocks = createMarkdownStream().update(text, { streaming: false, citations: [{ sourceId: 's', start: 6, end: 25 }] });
    assert.equal(nodesOf(blocks[0]?.nodes ?? [], 'citation').length, 0);
    assert.equal(nodesOf(blocks[1]?.nodes ?? [], 'citation').length, 1);
    assert.equal(nodesOf(nodes(blocks), 'cited').length, 2);
  });

  test('unchanged citations keep the objects; a new citation changes only its block', () => {
    const stream = createMarkdownStream();
    const first = stream.update(text, { streaming: false, citations: ranges.slice(0, 1) });
    const same = stream.update(text, { streaming: false, citations: [...ranges.slice(0, 1)] });
    assert.equal(same[0], first[0]);
    assert.equal(same[1], first[1]);
    const more = stream.update(text, { streaming: false, citations: [ranges[0] as CitationRange, { sourceId: 'c', start: 38, end: 45 }] });
    assert.equal(more[0], first[0]);
    assert.notEqual(more[1], first[1]);
  });

  test('citations that start together are numbered in the order given', () => {
    const blocks = createMarkdownStream().update(text, {
      streaming: false,
      citations: [
        { sourceId: 'y', start: 0, end: 5 },
        { sourceId: 'x', start: 0, end: 3 },
      ],
    });
    assert.deepEqual(
      nodesOf(nodes(blocks), 'citation').map(({ sourceId, number }) => [sourceId, number]),
      [
        ['x', 2],
        ['y', 1],
      ],
    );
  });

  test('the given numbers are used', () => {
    const blocks = createMarkdownStream().update(text, { streaming: false, citations: ranges, numberOf: (id) => (id === 'a' ? 1 : 2) });
    assert.deepEqual(
      nodesOf(nodes(blocks), 'citation').map((node) => node.number),
      [2, 1, 2],
    );
  });
});

describe('math', () => {
  test('with math, an open `$$` block is closed while streaming', () => {
    const stream = createMarkdownStream(renderPolicy({ math: true }));
    assert.deepEqual(stream.update('$$\nx^2', { streaming: true })[0]?.nodes, [{ type: 'math', text: 'x^2' }]);
  });
});
