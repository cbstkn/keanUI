import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { expand, type Chunks } from '../src/chunks.ts';
import { AgentCoreError } from '../src/errors.ts';
import type { AgentEvent } from '../src/wire.ts';

/** Feeds events through the expansion and returns everything they stand for. */
function feed(...events: AgentEvent[]): { events: AgentEvent[]; chunks: Chunks } {
  let chunks: Chunks = {};
  const out: AgentEvent[] = [];
  for (const event of events) {
    const result = expand(chunks, event);
    chunks = result.chunks;
    out.push(...result.events);
  }
  return { events: out, chunks };
}
const types = (...events: AgentEvent[]) => feed(...events).events.map((event) => event.type);
function violates(...events: AgentEvent[]): void {
  assert.throws(
    () => feed(...events),
    (error: unknown) => error instanceof AgentCoreError && error.code === 'sequence_violation',
  );
}
const text = (fields: object = {}): AgentEvent => ({ type: 'TEXT_MESSAGE_CHUNK', ...fields });
const call = (fields: object = {}): AgentEvent => ({ type: 'TOOL_CALL_CHUNK', ...fields });
const thought = (fields: object = {}): AgentEvent => ({ type: 'REASONING_MESSAGE_CHUNK', ...fields });
const finished: AgentEvent = { type: 'RUN_FINISHED', threadId: 't1', runId: 'r1' };

