import assert from 'node:assert/strict';
import { test } from 'node:test';

import { combobox, multiselect, select, tagInput } from '../src/choices.ts';
import type { Control, Field, InputOptions } from '../src/shared.ts';
import { dom } from './dom.ts';

dom();

function fixture<T>(mount: (field: Field<T>) => Control<T>, value: T, options: Partial<InputOptions> = {}) {
  const root = document.createElement('div');
  const container = document.createElement('div');
  const uid = 'field';
  for (const part of ['label', 'detail', 'hint', 'error']) {
    const node = document.createElement('span');
    node.id = uid + '-' + part;
    container.append(node);
  }
  container.append(root);
  document.body.replaceChildren(container);
  const changes: T[] = [];
  const { signal } = new window.AbortController();
  const control = mount({
    root, value, options: { label: 'Choice', ...options }, uid, signal,
    change: next => changes.push(next), it: options.locale === 'it',
  });
  const input = root.querySelector('input');
  assert.ok(input, 'The field needs a focusable control');
  const key = (key: string) => input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  const rows = () => [...root.querySelectorAll<HTMLElement>('[role=option]')];
  const active = () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '');
  return { root, input, changes, key, type, rows, active, ...control };
}

const projects = [
  { value: 'ny', label: 'North yard', group: 'Active', tone: 'success', meta: 'NY-12' },
  { value: 'hf', label: 'Harbour front', group: 'Active', tone: 'success' },
  { value: 'om', label: 'Old mill', group: 'Active', tone: 'warning' },
  { value: 'ws', label: 'West school', group: 'Closed', disabled: true },
] as const;

test('Select distinguishes the active row from the committed one, skips disabled rows and cancels on Escape', () => {
  const { root, input, key, rows, active, changes, setValue } = fixture(select, 'hf', { options: projects });
  assert.equal(input.value, 'Harbour front');
  input.click();
  assert.equal(root.querySelectorAll('[role=group]').length, 2);
  assert.equal(rows()[1]?.getAttribute('aria-selected'), 'true');
  assert.equal(active(), rows()[1]);
  rows()[3]?.click();
  key('End');
  assert.equal(active(), rows()[2]);
  assert.equal(input.value, 'Harbour front');
  key('Escape');
  assert.equal(input.getAttribute('aria-expanded'), 'false');
  assert.equal(active(), null);
  assert.deepEqual(changes, []);
  key('ArrowDown');
  key('Home');
  key('Enter');
  assert.equal(input.value, 'North yard');
  setValue('om');
  assert.equal(input.value, 'Old mill');
  assert.deepEqual(changes, ['ny']);
});

test('Combobox filters and marks a substring, commits the option value, and supports clearing', () => {
  const { root, input, type, rows, changes } = fixture(combobox, '', {
    options: [...projects, { value: 'lh', label: 'Lakehart' }], optionName: 'clients', total: 41,
  });
  type('Har');
  assert.equal(rows().length, 2);
  assert.equal(rows()[1]?.querySelector('mark')?.textContent, 'har');
  assert.match(root.textContent, /2 of 41 clients/);
  rows()[1]?.click();
  assert.equal(input.value, 'Lakehart');
  root.querySelector('button')?.click();
  assert.equal(input.value, '');
  assert.deepEqual(changes, ['lh', '']);
});

test('Only an enabled create action commits unmatched text, as text rather than markup', () => {
  const { input, key, type, changes, root } = fixture(combobox, '', { allowCreate: true, locale: 'it' });
  type('<img src=x>');
  assert.match(root.textContent, /Crea/);
  assert.equal(root.querySelector('img'), null);
  key('Enter');
  assert.equal(input.value, '<img src=x>');
  assert.deepEqual(changes, ['<img src=x>']);
  const locked = fixture(combobox, 'hf', { options: projects });
  locked.type('Missing');
  locked.key('Enter');
  locked.key('Escape');
  assert.equal(locked.input.value, 'Harbour front');
  assert.deepEqual(locked.changes, []);
});

test('Multiselect keeps the menu open across choices and synchronises checks, removable chips and counts', () => {
  const { input, root, key, type, rows, changes, active } = fixture(multiselect, ['ar'], {
    options: [
      { value: 'ar', label: 'Ada Rossi', avatar: 'AR' },
      { value: 'gc', label: 'Gio Conti', avatar: 'GC' },
    ], open: true, activeIndex: 1,
  });
  assert.equal(active(), rows()[1]);
  assert.equal(root.querySelector('[role=listbox]')?.getAttribute('aria-multiselectable'), 'true');
  key('Enter');
  assert.equal(input.getAttribute('aria-expanded'), 'true');
  assert.equal(rows()[1]?.getAttribute('aria-selected'), 'true');
  assert.equal(document.getElementById('field-detail')?.textContent, '2 selected');
  root.querySelector<HTMLButtonElement>('[aria-label="Remove Ada Rossi"]')?.click();
  type('Ada');
  assert.equal(rows().length, 1);
  rows()[0]?.click();
  key('Backspace');
  root.querySelector<HTMLButtonElement>('.keanu-ic-layer button')?.click();
  assert.deepEqual(changes, [['ar', 'gc'], ['gc'], ['gc', 'ar'], ['gc'], []]);
  assert.equal(document.getElementById('field-detail')?.textContent, '0 selected');
});

test('Tag input adds trimmed tags with comma and Enter, flags invalid text and clears the error after removal', () => {
  const { input, root, key, type, changes, setValue } = fixture(tagInput, ['cemento'], { locale: 'it' });
  type('  caffè 2 ');
  key(',');
  type('notte#');
  key('Enter');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  assert.match(document.getElementById('field-error')?.textContent ?? '', /notte#/);
  assert.equal(input.checkValidity(), false);
  key('Backspace');
  assert.equal(input.checkValidity(), true);
  assert.equal(document.getElementById('field-error')?.textContent, '');
  root.querySelector<HTMLButtonElement>('[aria-label="Rimuovi cemento"]')?.click();
  assert.deepEqual(changes, [['cemento', 'caffè 2'], ['cemento', 'caffè 2', 'notte#'], ['cemento', 'caffè 2'], ['caffè 2']]);
  setValue([]);
  assert.equal(root.querySelector('button'), null);
});

test('Disabled fields keep all their native actions disabled', () => {
  for (const { input, root } of [
    fixture(combobox, 'hf', { options: projects, disabled: true }),
    fixture(multiselect, ['ny'], { options: projects, disabled: true }),
    fixture(tagInput, ['paper'], { disabled: true }),
  ]) {
    assert.ok(input.disabled);
    assert.equal(root.querySelector('button:enabled'), null);
  }
});
