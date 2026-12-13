import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assistantCommands, assistantSendKey } from '../src/index.ts';

test('only an unmodified Enter on a fine pointer sends, outside text composition', () => {
  const enter = { key: 'Enter', shiftKey: false, keyCode: 13, isComposing: false, repeat: false };
  assert.ok(assistantSendKey(enter, false));
  assert.ok(!assistantSendKey(enter, true));
  for (const change of [{ key: 'Tab' }, { shiftKey: true }, { keyCode: 229 }, { isComposing: true }, { repeat: true }]) {
    assert.ok(!assistantSendKey({ ...enter, ...change }, false));
  }
});

test('assistant commands toggle the active rating and expose no response actions for the author', () => {
  const message = { id: 'q', role: 'user', text: 'Question' } as const;
  assert.deepEqual(assistantCommands(message).map(({ name }) => name), ['fork']);
  const commands = assistantCommands({ ...message, id: 'a', role: 'assistant', feedback: 'down' });
  assert.deepEqual(commands.map(({ name }) => name), ['retry', 'fork', 'up', 'down']);
  assert.deepEqual(commands[2]?.action, { id: 'a', type: 'feedback', value: 'up' });
  assert.deepEqual(commands[3]?.action, { id: 'a', type: 'feedback', value: null });
});
