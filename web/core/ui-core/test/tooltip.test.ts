// What the tooltips of a page share: one at a time, the next at once while warm, and the keys that move the focus.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { manualClock, TOOLTIP_TIMES, tooltipGroup } from '../src/index.ts';

test('a tooltip that shows sends away the one that showed, so one shows at a time', () => {
  const group = tooltipGroup({ clock: manualClock() });
  const sent: string[] = [];
  const first = () => sent.push('first');
  const second = () => sent.push('second');
  group.shows(first);
  group.shows(first);
  group.shows(second);
  assert.deepEqual(sent, ['first']);
});

test('while one shows, and a moment after it goes, the next shows at once', () => {
  const clock = manualClock(10_000);
  const group = tooltipGroup({ clock });
  assert.equal(group.warm(), false);
  const release = () => undefined;
  group.shows(release);
  assert.equal(group.warm(), true);
  group.gone(release);
  group.gone(release);
  clock.advance(TOOLTIP_TIMES.warm - 1);
  assert.equal(group.warm(), true);
  clock.advance(1);
  assert.equal(group.warm(), false);
});

test('only a key that moves the focus makes a focus the keyboard\'s, until a pointer is pressed', () => {
  const group = tooltipGroup();
  assert.equal(group.focusMoved(), false);
  group.key('Tab');
  assert.equal(group.focusMoved(), true);
  group.press();
  assert.equal(group.focusMoved(), false);
  group.key('ArrowDown');
  assert.equal(group.focusMoved(), true);
  group.key('Escape');
  assert.equal(group.focusMoved(), false);
  assert.deepEqual(TOOLTIP_TIMES, { linger: 120, delay: 300, warm: 300 });
});

test('without a clock it reads the time of the system', () => {
  const group = tooltipGroup({ warmMs: 60_000 });
  const release = () => undefined;
  group.shows(release);
  group.gone(release);
  assert.equal(group.warm(), true);
});
