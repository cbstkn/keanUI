import { computed } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KEANU_SUPPORT_CODE_PREFIX, KeanuFeedback, newSupportCode, type FeedbackIncident } from './feedback';

const down: FeedbackIncident = { kind: 'unavailable', code: 'S-1', message: 'The service does not answer.', deadline: null };

describe('newSupportCode', () => {
  it('is 16 random hexadecimal digits in capitals, after the prefix it is given', () => {
    expect(newSupportCode()).toMatch(/^[0-9A-F]{16}$/);
    expect(newSupportCode('AB-')).toMatch(/^AB-[0-9A-F]{16}$/);
    expect(newSupportCode()).not.toBe(newSupportCode());
  });
});

describe('KeanuFeedback', () => {
  it('starts with a support code that carries the prefix the application provides', () => {
    TestBed.configureTestingModule({ providers: [{ provide: KEANU_SUPPORT_CODE_PREFIX, useValue: 'XY-' }] });
    expect(TestBed.inject(KeanuFeedback).supportCode()).toMatch(/^XY-[0-9A-F]{16}$/);
  });

  it('queues outcomes, one at a time, and never twice while one waits its turn', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    feedback.success('Saved.');
    feedback.success('Sent.');
    feedback.success('Sent.');
    expect(feedback.outcome()?.message).toBe('Saved.');
    feedback.dismissOutcome(feedback.outcome()!);
    expect(feedback.outcome()?.message).toBe('Sent.');
    feedback.dismissOutcome(feedback.outcome()!);
    expect(feedback.outcome()).toBeNull();
  });

  it('replaces an outcome on screen that happens again, so it is said again', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    feedback.success('Saved.');
    const first = feedback.outcome();
    feedback.success('Saved.');
    expect(feedback.outcome()).not.toBe(first);
    expect(feedback.outcome()?.message).toBe('Saved.');
  });

  it('withdraws an outcome through the function success() returns', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    const withdraw = feedback.success('Saved.');
    withdraw();
    expect(feedback.outcome()).toBeNull();
  });

  it('undoes the outcome on screen and lets it go', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    const undo = vi.fn();
    feedback.success('Removed.', undo);
    feedback.undo(feedback.outcome()!);
    expect(undo).toHaveBeenCalledOnce();
    expect(feedback.outcome()).toBeNull();
  });

  it('keeps one incident per kind, the one that lasts longest', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    feedback.report('GET /a', down);
    feedback.report('GET /b', { ...down, code: 'S-2', deadline: Date.now() + 1000 });
    feedback.report('GET /c', { kind: 'limited', tone: 'warning', code: 'S-3', message: 'Too many requests.', deadline: null });
    expect(feedback.incidents().map((item) => item.code)).toEqual(['S-2', 'S-3']);
    expect(feedback.supportCode()).toBe('S-3');
  });

  it('forgets an incident when its operation recovers, or every incident of a kind', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    feedback.report('GET /a', down);
    feedback.report('GET /b', { ...down, code: 'S-2' });
    feedback.recovered('GET /b');
    expect(feedback.incidents().map((item) => item.code)).toEqual(['S-1']);
    feedback.dismiss(feedback.incidents()[0]!);
    expect(feedback.incidents()).toEqual([]);
  });

  it('knows which failures were reported, and which a message has said', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    feedback.report('GET /a', down);
    expect(feedback.reported('S-1')).toBe(true);
    expect(feedback.reported('S-1', 'Another message.')).toBe(false);
    expect(feedback.reported(null)).toBe(false);
    expect(feedback.announced('S-1')).toBe(false);
    feedback.markAnnounced('S-1');
    expect(feedback.announced('S-1')).toBe(true);
  });

  it('clears outcomes and incidents, and leaves an open question', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
    feedback.success('Saved.');
    feedback.report('GET /a', down);
    feedback.clear();
    expect([feedback.outcome(), feedback.incidents()]).toEqual([null, []]);
    expect(feedback.question()?.message).toBe('A new version is ready.');
  });

  it('answers the open question with its second answer when it is postponed', async () => {
    const feedback = TestBed.inject(KeanuFeedback);
    const answer = feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
    feedback.postpone();
    await expect(answer).resolves.toBe(false);
    expect(feedback.question()).toBeNull();
  });

  it('is read by computed signals: reported() and announced() follow the store', () => {
    const feedback = TestBed.inject(KeanuFeedback);
    const reported = computed(() => feedback.reported(down.code, down.message));
    const announced = computed(() => feedback.announced(down.code));
    expect([reported(), announced()]).toEqual([false, false]);
    feedback.report('GET /a', down);
    feedback.markAnnounced(down.code);
    expect([reported(), announced()]).toEqual([true, true]);
    feedback.recovered('GET /a');
    expect([reported(), announced()]).toEqual([false, true]);
  });
});
