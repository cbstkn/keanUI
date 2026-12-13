// Exercise the standalone CSS export so an application can load the assistant on its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/assistant';\n@include assistant.assistant();", { loadPaths: [folder] }).css;

function declarations(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (!(match[1] ?? '').split(',').map((item) => item.trim()).includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

test('the user bubble colours only the message so edit and branch actions keep their own ink', () => {
  const bubble = declarations('.keanu-assistant-turn[data-role=user] .keanu-assistant-body');
  assert.match(bubble['background'] ?? '', /var\(--keanu-bubble-background,/);
  assert.match(bubble['color'] ?? '', /var\(--keanu-bubble-ink,/);
  assert.equal(declarations('.keanu-assistant-body')['white-space'], 'pre-wrap');
});

test('actions wrap at narrow widths, keeping the branch stepper together and feedback visible', () => {
  assert.equal(declarations('.keanu-assistant-commands')['flex-wrap'], 'wrap');
  const branch = declarations('.keanu-assistant-branch');
  assert.equal(branch['display'], 'inline-flex');
  assert.equal(branch['font-variant-numeric'], 'tabular-nums');
  assert.equal(declarations('.keanu-assistant-commands [aria-pressed=true]')['color'], 'var(--keanu-color-accent)');
  assert.equal(declarations('.keanu-assistant-suggestions')['flex-wrap'], 'wrap');
});

test('steps and the floating panel have a full touch target, editors stay hidden until requested', () => {
  for (const selector of ['.keanu-assistant-steps > summary', '.keanu-assistant-toggle']) {
    assert.equal(declarations(selector)['min-block-size'], 'var(--keanu-target-size)', selector);
  }
  assert.equal(declarations('.keanu-assistant-editor')['display'], undefined);
  assert.equal(declarations('.keanu-assistant-editor:not([hidden])')['display'], 'flex');
  assert.equal(declarations('.keanu-assistant-source-detail')['display'], undefined);
});

test('sidecar and floating constrain only the transcript, keeping access to the draft', () => {
  for (const layout of ['sidecar', 'floating']) {
    const log = declarations(`.keanu-assistant[data-layout=${layout}] .keanu-assistant-log`);
    assert.equal(log['overflow-y'], 'auto');
    assert.ok(log['max-block-size']);
    assert.equal(log['overscroll-behavior'], 'contain');
  }
  assert.equal(declarations('.keanu-assistant-field')['min-block-size'], 'var(--keanu-target-size)');
});

test('surfaces and controls inherit the Card, Button and field presets', () => {
  for (const selector of ['.keanu-assistant-approval', '.keanu-assistant-composer', '.keanu-assistant-source.keanu-button', '.keanu-assistant-suggestions button']) {
    const rules = declarations(selector);
    for (const property of ['background', 'border', 'border-color']) assert.equal(rules[property], undefined, selector);
  }
  assert.equal(declarations('.keanu-assistant-field')['border'], undefined);
  assert.equal(declarations('.keanu-assistant-source [data-reference]')['font-variant-numeric'], 'tabular-nums');
});

test('the send arrow points up only while the stop control is absent', () => {
  assert.equal(declarations('.keanu-assistant:has(.keanu-assistant-log[aria-busy=false]) .keanu-assistant-composer .keanu-button .keanu-icon')['rotate'], '-90deg');
});

test('the plain Button variant keeps the shared hit area without raising secondary actions', () => {
  const buttons = compileString("@use 'scss/buttons'; @include buttons.buttons();", { loadPaths: [folder] }).css;
  assert.match(buttons, /\.keanu-button-plain \{[^}]*border-color: transparent;[^}]*background: transparent;[^}]*box-shadow: none;/);
});

test('the transcript and draft adopt the preset surfaces, typography and field geometry', () => {
  assert.match(declarations('.keanu-assistant-log:not(:empty)')['box-shadow'] ?? '', /--keanu-shadow-panel/);
  assert.match(declarations('.keanu-assistant-composer')['border-radius'] ?? '', /--keanu-composer-radius/);
  assert.match(declarations('.keanu-assistant-turn[data-role=assistant] .keanu-assistant-author')['font-family'] ?? '', /--keanu-font-display/);
  assert.match(declarations('.keanu-assistant-steps .keanu-status-chip')['white-space'] ?? '', /normal/);
});
