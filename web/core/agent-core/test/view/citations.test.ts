// The number of each source in a message.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emptyThread, foldRecording, visiblePath, type Citation, type Locator, type Message, type Part } from '../../src/index.ts';

import { citationNumbers, locatorText } from '../../src/view/index.ts';
import { frames } from '../corpus.ts';

const cite = (sourceId: string, start: number, end: number): Citation => ({ sourceId, start, end });
const text = (id: string, citations: readonly Citation[]): Part => ({ type: 'text', id, text: 'x'.repeat(100), streaming: false, citations });
const message = (...parts: Part[]): Message => ({ id: 'm', role: 'assistant', parentId: null, parts });

test('sources are numbered by where the answer first cites them', () => {
  const numbers = citationNumbers(message(text('a', [cite('late', 40, 50), cite('early', 0, 10), cite('late', 60, 70)])));
  assert.deepEqual([...numbers], [['early', 1], ['late', 2]]);
});

test('two passages that start together keep the order the stream gave them', () => {
  assert.deepEqual([...citationNumbers(message(text('a', [cite('first', 5, 9), cite('second', 5, 20)])))], [['first', 1], ['second', 2]]);
});

test('the numbers run on through the parts of a message, and other parts have none', () => {
  const tool: Part = { type: 'tool', id: 'tc1', name: 'search', argsText: '{}', state: 'done' };
  const numbers = citationNumbers(message(text('a', [cite('s1', 0, 4)]), tool, text('b', [cite('s2', 0, 4), cite('s1', 8, 9)])));
  assert.deepEqual([...numbers], [['s1', 1], ['s2', 2]]);
});

test('a message without citations has no numbers', () => {
  assert.equal(citationNumbers(message(text('a', []))).size, 0);
  assert.equal(citationNumbers(message()).size, 0);
});

test('the recorded answer with citations numbers its sources from 1', () => {
  const answer = visiblePath(foldRecording(emptyThread('t1'), frames('citations-codepoints'))).findLast((item) => item.role === 'assistant');
  assert.ok(answer);
  const numbers = [...citationNumbers(answer).values()];
  assert.ok(numbers.length > 0);
  assert.deepEqual(numbers, numbers.map((_, index) => index + 1));
});

test('a locator is said in a few signs every language reads: a range, a page and its clause, a time, a cell', () => {
  assert.equal(locatorText({ kind: 'text', start: 5120, end: 5143 }), '5120–5143');
  assert.equal(locatorText({ kind: 'page', page: 3, clause: '7.2' }), 'p. 3, § 7.2');
  assert.equal(locatorText({ kind: 'page', page: 12 }), 'p. 12');
  assert.equal(locatorText({ kind: 'media', startMs: 5_000, endMs: 3_725_000 }), '0:05–1:02:05');
  assert.equal(locatorText({ kind: 'message', messageId: 'm1', start: 4, end: 9 }), '4–9');
  assert.equal(locatorText({ kind: 'table', sheet: 'Terms', rowId: 'r12', column: 2 }), 'Terms, r12, 2');
  assert.equal(locatorText({ kind: 'other' } as unknown as Locator), '');
});
