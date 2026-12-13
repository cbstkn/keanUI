import assert from 'node:assert/strict';
import { test } from 'node:test';

import { datePicker, dateRangePicker, timePicker } from '../src/calendar.ts';
import type { Control, Field, InputOptions } from '../src/shared.ts';
import { dom } from './dom.ts';

dom();

function mount<T>(create: (field: Field<T>) => Control<T>, value: T, options: Partial<InputOptions> = {}) {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const changes: T[] = [];
  const control = create({
    root, value, options: { label: 'Visit', today: '2026-12-11', ...options },
    it: options.locale === 'it', uid: 'visit', signal: new AbortController().signal,
    change: next => changes.push(next),
  });
  function get(selector: string) {
    const node = root.querySelector<HTMLElement>(selector);
    assert.ok(node, selector);
    return node;
  }
  const trigger = get('[role=combobox]');
  function key(key: string) {
    document.activeElement?.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  }
  return { root, changes, control, get, trigger, key };
}

test('a calendar starts on Monday, shows today separately and selects a date in the adjacent month', () => {
  const { root, trigger, changes, control, get } = mount(datePicker, '2026-12-14');
  assert.equal(trigger.textContent, 'Mon 14 Dec 2026');
  trigger.click();
  assert.equal(get('[role=grid] th').textContent, 'Mo');
  assert.equal(get('[aria-current=date]').textContent, '11');
  assert.equal(document.activeElement?.textContent, '14');
  get('[value="2027-01-01"]').click();
  assert.deepEqual(changes, ['2027-01-01']);
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(document.activeElement, trigger);
  control.setValue('2026-12-19');
  assert.equal(trigger.textContent, 'Sat 19 Dec 2026');
  trigger.click();
  get('.keanu-ic-cal-foot button:first-child').click();
  trigger.click();
  get('.keanu-ic-cal-foot button:last-child').click();
  assert.deepEqual(changes, ['2027-01-01', '2026-12-11', '']);
  assert.ok(root.contains(document.activeElement));
});

test('the keyboard crosses leap day, honours bounds and dismisses without committing', () => {
  const { trigger, changes, key, get } = mount(datePicker, '2028-02-28', { locale: 'it', max: '2028-03-01' });
  trigger.focus();
  key('ArrowDown');
  key('ArrowRight');
  assert.equal(document.activeElement?.textContent, '29');
  key('ArrowRight');
  key('ArrowRight');
  assert.equal(document.activeElement?.getAttribute('value'), '2028-03-01');
  assert.ok(get('[value="2028-03-02"]').matches(':disabled'));
  key('Escape');
  assert.deepEqual(changes, []);
  assert.equal(document.activeElement, trigger);
  trigger.click();
  get('[aria-label="Mese successivo"]').click();
  get('[value="2028-03-01"]').click();
  assert.deepEqual(changes, ['2028-03-01']);
});

test('a two-month draft previews both directions, counts inclusive days and applies only a complete range', () => {
  const { root, trigger, changes, get } = mount(dateRangePicker, ['2026-11-24', '2026-12-09']);
  trigger.click();
  assert.equal(root.querySelectorAll('[role=grid]').length, 2);
  assert.equal(get('[role=status] strong').textContent, '16 days');
  assert.equal(root.querySelectorAll('.keanu-ic-in-range').length, 14);
  get('[value="2026-12-01"]').click();
  const apply = get('.keanu-ic-range-foot .keanu-ic-primary');
  assert.ok(apply.matches(':disabled'));
  get('[value="2026-11-28"]').dispatchEvent(new window.MouseEvent('mouseenter'));
  assert.equal(get('[role=status] strong').textContent, '4 days');
  assert.ok(apply.matches(':disabled'));
  get('[value="2026-11-28"]').click();
  assert.deepEqual(changes, []);
  apply.click();
  assert.deepEqual(changes, [['2026-11-28', '2026-12-01']]);
  assert.equal(document.activeElement, trigger);
});

test('range presets resolve against local today, cancel restores the committed range and external updates stay silent', () => {
  const { trigger, changes, get, control } = mount(dateRangePicker, ['2026-07-01', '2026-09-30']);
  assert.match(trigger.textContent ?? '', /Last quarter.*1 Jul to 30 Sep 2026/);
  trigger.click();
  get('.keanu-ic-presets button:nth-child(2)').click();
  assert.equal(get('[role=status] strong').textContent, '7 days');
  get('.keanu-ic-range-foot .keanu-ic-ghost').click();
  trigger.click();
  assert.equal(get('[role=status] strong').textContent, '92 days');
  get('.keanu-ic-presets button:nth-child(2)').click();
  get('.keanu-ic-range-foot .keanu-ic-primary').click();
  control.setValue(['2027-01-01', '2027-01-02']);
  assert.match(trigger.textContent ?? '', /1 Jan 2027.*2 Jan 2027/);
  assert.deepEqual(changes, [['2026-12-05', '2026-12-11']]);
});

