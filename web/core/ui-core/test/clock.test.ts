// The injected clock: a test moves time by hand; the system clock is the real one.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { manualClock, systemClock } from '../src/index.ts';

test('a manual clock runs the timers that fall due, in the order of their times', () => {
  const clock = manualClock(1000);
  const runs: string[] = [];
  clock.setTimeout(() => runs.push(`b at ${clock.now()}`), 200);
  clock.setTimeout(() => runs.push(`a at ${clock.now()}`), 100);
  const cancel = clock.setTimeout(() => runs.push('never'), 150);
  cancel();
  clock.advance(150);
  assert.deepEqual(runs, ['a at 1100']);
  assert.equal(clock.now(), 1150);
  assert.equal(clock.pending(), 1);
  clock.advance(100);
  assert.deepEqual(runs, ['a at 1100', 'b at 1200']);
  assert.equal(clock.now(), 1250);
});

test('a timer set by a timer runs in the same advance when it falls due within it; a negative wait is none', () => {
  const clock = manualClock();
  const runs: number[] = [];
  clock.setTimeout(() => {
    runs.push(clock.now());
    clock.setTimeout(() => runs.push(clock.now()), 10);
  }, 10);
  clock.setTimeout(() => runs.push(clock.now()), -5);
  clock.advance(30);
  assert.deepEqual(runs, [0, 10, 20]);
});

test('the system clock reads the time and sets real timers that can be cancelled', async () => {
  const before = Date.now();
  assert.ok(systemClock.now() >= before);
  let ran = false;
  systemClock.setTimeout(() => (ran = true), 0)();
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(ran, false);
  await new Promise<void>((resolve) => systemClock.setTimeout(resolve, 1));
});
