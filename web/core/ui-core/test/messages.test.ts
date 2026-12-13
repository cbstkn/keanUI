// How the floating messages behave without a page: order, folding, times, timers and the words of a live region.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  type FeedbackIncident,
  foldedMessages,
  manualClock,
  MESSAGE_TIMES,
  messageOrder,
  messageTimers,
  nextWords,
  OPEN_ON_PHONE,
  timedMessages,
  waitsForCountdown,
} from '../src/index.ts';

const error: FeedbackIncident = { kind: 'unavailable', code: 'S-1', message: 'Down.', deadline: null };
const warning: FeedbackIncident = { kind: 'limited', code: 'S-2', message: 'Wait.', deadline: null, tone: 'warning' };
const counted: FeedbackIncident = { ...warning, kind: 'later', code: 'S-3', deadline: 5000 };

test('the order is the question, the lost connection, the incidents, the outcome', () => {
  const question = { q: 1 };
  const offline = { o: 1 };
  const outcome = { message: 'Saved.' };
  assert.deepEqual(messageOrder({ question, offline, incidents: [error, warning], outcome }), [question, offline, error, warning, outcome]);
  assert.deepEqual(messageOrder({ question: null, offline: null, incidents: [], outcome: null }), []);
});

test('a phone shows two open and folds the others until the reader opens them; a desktop folds nothing', () => {
  const all = [1, 2, 3, 4];
  assert.equal(OPEN_ON_PHONE, 2);
  assert.deepEqual(foldedMessages(all, true, false), [3, 4]);
  assert.deepEqual(foldedMessages(all, true, true), []);
  assert.deepEqual(foldedMessages(all, false, false), []);
});

test('each message has its own time; a warning with a countdown waits for it; a folded one has not started', () => {
  const offline = {};
  const undoable = { message: 'Removed.', undo: () => undefined };
  const left: string[] = [];
  const leave = {
    offline: () => left.push('offline'),
    incident: (item: FeedbackIncident) => left.push(item.code),
    outcome: () => left.push('outcome'),
  };
  const timed = timedMessages({ offline, incidents: [error, warning, counted], outcome: undoable, folded: [] }, MESSAGE_TIMES, leave);
  assert.deepEqual(timed.map((item) => item.time), [8000, 10_000, 8000, 10_000]);
  for (const item of timed) item.leave();
  assert.deepEqual(left, ['offline', 'S-1', 'S-2', 'outcome']);
  assert.equal(waitsForCountdown(counted), true);
  assert.equal(waitsForCountdown({ ...counted, tone: 'error' }), false);
  const plain = timedMessages({ offline: null, incidents: [error], outcome: { message: 'Saved.' }, folded: [error] }, MESSAGE_TIMES, leave);
  assert.deepEqual(plain.map((item) => item.time), [6000]);
  assert.deepEqual(timedMessages({ offline, incidents: [], outcome: undoable, folded: [offline, undoable] }, MESSAGE_TIMES, leave), []);
});

test('the timers send each message away after its time, counted from when it first showed', () => {
  const clock = manualClock();
  const timers = messageTimers(clock);
  const left: string[] = [];
  const a = { key: {}, time: 6000, leave: () => left.push('a') };
  const b = { key: {}, time: 10_000, leave: () => left.push('b') };
  timers.update([a], false);
  clock.advance(4000);
  timers.update([a, b], false);
  clock.advance(2000);
  assert.deepEqual(left, ['a']);
  timers.update([b], false);
  clock.advance(8000);
  assert.deepEqual(left, ['a', 'b']);
});

test('while the time is stopped nothing leaves, and each message has its whole time again afterwards', () => {
  const clock = manualClock();
  const timers = messageTimers(clock);
  const left: string[] = [];
  const a = { key: {}, time: 6000, leave: () => left.push('a') };
  timers.update([a], false);
  clock.advance(5000);
  timers.update([a], true);
  clock.advance(10_000);
  assert.deepEqual(left, []);
  timers.update([a], false);
  clock.advance(5999);
  assert.deepEqual(left, []);
  clock.advance(1);
  assert.deepEqual(left, ['a']);
});

test('a message that went and came back starts its time again; dispose cancels every timer', () => {
  const clock = manualClock();
  const timers = messageTimers(clock);
  const left: string[] = [];
  const a = { key: {}, time: 6000, leave: () => left.push('a') };
  timers.update([a], false);
  clock.advance(5000);
  timers.update([], false);
  timers.update([a], false);
  clock.advance(5000);
  assert.deepEqual(left, []);
  timers.dispose();
  clock.advance(60_000);
  assert.deepEqual(left, []);
  assert.equal(clock.pending(), 0);
});

test('a live region is given the words joined, and the same words again with an invisible mark so they are said again', () => {
  assert.equal(nextWords('', []), null);
  assert.equal(nextWords('', ['Saved.', 'Sent.']), 'Saved. Sent.');
  assert.equal(nextWords('Saved.', ['Saved.']), 'Saved.\u200b');
  assert.equal(nextWords('Saved.\u200b', ['Saved.']), 'Saved.');
});

test('the default times stay within the 5 to 10 seconds a reader needs', () => {
  assert.deepEqual(MESSAGE_TIMES, { success: 6000, undo: 10_000, warning: 8000, error: 10_000 });
});