test('the last quarter rolls into the previous year in January', () => {
  const { trigger, get, changes } = mount(dateRangePicker, ['', ''], { today: '2027-01-03', locale: 'it' });
  trigger.click();
  get('.keanu-ic-presets button:nth-child(4)').click();
  get('.keanu-ic-range-foot .keanu-ic-primary').click();
  assert.deepEqual(changes, [['2026-10-01', '2026-12-31']]);
});

test('time options cover all 96 quarters and the keyboard changes only on confirmation', () => {
  const { root, trigger, key, changes, get, control } = mount(timePicker, '08:30');
  trigger.focus();
  trigger.click();
  assert.equal(root.querySelectorAll('[role=option]').length, 96);
  assert.equal(get('[aria-selected=true]').textContent, '08:30');
  key('ArrowUp');
  assert.deepEqual(changes, []);
  key('Enter');
  assert.equal(trigger.textContent, '08:15');
  trigger.click();
  key('End');
  key('Enter');
  control.setValue('10:45');
  assert.equal(trigger.textContent, '10:45');
  assert.deepEqual(changes, ['08:15', '23:45']);
});

test('bounded time choices use the supplied minute step and disabled controls cannot open', () => {
  const { root, trigger, changes, get } = mount(timePicker, '07:45', { min: '07:45', max: '08:45', step: 30 });
  trigger.click();
  assert.deepEqual([...root.querySelectorAll('[role=option]')].map(node => node.textContent), ['07:45', '08:15', '08:45']);
  get('[role=option]:last-child').click();
  assert.deepEqual(changes, ['08:45']);
  const disabled = mount(dateRangePicker, ['', ''], { disabled: true });
  disabled.trigger.click();
  assert.ok(disabled.trigger.matches(':disabled'));
  assert.equal(disabled.trigger.getAttribute('aria-expanded'), 'false');
});

test('a disabled picker cannot commit from its popup actions', () => {
  const date = mount(datePicker, '2026-12-14', { disabled: true });
  date.get('.keanu-ic-cal-foot button').click();
  assert.deepEqual(date.changes, []);
  const range = mount(dateRangePicker, ['2026-12-01', '2026-12-09'], { disabled: true });
  range.get('.keanu-ic-range-foot .keanu-ic-primary').click();
  assert.deepEqual(range.changes, []);
});

test('a disabled time option cannot commit a change', () => {
  const time = mount(timePicker, '07:45', { disabled: true });
  time.get('[role=option]').click();
  assert.deepEqual(time.changes, []);
});

test('opening specimens can highlight a different day or time without taking focus or changing selection', () => {
  const date = mount(datePicker, '2026-12-14', { open: true, activeIndex: 16 });
  assert.equal(date.get('.keanu-ic-day.keanu-ic-is-hover').textContent, '17');
  assert.equal(date.get('[aria-selected=true]').textContent, '14');
  assert.equal(document.activeElement, document.body);
  const time = mount(timePicker, '08:30', { open: true, activeIndex: 33 });
  assert.equal(time.get('.keanu-ic-item.keanu-ic-active').textContent, '08:15');
  assert.equal(time.get('[aria-selected=true]').textContent, '08:30');
  assert.equal(document.activeElement, document.body);
  time.trigger.focus();
  time.key('Enter');
  assert.deepEqual(time.changes, ['08:15']);
});

test('month and year keyboard navigation clamp to the last available day', () => {
  const { trigger, key } = mount(datePicker, '2028-01-31');
  trigger.click();
  key('PageDown');
  assert.equal(document.activeElement?.getAttribute('value'), '2028-02-29');
  document.activeElement?.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'PageDown', shiftKey: true }));
  assert.equal(document.activeElement?.getAttribute('value'), '2029-02-28');
});

test('the scrollable time list can receive keyboard focus and confirm the highlighted time', () => {
  const { trigger, get, key, changes } = mount(timePicker, '07:30');
  trigger.click();
  const list = get('[role=listbox]');
  assert.equal(list.tabIndex, 0);
  list.focus();
  key('ArrowDown');
  const id = list.getAttribute('aria-activedescendant');
  assert.equal(get('#' + id).textContent, '07:45');
  key('Enter');
  assert.deepEqual(changes, ['07:45']);
  assert.equal(document.activeElement, trigger);
});

test('a range containing an impossible external date cannot be submitted', () => {
  const { trigger, get, changes } = mount(dateRangePicker, ['2026-02-01', '2026-02-29'], { error: 'Invalid date' });
  assert.equal(trigger.getAttribute('aria-invalid'), 'true');
  trigger.click();
  const apply = get('.keanu-ic-range-foot .keanu-ic-primary');
  assert.ok(apply.matches(':disabled'));
  apply.click();
  assert.deepEqual(changes, []);
});
