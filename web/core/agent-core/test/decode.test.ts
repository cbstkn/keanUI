import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { decodeAgUi, isWarning } from '../src/decode.ts';
import { AgentCoreError } from '../src/errors.ts';
import type { Warning } from '../src/thread.ts';

import { frames, recordings } from './corpus.ts';

function decode(input: unknown): { result: ReturnType<typeof decodeAgUi>; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const result = decodeAgUi(input, (warning) => warnings.push(warning));
  return { result, warnings };
}

function malformed(input: unknown, place: string): void {
  assert.throws(
    () => decodeAgUi(input),
    (error: unknown) => error instanceof AgentCoreError && error.code === 'malformed_event' && error.message === place,
    `expected ${place}`,
  );
}

const run = { threadId: 't1', runId: 'r1' };

describe('decodeAgUi on the recorded corpus', () => {
  for (const recording of recordings) {
    test(`${recording.name}: every valid frame decodes to itself, without a warning`, () => {
      const wrong = new Set(recording.invalidLines ?? []);
      frames(recording.name).forEach((frame, index) => {
        if (wrong.has(index + 1)) return;
        const { result, warnings } = decode(frame.event);
        assert.deepEqual(result, frame.event);
        assert.deepEqual(warnings, []);
      });
    });
  }
});

