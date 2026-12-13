import assert from 'node:assert/strict';
import { test } from 'node:test';

import { emptyThread, visiblePath, type Message, type Thread } from '../../src/thread.ts';
import { createBranches } from '../../src/view/index.ts';

const question: Message = { role: 'user', id: 'q', parentId: null, parts: [{ type: 'text', id: 'q1', text: 'Question', citations: [], streaming: false }] };
const answer: Message = { role: 'assistant', id: 'a', parentId: 'q', parts: [{ type: 'text', id: 'a1', text: 'Reply', citations: [{ sourceId: 'doc', start: 0, end: 5 }], streaming: false }] };
const next: Message = { ...question, id: 'b', parentId: 'a' };
const initial: Thread = {
  ...emptyThread('root'), messages: { q: question, a: answer, b: next }, head: 'b',
  agentState: { previous: true }, lastSeq: 13,
  sources: { doc: { id: 'doc', kind: 'web', title: 'Source', uri: 'https://example.invalid' } },
};

test('a fork keeps only the visible prefix and its evidence and travels back and forth without a request', () => {
  const branches = createBranches({ idGenerator: () => 'fork' });
  assert.equal(branches.branch(initial, 'b'), undefined);
  const target = branches.act(initial, { type: 'fork', id: 'a' });
  assert.ok(target);
  assert.deepEqual(target, { thread: { ...emptyThread('fork'), head: 'a', messages: { q: question, a: answer }, sources: initial.sources } });
  assert.deepEqual(branches.branch(target.thread, 'a'), { position: 2, total: 2 });
  assert.equal(branches.branch(target.thread, 'q'), undefined);
  assert.equal(branches.act(target.thread, { id: 'a', type: 'next' }), undefined);
  const continued = { ...target.thread, suggestions: ['More?'] };
  assert.deepEqual(branches.act(continued, { type: 'previous', id: 'a' }), { thread: initial });
  assert.deepEqual(branches.branch(initial, 'b'), { position: 1, total: 2 });
  assert.deepEqual(branches.act(initial, { type: 'next', id: 'b' }), { thread: continued });
  assert.equal(branches.act(continued, { type: 'fork', id: 'a' }), undefined);
  assert.equal(branches.act(initial, { type: 'fork', id: 'a' }), undefined);
});

test('retry and edit use new thread ids and preserve only trusted input and uploaded files', () => {
  const file = { type: 'file', id: 'f', kind: 'document', source: { type: 'file', value: 'sample' } } as const;
  const files = { ...initial, messages: { ...initial.messages, q: { ...question, parts: [...question.parts, file] } } };
  assert.ok(createBranches().act(files, { type: 'fork', id: 'a' }));
  const filesOnly = { ...files, messages: { ...files.messages, q: { ...question, parts: [file] } } };
  assert.deepEqual(createBranches().act(filesOnly, { type: 'retry', id: 'a' })?.send, { text: '', attachments: [file] });
  const retry = createBranches().act(files, { type: 'retry', id: 'a' });
  assert.ok(retry);
  assert.notEqual(retry.thread.id, initial.id);
  assert.deepEqual(retry.thread, emptyThread(retry.thread.id));
  assert.deepEqual(retry.send, { text: 'Question', attachments: [file] });
  const edit = createBranches().act(initial, { type: 'edit', id: 'b', text: 'Updated request' });
  assert.ok(edit);
  assert.deepEqual(visiblePath(edit.thread), [question, answer]);
  assert.deepEqual(edit.send, { text: 'Updated request' });
});

test('stale, invalid, untrusted or busy actions cannot change the active thread', () => {
  const actions = createBranches();
  for (const run of [{ active: true }, { status: 'awaiting-input' }, { status: 'submitted' }, { end: 'truncated' }] as const) {
    assert.equal(actions.act({ ...initial, run: { ...initial.run, ...run } }, { type: 'fork', id: 'a' }), undefined);
  }
  for (const action of [{ type: 'previous', id: 'b' }, { type: 'fork', id: 'absent' }, { type: 'retry', id: 'q' },
    { type: 'edit', id: 'a', text: 'No' }, { type: 'edit', id: 'b', text: '   ' }] as const) assert.equal(actions.act(initial, action), undefined);
  const tainted = { ...initial, messages: { ...initial.messages, q: { ...question, untrusted: true as const } } };
  assert.equal(actions.act(tainted, { type: 'retry', id: 'a' }), undefined);
  assert.equal(actions.act(tainted, { type: 'edit', id: 'q', text: 'No' }), undefined);
});
