// The words of a tree, without its structure: what a person would read aloud.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SafeNode } from '../src/nodes.ts';
import { plainText } from '../src/text.ts';

test('inlines run together, blocks are one per line, a break is a new line', () => {
  const nodes: SafeNode[] = [
    { type: 'heading', level: 2, children: [{ type: 'text', text: 'Title' }] },
    {
      type: 'paragraph',
      children: [
        { type: 'text', text: 'a ' },
        { type: 'strong', children: [{ type: 'text', text: 'b' }] },
        { type: 'break' },
        { type: 'link', href: 'https://example.com/', host: 'example.com', external: true, children: [{ type: 'inlineCode', text: 'c' }] },
        { type: 'inlineMath', text: 'x' },
        { type: 'image', src: 'https://images.example.com/assets/a.png', alt: 'img' },
        { type: 'blockedImage', alt: 'blocked' },
        { type: 'cited', sourceIds: ['s1'], children: [{ type: 'text', text: ' cited' }] },
        { type: 'citation', sourceId: 's1', number: 1 },
      ],
    },
    { type: 'rule' },
    { type: 'code', lang: 'ts', text: 'let a;' },
    { type: 'math', text: 'x^2' },
  ];
  assert.equal(plainText(nodes), 'Title\na b\ncximgblocked cited\n\nlet a;\nx^2');
});

test('lists, quotes and tables keep their words in reading order', () => {
  const nodes: SafeNode[] = [
    {
      type: 'list',
      ordered: false,
      items: [
        { children: [{ type: 'paragraph', children: [{ type: 'text', text: 'one' }] }] },
        { checked: true, children: [{ type: 'paragraph', children: [{ type: 'text', text: 'two' }] }, { type: 'blockquote', children: [{ type: 'paragraph', children: [{ type: 'text', text: 'q' }] }] }] },
      ],
    },
    {
      type: 'table',
      align: [null, 'left'],
      header: [[{ type: 'text', text: 'h1' }], [{ type: 'text', text: 'h2' }]],
      rows: [[[{ type: 'text', text: 'c1' }], []]],
    },
  ];
  assert.equal(plainText(nodes), 'one\ntwo\nq\nh1\th2\nc1\t');
});

test('an empty tree has no words', () => {
  assert.equal(plainText([]), '');
});
