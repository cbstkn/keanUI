import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Field, InputOptions } from '../src/shared.ts';
import { numberInput, otpInput, rangeSlider, slider, toggle, toggleGroup } from '../src/values.ts';
import { dom } from './dom.ts';

dom();

function field<T>(value: T, options: InputOptions): Field<T> & { changes: T[] } {
  const root = document.createElement('div');
  const detail = document.createElement('span');
  detail.id = 'test-detail';
  document.body.replaceChildren(detail, root);
  const changes: T[] = [];
  return {
    root, value, options, changes, change: next => changes.push(next),
    it: options.locale === 'it', uid: 'test', signal: new window.AbortController().signal,
  };
}

function edit(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

test('number steppers honour fractional steps and limits, allow clearing and stay silent on external changes', () => {
  const f = field<number | null>(7.5, { label: 'Contingency', unit: '%', min: 7, max: 8, step: 0.5 });
  const control = numberInput(f);
  const input = f.root.querySelector('input');
  const [less, more] = f.root.querySelectorAll('button');
  assert.ok(input && less && more);
  assert.equal(input.type, 'number');
  more.click();
  assert.equal(input.value, '8');
  assert.ok(more.disabled);
  less.click();
  edit(input, '');
  control.setValue(7);
  assert.ok(less.disabled);
  assert.deepEqual(f.changes, [8, 7.5, null]);
});

test('typed numbers outside the limits are invalid until corrected', () => {
  const f = field<number | null>(8, { label: 'Crew size', min: 1, max: 40 });
  numberInput(f);
  const input = f.root.querySelector('input');
  assert.ok(input);
  edit(input, '41');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.ok(!input.checkValidity());
  edit(input, '14');
  assert.ok(input.checkValidity());
  assert.notEqual(input.getAttribute('aria-invalid'), 'true');
  assert.equal(f.changes.at(-1), 14);
});

test('a pasted code keeps its leading zero, drops separators and updates the six visible cells', () => {
  const f = field('12', { label: 'Codice', error: 'Scaduto' });
  const control = otpInput(f);
  const input = f.root.querySelector('input');
  assert.ok(input);
  assert.equal(input.autocomplete, 'one-time-code');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  input.select();
  const paste = new window.Event('paste', { cancelable: true });
  Object.assign(paste, { clipboardData: { getData: () => '048-159' } });
  input.dispatchEvent(paste);
  assert.ok(paste.defaultPrevented);
  assert.equal(input.value, '048159');
  assert.equal(f.root.textContent, '048159');
  edit(input, '3b4');
  assert.equal(input.value, '34');
  control.setValue('012');
  assert.equal(f.root.textContent, '012');
  assert.deepEqual(f.changes, ['048159', '34']);
});

test('the slider announces the unit and keeps its scale separate from the current value', () => {
  const f = field(8, { label: 'Contingency', min: 0, max: 20, step: 0.5, unit: '%', marks: [0, 5, 10, 15, 20] });
  const control = slider(f);
  const input = f.root.querySelector('input');
  assert.ok(input);
  assert.equal(input.type, 'range');
  assert.equal(input.getAttribute('aria-valuetext'), '8%');
  assert.equal(f.root.querySelector('.keanu-ic-scale')?.textContent, '05101520');
  edit(input, '14.5');
  assert.equal(document.getElementById('test-detail')?.textContent, '14.5%');
  control.setValue(4);
  assert.equal(input.value, '4');
  assert.deepEqual(f.changes, [14.5]);
});

test('the two range thumbs cannot cross in either direction and have distinct localized labels', () => {
  const f = field<readonly [number, number]>([40, 120], { label: 'Budget', locale: 'it', unit: '€k', max: 200 });
  const control = rangeSlider(f);
  const [low, high] = f.root.querySelectorAll('input');
  assert.ok(low && high);
  assert.match(low.getAttribute('aria-label') ?? '', /minimo/i);
  assert.match(high.getAttribute('aria-label') ?? '', /massimo/i);
  edit(low, '160');
  assert.equal(low.value, '120');
  edit(low, '90');
  edit(high, '60');
  assert.equal(high.value, '90');
  control.setValue([30, 60]);
  assert.equal(document.getElementById('test-detail')?.textContent, '€30k a €60k');
  assert.deepEqual(f.changes, [[120, 120], [90, 120], [90, 90]]);
});

test('a toggle exposes its pressed state and count and never submits the form', () => {
  const f = field(false, { label: 'Filters', icon: 'filter', count: 3 });
  const control = toggle(f);
  const button = f.root.querySelector('button');
  assert.ok(button);
  assert.equal(button.type, 'button');
  assert.match(button.textContent, /Filters.*3/);
  button.click();
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  control.setValue(false);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(f.changes, [true]);
});

const views = [
  { value: 'list', label: 'List', icon: 'list' },
  { value: 'board', label: 'Board', icon: 'board', disabled: true },
  { value: 'calendar', label: 'Calendar', icon: 'calendar' },
];

test('arrow navigation skips disabled segments and single selection replaces the active option', () => {
  const f = field<readonly string[]>(['list'], { label: 'View', options: views });
  toggleGroup(f);
  const [list, board, calendar] = f.root.querySelectorAll('button');
  assert.ok(list && board && calendar);
  assert.equal(list.getAttribute('aria-label'), 'List');
  assert.ok(list.querySelector('path')?.getAttribute('d'));
  assert.ok(board.querySelector('path')?.getAttribute('d'));
  assert.ok(board.disabled);
  list.focus();
  list.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(document.activeElement, calendar);
  calendar.click();
  assert.equal(list.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(f.changes, [['calendar']]);
});

test('a multi-select group toggles options independently and respects external updates', () => {
  const f = field<readonly string[]>(['list'], { label: 'View', options: views, multiple: true });
  const control = toggleGroup(f);
  const [list, , calendar] = f.root.querySelectorAll('button');
  assert.ok(list && calendar);
  calendar.click();
  list.click();
  control.setValue([]);
  assert.equal(calendar.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(f.changes, [['list', 'calendar'], ['calendar']]);
});

test('disabled controls have no active fields or actions', () => {
  const options = { label: 'Disabled', options: views, disabled: true };
  for (const mount of [
    () => numberInput(field<number | null>(1, options)),
    () => otpInput(field('123', options)),
    () => slider(field(8, options)),
    () => rangeSlider(field<readonly [number, number]>([12, 14], options)),
    () => toggle(field(false, options)),
    () => toggleGroup(field<readonly string[]>([], options)),
  ]) {
    mount();
    assert.ok(document.querySelector('input, button'));
    assert.equal(document.querySelector(':enabled'), null);
  }
});
