// What a tool card shows: the arguments and the result as text, cut at a length a page can hold; and the tone of
// the chip for each state of the call.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ToolState } from '../../src/index.ts';

import { prettyJson, resultText, TOOL_TEXT_LIMIT, toolTone } from '../../src/view/index.ts';

test('a value is printed as indented JSON; without one, the text it came as', () => {
  assert.deepEqual(prettyJson({ city: 'Turin', days: [1, 2] }, 'unused'), { text: '{\n  "city": "Turin",\n  "days": [\n    1,\n    2\n  ]\n}', truncated: false });
  assert.deepEqual(prettyJson(undefined, '{"city":'), { text: '{"city":', truncated: false });
  assert.deepEqual(prettyJson(null, ''), { text: 'null', truncated: false });
});

test('markup and markdown in a value stay characters', () => {
  const { text } = prettyJson({ html: '<img src=x onerror=alert(1)>', md: '**bold** [x](javascript:alert(1))' }, '');
  assert.match(text, /<img src=x onerror=alert\(1\)>/);
  assert.match(text, /\*\*bold\*\* \[x\]\(javascript:alert\(1\)\)/);
});

test('a long text is cut at the limit, 4,000 characters unless told otherwise', () => {
  assert.equal(TOOL_TEXT_LIMIT, 4000);
  const long = 'x'.repeat(5000);
  assert.deepEqual(prettyJson(undefined, long), { text: 'x'.repeat(4000), truncated: true });
  assert.deepEqual(prettyJson(undefined, long, 10), { text: 'x'.repeat(10), truncated: true });
  assert.deepEqual(prettyJson(undefined, 'x'.repeat(10), 10), { text: 'x'.repeat(10), truncated: false });
  assert.deepEqual(prettyJson(undefined, long, Infinity), { text: long, truncated: false });
});

test('a cut never splits a character in two', () => {
  const text = `${'x'.repeat(9)}😀tail`;
  assert.deepEqual(prettyJson(undefined, text, 10), { text: 'x'.repeat(9), truncated: true });
  assert.deepEqual(prettyJson(undefined, text, 11), { text: `${'x'.repeat(9)}😀`, truncated: true });
});

test('a result is its text: JSON indented, other words as they are, the parts of a list one after another', () => {
  assert.equal(resultText(undefined), undefined);
  assert.equal(resultText('sent'), 'sent');
  assert.equal(resultText('42'), '42');
  assert.equal(resultText('"quoted"'), '"quoted"');
  assert.equal(resultText('{"ok":true}'), '{\n  "ok": true\n}');
  assert.equal(resultText('[1]'), '[\n  1\n]');
  assert.equal(resultText('{"ok":'), '{"ok":');
  assert.equal(
    resultText([
      { type: 'text', text: 'First.' },
      { type: 'image', source: { type: 'url', value: 'https://files.example/a.png' } },
      { type: 'text', text: 'Second.' },
    ]),
    'First.\n[image]\nSecond.',
  );
  assert.equal(resultText([]), '');
});

test('each state has a tone, and the words of the chip say the state besides', () => {
  const tones: Record<ToolState, string> = {
    preparing: 'neutral',
    'awaiting-approval': 'attention',
    running: 'info',
    done: 'positive',
    failed: 'critical',
    denied: 'attention',
    cancelled: 'neutral',
  };
  for (const [state, tone] of Object.entries(tones)) assert.equal(toolTone(state as ToolState), tone, state);
  assert.equal(toolTone('unknown' as ToolState), 'neutral');
});