describe('decodeAgUi: what this version does not know survives', () => {
  test('an unknown event type is dropped with a warning that names it', () => {
    assert.deepEqual(decode({ type: 'FUTURE_EVENT', payload: 1 }).result, { code: 'unknown_event', detail: 'FUTURE_EVENT' });
  });

  test('a long unknown name is clipped: it is not ours to print whole', () => {
    const { result } = decode({ type: 'X'.repeat(200) });
    assert.ok(isWarning(result));
    assert.equal(result.detail?.length, 81);
  });

  test('an event type that is a property of every object is still unknown', () => {
    assert.deepEqual(decode({ type: 'constructor' }).result, { code: 'unknown_event', detail: 'constructor' });
    assert.deepEqual(decode({ type: 'CUSTOM', name: 'keanu.toString', value: 1 }).result, { code: 'unknown_extension', detail: 'keanu.toString' });
  });

  test('an unknown property is stripped and reported by its path', () => {
    const { result, warnings } = decode({ type: 'TEXT_MESSAGE_START', messageId: 'm1', futureField: true });
    assert.deepEqual(result, { type: 'TEXT_MESSAGE_START', messageId: 'm1' });
    assert.deepEqual(warnings, [{ code: 'unknown_property', detail: 'TEXT_MESSAGE_START/futureField' }]);
  });

  test('an outcome this version does not know is kept as unknown, never read as success', () => {
    const { result, warnings } = decode({ type: 'RUN_FINISHED', ...run, outcome: { type: 'paused', until: 'later' } });
    assert.deepEqual(result, { type: 'RUN_FINISHED', ...run, outcome: { type: 'unknown' } });
    assert.deepEqual(warnings, [{ code: 'unrecognised_value', detail: 'RUN_FINISHED/outcome' }]);
    assert.deepEqual(decode({ type: 'RUN_FINISHED', ...run }).result, { type: 'RUN_FINISHED', ...run });
  });

  test('an unknown content part is dropped from its list; the list survives', () => {
    const content = [{ type: 'text', text: 'a' }, { type: 'hologram', data: 1 }, { type: 'image', source: { type: 'url', value: 'https://example.test/a.png' } }];
    const { result, warnings } = decode({ type: 'TOOL_CALL_RESULT', messageId: 'tm1', toolCallId: 'tc1', content });
    assert.deepEqual(result, { type: 'TOOL_CALL_RESULT', messageId: 'tm1', toolCallId: 'tc1', content: [content[0], content[2]] });
    assert.deepEqual(warnings, [{ code: 'unrecognised_value', detail: 'TOOL_CALL_RESULT/content/1' }]);
  });

  test('an unknown kind in a required place removes the value that holds it', () => {
    const content = [{ type: 'image', source: { type: 'hologram', value: 'x' } }];
    const { result, warnings } = decode({ type: 'TOOL_CALL_RESULT', messageId: 'tm1', toolCallId: 'tc1', content });
    assert.deepEqual(result, { type: 'TOOL_CALL_RESULT', messageId: 'tm1', toolCallId: 'tc1', content: [] });
    assert.deepEqual(warnings, [{ code: 'unrecognised_value', detail: 'TOOL_CALL_RESULT/content/0' }]);
  });

  test('a required value of an unknown kind drops the whole event', () => {
    assert.deepEqual(decode({ type: 'REASONING_ENCRYPTED_VALUE', subtype: 'future', entityId: 'x', encryptedValue: 'y' }).result, {
      code: 'unrecognised_value',
      detail: 'REASONING_ENCRYPTED_VALUE',
    });
  });

  test('a patch with an operation this version does not know is dropped whole: half a patch is never applied', () => {
    const patch = [{ op: 'replace', path: '/balance', value: 0 }, { op: 'guard', path: '/balance', min: 0 }, { op: 'add', path: '/log/-', value: 'debited' }];
    assert.deepEqual(decode({ type: 'STATE_DELTA', delta: patch }), { result: { code: 'unrecognised_value', detail: 'STATE_DELTA' }, warnings: [] });
    assert.deepEqual(decode({ type: 'ACTIVITY_DELTA', messageId: 'a1', activityType: 't', patch }).result, { code: 'unrecognised_value', detail: 'ACTIVITY_DELTA' });
  });

  test('a patch operation keeps members it does not define, as RFC 6902 requires', () => {
    const delta = [{ op: 'remove', path: '/b', value: 'leftover', note: 1 }];
    const { result, warnings } = decode({ type: 'STATE_DELTA', delta });
    assert.deepEqual(result, { type: 'STATE_DELTA', delta });
    assert.deepEqual(warnings, []);
  });

  test('open objects keep every key: metadata, activity content, a response schema', () => {
    const event = { type: 'ACTIVITY_SNAPSHOT', messageId: 'a1', activityType: 'x', content: { any: { thing: [1] } }, metadata: { 'x-y': 1 } };
    assert.deepEqual(decode(event), { result: event, warnings: [] });
  });

  test('an extension event of a name this version does not know is dropped with a warning', () => {
    assert.deepEqual(decode({ type: 'CUSTOM', name: 'keanu.future', value: {} }).result, { code: 'unknown_extension', detail: 'keanu.future' });
  });

  test('a custom event outside the namespace passes whatever its value', () => {
    const event = { type: 'CUSTOM', name: 'app.banner', value: null };
    assert.deepEqual(decode(event).result, event);
  });

  test('a citation in a unit this version cannot count is dropped, not misread', () => {
    const value = { messageId: 'm1', sourceId: 's1', start: 0, end: 4, unit: 'utf16' };
    assert.deepEqual(decode({ type: 'CUSTOM', name: 'keanu.citation', value }).result, { code: 'unrecognised_value', detail: 'keanu.citation' });
  });

  test('a citation with a locator of an unknown kind keeps the citation', () => {
    const value = { messageId: 'm1', sourceId: 's1', start: 0, end: 4, unit: 'codepoint', locator: { kind: 'hologram' } };
    const { result, warnings } = decode({ type: 'CUSTOM', name: 'keanu.citation', value });
    assert.deepEqual(result, { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm1', sourceId: 's1', start: 0, end: 4, unit: 'codepoint' } });
    assert.deepEqual(warnings, [{ code: 'unrecognised_value', detail: 'keanu.citation/value/locator' }]);
  });

  test('every locator kind is accepted', () => {
    for (const locator of [
      { kind: 'text', start: 0, end: 4 },
      { kind: 'page', page: 2, box: [0, 0.1, 1, 0.5], clause: '7.2', start: 1, end: 2 },
      { kind: 'media', startMs: 0, endMs: 1500 },
      { kind: 'message', messageId: 'x', start: 0, end: 1 },
      { kind: 'table', sheet: 'Terms', rowId: 'r1', column: 2 },
    ]) {
      const event = { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm1', sourceId: 's1', start: 0, end: 4, unit: 'codepoint', locator } };
      assert.deepEqual(decode(event), { result: event, warnings: [] });
    }
  });
});

describe('decodeAgUi: a described field with a wrong value is fatal', () => {
  const cases: readonly [name: string, input: unknown, place: string][] = [
    ['not an object', 'RUN_STARTED', 'frame/type'],
    ['an array', [], 'frame/type'],
    ['null', null, 'frame/type'],
    ['no type', { messageId: 'm1' }, 'frame/type'],
    ['a type that is not text', { type: 7 }, 'frame/type'],
    ['a missing required field', { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1' }, 'TEXT_MESSAGE_CONTENT/delta'],
    ['a number where text is described', { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 42 }, 'TEXT_MESSAGE_CONTENT/delta'],
    ['a null where a field is optional', { type: 'TEXT_MESSAGE_START', messageId: 'm1', name: null }, 'TEXT_MESSAGE_START/name'],
    ['a role that is not text', { type: 'TEXT_MESSAGE_START', messageId: 'm1', role: 3 }, 'TEXT_MESSAGE_START/role'],
    ['a fractional timestamp', { type: 'TEXT_MESSAGE_END', messageId: 'm1', timestamp: 1.5 }, 'TEXT_MESSAGE_END/timestamp'],
    ['a null raw event', { type: 'TEXT_MESSAGE_END', messageId: 'm1', rawEvent: null }, 'TEXT_MESSAGE_END/rawEvent'],
    ['metadata that is a list', { type: 'TEXT_MESSAGE_END', messageId: 'm1', metadata: [] }, 'TEXT_MESSAGE_END/metadata'],
    ['a flag that is text', { type: 'ACTIVITY_SNAPSHOT', messageId: 'a', activityType: 't', content: {}, replace: 'no' }, 'ACTIVITY_SNAPSHOT/replace'],
    ['a patch that is not a list', { type: 'STATE_DELTA', delta: { op: 'add' } }, 'STATE_DELTA/delta'],
    ['a patch operation that is not an object', { type: 'STATE_DELTA', delta: ['add'] }, 'STATE_DELTA/delta/0'],
    ['a patch operation without op', { type: 'STATE_DELTA', delta: [{ path: '/a' }] }, 'STATE_DELTA/delta/0/op'],
    ['a patch path that is not a pointer', { type: 'STATE_DELTA', delta: [{ op: 'remove', path: 'a' }] }, 'STATE_DELTA/delta/0/path'],
    ['an add without a value', { type: 'STATE_DELTA', delta: [{ op: 'add', path: '/a' }] }, 'STATE_DELTA/delta/0/value'],
    ['a snapshot without its value', { type: 'STATE_SNAPSHOT' }, 'STATE_SNAPSHOT/snapshot'],
    ['negative token usage', { type: 'RUN_ERROR', message: 'x', usage: [{ inputTokens: -1 }] }, 'RUN_ERROR/usage/0/inputTokens'],
    ['an interrupt outcome with nothing to answer', { type: 'RUN_FINISHED', ...run, outcome: { type: 'interrupt', interrupts: [] } }, 'RUN_FINISHED/outcome/interrupts'],
    ['an interrupt without a reason', { type: 'RUN_FINISHED', ...run, outcome: { type: 'interrupt', interrupts: [{ id: 'i' }] } }, 'RUN_FINISHED/outcome/interrupts/0/reason'],
    ['an outcome without a type', { type: 'RUN_FINISHED', ...run, outcome: {} }, 'RUN_FINISHED/outcome/type'],
    ['content that is neither text nor a list', { type: 'TOOL_CALL_RESULT', messageId: 'm', toolCallId: 'c', content: { text: 'x' } }, 'TOOL_CALL_RESULT/content'],
    ['an echoed input without messages', { type: 'RUN_STARTED', ...run, input: { ...run } }, 'RUN_STARTED/input/messages'],
    ['a message in a snapshot without an id', { type: 'MESSAGES_SNAPSHOT', messages: [{ role: 'user', content: 'x' }] }, 'MESSAGES_SNAPSHOT/messages/0/id'],
    ['a source without a title', { type: 'CUSTOM', name: 'keanu.source', value: { id: 's1', kind: 'web', uri: 'https://example.test' } }, 'keanu.source/value/title'],
    ['a citation with a negative offset', { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm', sourceId: 's', start: -1, end: 2, unit: 'codepoint' } }, 'keanu.citation/value/start'],
    ['a page region that is not numbers', { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm', sourceId: 's', start: 0, end: 2, unit: 'codepoint', locator: { kind: 'page', page: 1, box: ['a', 0, 1, 1] } } }, 'keanu.citation/value/locator/box/0'],
    ['suggestions that are not text', { type: 'CUSTOM', name: 'keanu.suggestions', value: { items: [1] } }, 'keanu.suggestions/value/items/0'],
    ['an empty suggestion', { type: 'CUSTOM', name: 'keanu.suggestions', value: { items: ['More?', ''] } }, 'keanu.suggestions/value/items/1'],
    ['more than eight suggestions', { type: 'CUSTOM', name: 'keanu.suggestions', value: { items: Array.from({ length: 9 }, (_, index) => `Q${index}`) } }, 'keanu.suggestions/value/items'],
    ['a source with an empty id', { type: 'CUSTOM', name: 'keanu.source', value: { id: '', kind: 'web', title: 'T', uri: 'https://example.test' } }, 'keanu.source/value/id'],
    ['a page numbered from zero', { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm', sourceId: 's', start: 0, end: 2, unit: 'codepoint', locator: { kind: 'page', page: 0 } } }, 'keanu.citation/value/locator/page'],
    ['a page region that is not four numbers', { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm', sourceId: 's', start: 0, end: 2, unit: 'codepoint', locator: { kind: 'page', page: 1, box: [0, 0, 1] } } }, 'keanu.citation/value/locator/box'],
    ['a table column numbered from zero', { type: 'CUSTOM', name: 'keanu.citation', value: { messageId: 'm', sourceId: 's', start: 0, end: 2, unit: 'codepoint', locator: { kind: 'table', sheet: 'S', rowId: 'r', column: 0 } } }, 'keanu.citation/value/locator/column'],
    ['a custom event without a value', { type: 'CUSTOM', name: 'app.x' }, 'CUSTOM/value'],
  ];
  for (const [name, input, place] of cases) test(name, () => malformed(input, place));

  test('the error names a place and never repeats the value', () => {
    try {
      decodeAgUi({ type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: { secret: 'do-not-print' } });
      assert.fail('expected a throw');
    } catch (error) {
      assert.ok(error instanceof AgentCoreError);
      assert.ok(!error.message.includes('do-not-print'));
    }
  });

  test('the lines the corpus marks as malformed are refused, the merely unknown are not', () => {
    const [frame] = frames('malformed-known-field').slice(3, 4);
    assert.ok(frame);
    malformed(frame.event, 'TEXT_MESSAGE_CONTENT/delta');
    for (const line of [2, 3, 6]) assert.doesNotThrow(() => decodeAgUi(frames('unknown-event')[line - 1]?.event));
  });

  test('without a listener, warnings are simply not reported', () => {
    assert.deepEqual(decodeAgUi({ type: 'TEXT_MESSAGE_END', messageId: 'm1', extra: 1 }), { type: 'TEXT_MESSAGE_END', messageId: 'm1' });
  });
});