describe('expand', () => {
  test('an event that is not a chunk passes as it is, the very same object, when nothing is being assembled', () => {
    const event: AgentEvent = { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'x' };
    const chunks: Chunks = {};
    const result = expand(chunks, event);
    assert.equal(result.events[0], event);
    assert.equal(result.chunks, chunks);
  });

  test('a text chunk stream becomes start, content and, when the run ends, end', () => {
    assert.deepEqual(feed(text({ messageId: 'm1', role: 'assistant', name: 'helper', delta: 'Hel' }), text({ delta: 'lo' }), finished).events, [
      { type: 'TEXT_MESSAGE_START', messageId: 'm1', role: 'assistant', name: 'helper' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'Hel' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'lo' },
      { type: 'TEXT_MESSAGE_END', messageId: 'm1' },
      finished,
    ]);
  });

  test('a tool chunk stream carries its name and parent on the start', () => {
    assert.deepEqual(feed(call({ toolCallId: 'c1', toolCallName: 'search', parentMessageId: 'm1', delta: '{' }), call({ toolCallId: 'c1', delta: '}' }), finished).events.slice(0, 4), [
      { type: 'TOOL_CALL_START', toolCallId: 'c1', toolCallName: 'search', parentMessageId: 'm1' },
      { type: 'TOOL_CALL_ARGS', toolCallId: 'c1', delta: '{' },
      { type: 'TOOL_CALL_ARGS', toolCallId: 'c1', delta: '}' },
      { type: 'TOOL_CALL_END', toolCallId: 'c1' },
    ]);
  });

  test('a reasoning chunk stream opens with the fixed role', () => {
    assert.deepEqual(feed(thought({ messageId: 'r1', delta: 'hm' }), finished).events.slice(0, 3), [
      { type: 'REASONING_MESSAGE_START', messageId: 'r1', role: 'reasoning' },
      { type: 'REASONING_MESSAGE_CONTENT', messageId: 'r1', delta: 'hm' },
      { type: 'REASONING_MESSAGE_END', messageId: 'r1' },
    ]);
  });

  test('a chunk with no delta adds no content: opening only, or metadata only', () => {
    assert.deepEqual(types(text({ messageId: 'm1' }), text({ metadata: { finish: 'stop' } }), finished), ['TEXT_MESSAGE_START', 'TEXT_MESSAGE_END', 'RUN_FINISHED']);
  });

  test('a chunk that names another item closes the one before it', () => {
    assert.deepEqual(types(text({ messageId: 'm1', delta: 'a' }), text({ messageId: 'm2', delta: 'b' }), finished), [
      'TEXT_MESSAGE_START', 'TEXT_MESSAGE_CONTENT', 'TEXT_MESSAGE_END', 'TEXT_MESSAGE_START', 'TEXT_MESSAGE_CONTENT', 'TEXT_MESSAGE_END', 'RUN_FINISHED',
    ]);
  });

  test('a chunk of another kind closes the stream in its lane', () => {
    assert.deepEqual(types(text({ messageId: 'm1', delta: 'a' }), call({ toolCallId: 'c1', toolCallName: 'x' })), ['TEXT_MESSAGE_START', 'TEXT_MESSAGE_CONTENT', 'TEXT_MESSAGE_END', 'TOOL_CALL_START']);
  });

  test('any message, tool, step, state or custom event in the lane closes the stream', () => {
    for (const event of [
      { type: 'TEXT_MESSAGE_START', messageId: 'm9' },
      { type: 'TOOL_CALL_RESULT', messageId: 't', toolCallId: 'c', content: '' },
      { type: 'STEP_STARTED', stepName: 's' },
      { type: 'STATE_SNAPSHOT', snapshot: {} },
      { type: 'CUSTOM', name: 'x', value: 1 },
      { type: 'REASONING_START', messageId: 's' },
      { type: 'MESSAGES_SNAPSHOT', messages: [] },
      { type: 'RUN_ERROR', message: 'x' },
    ] as AgentEvent[]) {
      assert.deepEqual(types(text({ messageId: 'm1' }), event), ['TEXT_MESSAGE_START', 'TEXT_MESSAGE_END', event.type], event.type);
    }
  });

  test('events that stand aside from assembly close nothing', () => {
    for (const event of [
      { type: 'RAW', event: 1 },
      { type: 'ACTIVITY_SNAPSHOT', messageId: 'a', activityType: 't', content: {} },
      { type: 'ACTIVITY_DELTA', messageId: 'a', activityType: 't', patch: [] },
      { type: 'REASONING_ENCRYPTED_VALUE', subtype: 'message', entityId: 'm1', encryptedValue: 'x' },
      { type: 'SUBAGENT_STARTED', subagentRunId: 's1', name: 'n' },
    ] as AgentEvent[]) {
      const result = feed(text({ messageId: 'm1' }), event);
      assert.deepEqual(result.events.map((item) => item.type), ['TEXT_MESSAGE_START', event.type]);
      assert.deepEqual(Object.keys(result.chunks), ['']);
    }
  });

  test('each subagent has its own lane; its end closes its stream and leaves the parent agent alone', () => {
    const result = feed(text({ messageId: 'm1', delta: 'parent' }), text({ subagentRunId: 's1', messageId: 'sm1', delta: 'child' }), text({ subagentRunId: 's1', delta: '!' }), { type: 'SUBAGENT_FINISHED', subagentRunId: 's1' });
    assert.deepEqual(result.events.slice(2), [
      { type: 'TEXT_MESSAGE_START', messageId: 'sm1', subagentRunId: 's1' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'sm1', delta: 'child', subagentRunId: 's1' },
      { type: 'TEXT_MESSAGE_CONTENT', messageId: 'sm1', delta: '!', subagentRunId: 's1' },
      { type: 'TEXT_MESSAGE_END', messageId: 'sm1', subagentRunId: 's1' },
      { type: 'SUBAGENT_FINISHED', subagentRunId: 's1' },
    ]);
    assert.deepEqual(result.chunks, { '': { kind: 'text', id: 'm1' } });
  });

  test('an event in one lane does not close a stream in another', () => {
    const result = feed(call({ subagentRunId: 's1', toolCallId: 'c1', toolCallName: 'x' }), { type: 'STEP_STARTED', stepName: 'parent step' }, { type: 'SUBAGENT_ERROR', subagentRunId: 's2', message: 'x' });
    assert.deepEqual(Object.keys(result.chunks), ['s1']);
    assert.deepEqual(result.events.map((event) => event.type), ['TOOL_CALL_START', 'STEP_STARTED', 'SUBAGENT_ERROR']);
  });

  test('an event of the run closes every lane', () => {
    assert.deepEqual(types(text({ messageId: 'm1' }), thought({ subagentRunId: 's1', messageId: 'r1' }), call({ subagentRunId: 's2', toolCallId: 'c1', toolCallName: 'x' }), finished).slice(3), ['TEXT_MESSAGE_END', 'REASONING_MESSAGE_END', 'TOOL_CALL_END', 'RUN_FINISHED']);
  });

  test('a continuation that names nothing continues the parent agent first, else the only open stream of its kind', () => {
    const both = feed(text({ messageId: 'm1' }), text({ subagentRunId: 's1', messageId: 'sm1' }), text({ delta: 'x' }));
    assert.deepEqual(both.events.at(-1), { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'x' });
    const child = feed(text({ subagentRunId: 's1', messageId: 'sm1' }), text({ delta: 'x' }));
    assert.deepEqual(child.events.at(-1), { type: 'TEXT_MESSAGE_CONTENT', messageId: 'sm1', delta: 'x', subagentRunId: 's1' });
    violates(text({ subagentRunId: 's1', messageId: 'a' }), text({ subagentRunId: 's2', messageId: 'b' }), text({ delta: 'whose?' }));
  });

  test('a first chunk must identify its item: no id is invented', () => {
    violates(text({ delta: 'x' }));
    violates(thought({ delta: 'x' }));
    violates(call({ toolCallName: 'x' }));
    violates(call({ toolCallId: 'c1', delta: '{' }));
    violates(thought({ messageId: 'r1' }), text({ delta: 'not a continuation of reasoning' }));
  });

  test('a continuation may repeat what its opener said and may not contradict it', () => {
    assert.equal(types(text({ messageId: 'm1', role: 'user', name: 'ada' }), text({ messageId: 'm1', role: 'user', name: 'ada', delta: 'x' })).length, 2);
    assert.equal(types(text({ messageId: 'm1' }), text({ role: 'assistant', delta: 'x' })).length, 2);
    assert.equal(types(call({ toolCallId: 'c', toolCallName: 'x', parentMessageId: 'm' }), call({ toolCallName: 'x', parentMessageId: 'm' })).length, 1);
    violates(text({ messageId: 'm1' }), text({ role: 'user' }));
    violates(text({ messageId: 'm1', role: 'user' }), text({ role: 'assistant' }));
    violates(text({ messageId: 'm1', name: 'ada' }), text({ name: 'bob' }));
    violates(call({ toolCallId: 'c', toolCallName: 'x' }), call({ toolCallName: 'y' }));
    violates(call({ toolCallId: 'c', toolCallName: 'x', parentMessageId: 'm' }), call({ parentMessageId: 'n' }));
    violates(call({ toolCallId: 'c', toolCallName: 'x' }), call({ parentMessageId: 'n' }));
  });
});
