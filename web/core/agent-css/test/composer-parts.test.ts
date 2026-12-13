// What the composer, its files and the actions of an answer gain when Angular draws them: a form inside the composer
// (the root is the host element, which the thread places), a thumbnail on an image chip, the copy control of
// @keanui/ui inside the actions, and shared surfaces and actions independent of the selected theme.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AGENT_MANIFEST } from '../src/index.ts';
import { partial, rules } from './helpers.ts';

function entry(name: string): (typeof AGENT_MANIFEST)[number] {
  const found = AGENT_MANIFEST.find((item) => item.name === name);
  assert.ok(found, name);
  return found;
}
const body = (name: string, selector: string): string =>
  rules(partial(name))
    .filter((rule) => rule.selectors.includes(selector))
    .map((rule) => rule.body)
    .join(';');

test('the composer has a form part that is the grid inside its root', () => {
  assert.ok(entry('agent-composer').parts.includes('form'));
  assert.match(body('agent-composer', '.keanu-agent-composer-form'), /display:\s*grid/);
  assert.doesNotMatch(body('agent-composer', '.keanu-agent-composer'), /display:\s*grid/);
});

test('the host leaves card and button finishes to the shared UI theme', () => {
  for (const name of ['agent-composer', 'agent-mcp', 'agent-approval', 'agent-tool-call']) {
    assert.doesNotMatch(body(name, '.keanu-' + name), /(?:background|box-shadow|border-radius|backdrop-filter):/, name);
  }
  assert.doesNotMatch(body('agent-composer', '.keanu-agent-composer .keanu-agent-composer-send'), /background|box-shadow/);
});

test('the field keeps its control edge', () => {
  // The field's own edge, in a control's edge colour (3:1): the gallery's contrast guard found the field without one.
  assert.match(body('agent-composer', '.keanu-agent-composer .keanu-agent-composer-field'), /border:\s*1px solid var\(--keanu-color-border-control\)/);
});

test('the awaiting-input status is not drawn as stop: the button of that status is send', () => {
  const css = partial('agent-composer');
  assert.doesNotMatch(css, /awaiting-input/);
});

test('an image chip has a small preview', () => {
  assert.ok(entry('agent-attachments').parts.includes('preview'));
  assert.match(body('agent-attachments', '.keanu-agent-attachments-preview'), /object-fit:\s*cover/);
});

test('the upload bar of a chip names itself for assistive technology only', () => {
  assert.match(body('agent-attachments', '.keanu-agent-attachments-progress .keanu-progress-label'), /clip-path/);
});

test('the copy control of the actions is the host of @keanui/ui, which draws no box of its own', () => {
  assert.match(body('agent-actions', '.keanu-agent-actions-copy'), /display:\s*contents/);
});

test('the time of the reasoning is part of its line, not pushed to the end', () => {
  assert.doesNotMatch(body('agent-reasoning', '.keanu-agent-reasoning-time'), /margin-inline-start/);
});

test('the list of files is gone while it has none: hidden wins over its flex display', () => {
  assert.match(body('agent-attachments', '.keanu-agent-attachments[hidden]'), /display:\s*none/);
});
