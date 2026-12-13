// The messages of the application as a store: outcomes in order, one incident per kind, a question that waits.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createFeedback,
  currentOutcome,
  currentQuestion,
  type FeedbackIncident,
  incidentTone,
  isAnnounced,
  isReported,
  newSupportCode,
  shownIncidents,
} from '../src/index.ts';

const down: FeedbackIncident = { kind: 'unavailable', code: 'S-1', message: 'The service does not answer.', deadline: null };
/** A value the test expects to be there. */
function must<T>(value: T | null | undefined): T {
  assert.ok(value !== null && value !== undefined);
  return value;
}
const outcome = (feedback: ReturnType<typeof createFeedback>) => currentOutcome(feedback.get());
const incidents = (feedback: ReturnType<typeof createFeedback>) => shownIncidents(feedback.get());

test('a support code is 16 random hexadecimal digits in capitals, after its prefix; the store starts with one', () => {
  assert.match(newSupportCode(), /^[0-9A-F]{16}$/);
  assert.match(newSupportCode('AB-'), /^AB-[0-9A-F]{16}$/);
  assert.notEqual(newSupportCode(), newSupportCode());
  assert.match(createFeedback({ supportCodePrefix: 'XY-' }).get().supportCode, /^XY-[0-9A-F]{16}$/);
});

test('queues outcomes, one at a time, and never twice while one waits its turn', () => {
  const feedback = createFeedback();
  feedback.success('Saved.');
  feedback.success('Sent.');
  feedback.success('Sent.');
  assert.equal(outcome(feedback)?.message, 'Saved.');
  feedback.dismissOutcome(must(outcome(feedback)));
  assert.equal(outcome(feedback)?.message, 'Sent.');
  feedback.dismissOutcome({ message: 'Sent.' });
  assert.equal(outcome(feedback)?.message, 'Sent.', 'only the outcome on screen is dismissed');
  feedback.dismissOutcome(must(outcome(feedback)));
  assert.equal(outcome(feedback), null);
});

test('replaces an outcome on screen that happens again, so it is said again; withdraws one on request', () => {
  const feedback = createFeedback();
  feedback.success('Saved.');
  const first = outcome(feedback);
  feedback.success('Saved.');
  assert.notEqual(outcome(feedback), first);
  assert.equal(outcome(feedback)?.message, 'Saved.');
  const withdraw = feedback.success('Sent.');
  withdraw();
  feedback.dismissOutcome(must(outcome(feedback)));
  assert.equal(outcome(feedback), null);
});

test('undoes the outcome on screen and lets it go; another outcome is not undone', () => {
  const feedback = createFeedback();
  let undone = 0;
  const undo = () => undone++;
  feedback.success('Removed.', undo);
  feedback.undo({ message: 'Removed.', undo });
  assert.equal(undone, 0);
  feedback.undo(must(outcome(feedback)));
  assert.equal(undone, 1);
  assert.equal(outcome(feedback), null);
  feedback.success('Plain.');
  feedback.undo(must(outcome(feedback)));
  assert.equal(outcome(feedback), null);
});

test('keeps one incident per kind, the one that lasts longest; the latest report gives the support code', () => {
  const feedback = createFeedback();
  feedback.report('GET /a', down);
  feedback.report('GET /b', { ...down, code: 'S-2', deadline: Date.now() + 1000 });
  feedback.report('GET /d', { ...down, code: 'S-4' });
  feedback.report('GET /c', { kind: 'limited', tone: 'warning', code: 'S-3', message: 'Too many requests.', deadline: null });
  assert.deepEqual(incidents(feedback).map((item) => item.code), ['S-2', 'S-3']);
  assert.equal(feedback.get().supportCode, 'S-3');
  assert.equal(incidentTone(must(incidents(feedback)[1])), 'warning');
  assert.equal(incidentTone(down), 'error');
});

test('forgets an incident when its operation recovers, or every incident of a kind, or all of them', () => {
  const feedback = createFeedback();
  feedback.report('GET /a', down);
  feedback.report('GET /b', { ...down, code: 'S-2' });
  const before = feedback.get();
  feedback.recovered('GET /nothing');
  assert.equal(feedback.get(), before, 'nothing changes for a key that was not reported');
  feedback.recovered('GET /b');
  assert.deepEqual(incidents(feedback).map((item) => item.code), ['S-1']);
  feedback.dismiss(must(incidents(feedback)[0]));
  assert.deepEqual(incidents(feedback), []);
  feedback.report('GET /a', down);
  feedback.clearIncidents();
  const cleared = feedback.get();
  feedback.clearIncidents();
  assert.equal(feedback.get(), cleared);
  assert.deepEqual(incidents(feedback), []);
});

test('knows which failures were reported, and which a message has said', () => {
  const feedback = createFeedback();
  feedback.report('GET /a', down);
  assert.equal(feedback.reported('S-1'), true);
  assert.equal(feedback.reported('S-1', 'The service does not answer.'), true);
  assert.equal(feedback.reported('S-1', 'Another message.'), false);
  assert.equal(feedback.reported(null), false);
  assert.equal(feedback.announced('S-1'), false);
  assert.equal(feedback.announced(undefined), false);
  feedback.markAnnounced('S-1');
  const said = feedback.get();
  feedback.markAnnounced('S-1');
  assert.equal(feedback.get(), said);
  assert.equal(feedback.announced('S-1'), true);
});

test('answers the same from a snapshot of the state, for adapters that read it through their own reactivity', () => {
  const feedback = createFeedback();
  const before = feedback.get();
  feedback.report('GET /a', down);
  feedback.markAnnounced('S-1');
  const after = feedback.get();
  assert.deepEqual([isReported(before, 'S-1'), isAnnounced(before, 'S-1')], [false, false]);
  assert.deepEqual([isReported(after, 'S-1', down.message), isAnnounced(after, 'S-1')], [true, true]);
  assert.deepEqual([isReported(after, null), isAnnounced(after, null)], [false, false]);
});

test('clears outcomes and incidents, and leaves an open question', () => {
  const feedback = createFeedback();
  void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
  feedback.success('Saved.');
  feedback.report('GET /a', down);
  feedback.clear();
  assert.deepEqual([outcome(feedback), incidents(feedback)], [null, []]);
  assert.equal(currentQuestion(feedback.get())?.message, 'A new version is ready.');
});

test('asks one question at a time, in order; answers resolve the one who asked; postponing declines', async () => {
  const feedback = createFeedback();
  feedback.postpone();
  const first = feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
  const second = feedback.ask({ message: 'Keep the draft?', accept: 'Keep', decline: 'Discard' });
  const asked = must(currentQuestion(feedback.get()));
  assert.equal(asked.message, 'A new version is ready.');
  feedback.answer({ ...asked }, true);
  assert.equal(currentQuestion(feedback.get()), asked, 'a copy of the question answers nothing');
  feedback.answer(asked, true);
  assert.equal(await first, true);
  feedback.postpone();
  assert.equal(await second, false);
  assert.equal(currentQuestion(feedback.get()), null);
});

test('every change makes a new state and tells the listeners once', () => {
  const feedback = createFeedback();
  let told = 0;
  feedback.subscribe(() => told++);
  feedback.report('GET /a', down);
  feedback.success('Saved.');
  assert.equal(told, 2);
});
