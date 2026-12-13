// The visible line that says what a run is doing.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { applyFrame, emptyThread, type Message, type Part, type RunStatus, type Thread, type ToolPart } from '../../src/index.ts';
import { AGENT_CATALOGUES } from '@keanui/agent-css';

import { statusLine } from '../../src/view/index.ts';
import { frames } from '../corpus.ts';

const tool = (id: string, state: ToolPart['state'], extra: Partial<ToolPart> = {}): ToolPart => ({ type: 'tool', id, name: `tool-${id}`, argsText: '', state, ...extra });
const text: Part = { type: 'text', id: 'm1', text: 'Thirty', streaming: true, citations: [] };

function thread(status: RunStatus, open: readonly string[] = [], parts: readonly Part[] = [], role: Message['role'] = 'assistant'): Thread {
  const empty = emptyThread('t1');
  return {
    ...empty,
    head: 'turn:r1',
    messages: { 'turn:r1': { id: 'turn:r1', role, parentId: null, parts } },
    run: { ...empty.run, status, active: status === 'streaming', runId: 'r1', open },
  };
}

describe('statusLine', () => {
  test('says nothing while no run is going', () => {
    assert.equal(statusLine(emptyThread('t1')), null);
    assert.equal(statusLine(thread('idle')), null);
    assert.equal(statusLine(thread('error')), null);
  });

  test('says the status of a run that is not streaming', () => {
    assert.deepEqual(statusLine(thread('submitted')), { id: 'keanu.agentActivity.connecting' });
    assert.deepEqual(statusLine(thread('reconnecting', ['text:m1'], [text])), { id: 'keanu.agentActivity.reconnecting' });
    assert.deepEqual(statusLine(thread('awaiting-input')), { id: 'keanu.agentActivity.approval' });
  });

  test('says what a streaming run opened last', () => {
    assert.deepEqual(statusLine(thread('streaming', ['text:m1'], [text])), { id: 'keanu.agentActivity.writing' });
    assert.deepEqual(statusLine(thread('streaming', ['span:s1', 'reasoning:g1'])), { id: 'keanu.agentActivity.thinking' });
    assert.deepEqual(statusLine(thread('streaming', ['text:m1', 'step:search', 'tool:a'], [text, tool('a', 'preparing')])), {
      id: 'keanu.agentActivity.tool',
      values: { TOOL: 'tool-a' },
    });
    assert.deepEqual(statusLine(thread('streaming', ['tool:a', 'text:m1'], [tool('a', 'preparing'), text])), { id: 'keanu.agentActivity.writing' });
  });

  test('a call that is open in the run and not in the answer is passed over', () => {
    assert.deepEqual(statusLine(thread('streaming', ['reasoning:g1', 'tool:gone'], [])), { id: 'keanu.agentActivity.thinking' });
  });

  test('names the call that runs once its arguments are closed', () => {
    const parts = [tool('a', 'done'), tool('b', 'running'), tool('c', 'running', { subagentRunId: 'sub1' })];
    assert.deepEqual(statusLine(thread('streaming', [], parts)), { id: 'keanu.agentActivity.subagent', values: { NAME: 'tool-c' } });
    assert.deepEqual(statusLine(thread('streaming', [], parts.slice(0, 2))), { id: 'keanu.agentActivity.tool', values: { TOOL: 'tool-b' } });
  });

  test('is thinking when a streaming run has nothing open and no call running', () => {
    assert.deepEqual(statusLine(thread('streaming', [], [tool('a', 'done')])), { id: 'keanu.agentActivity.thinking' });
    assert.deepEqual(statusLine(thread('streaming', ['step:plan'])), { id: 'keanu.agentActivity.thinking' });
  });

  test('reads calls only from the answer at the head of the thread', () => {
    assert.deepEqual(statusLine(thread('streaming', ['tool:a'], [tool('a', 'running')], 'user')), { id: 'keanu.agentActivity.thinking' });
    assert.deepEqual(statusLine({ ...thread('streaming', ['tool:a'], [tool('a', 'running')]), head: null }), { id: 'keanu.agentActivity.thinking' });
    assert.deepEqual(statusLine({ ...thread('streaming', ['tool:a'], [tool('a', 'running')]), head: 'toString' }), { id: 'keanu.agentActivity.thinking' });
  });

  test('every line is a text of the catalogue, at every frame of a run with tools', () => {
    const seen = new Set<string>();
    for (const name of ['tool-call', 'subagent', 'reasoning-then-text', 'approval-single']) {
      let current = emptyThread('t1');
      for (const frame of frames(name)) {
        current = applyFrame(current, frame);
        const line = statusLine(current);
        if (line) seen.add(line.id);
      }
    }
    for (const id of seen) assert.ok(Object.hasOwn(AGENT_CATALOGUES.en.translations, id), id);
    for (const expected of ['writing', 'thinking', 'tool', 'subagent', 'approval']) assert.ok(seen.has(`keanu.agentActivity.${expected}`), expected);
  });
});
