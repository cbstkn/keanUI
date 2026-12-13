import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createConsent, type ConsentDecision } from '../src/consent.ts';

const both = { version: '2026-01', purposes: ['analytics', 'media'] } as const;

test('a necessary-only site has nothing to request, store or activate', () => {
  let touched = false;
  const controller = createConsent({ version: both.version, storage: {
    read: () => { touched = true; },
    write: () => { touched = true; },
  } });
  controller.gate('media', () => { touched = true; return () => undefined; });
  controller.acceptAll();
  controller.save(['analytics']);
  assert.deepEqual(controller.purposes, []);
  assert.equal(controller.get(), null);
  assert.equal(controller.allows('analytics'), false);
  assert.equal(touched, false);
});

test('each gate runs only for its own grant and releases once per revocation or disposal', () => {
  const consent = createConsent(both);
  const events: string[] = [];
  const stop = consent.gate('analytics', () => {
    events.push('start');
    return () => { events.push('stop'); };
  });
  assert.equal(consent.get(), null);
  consent.save(['media']);
  assert.equal(consent.allows('media'), true);
  assert.deepEqual(events, []);
  consent.save(['analytics']);
  consent.acceptAll();
  assert.deepEqual(events, ['start']);
  consent.rejectAll();
  consent.rejectAll();
  assert.deepEqual(consent.get(), { version: both.version, granted: [] });
  consent.acceptAll();
  stop();
  stop();
  consent.rejectAll();
  consent.acceptAll();
  assert.deepEqual(events, ['start', 'stop', 'start', 'stop']);
  assert.equal(createConsent(both).get(), null);
});

test('persists a detached, versioned choice and restores only a valid grant', () => {
  let current: ConsentDecision | undefined;
  const storage = { read: () => current, write: (value: ConsentDecision) => { current = value; } };
  const controller = createConsent({ ...both, storage });
  const granted: 'analytics'[] = ['analytics', 'analytics'];
  controller.save(granted);
  granted.length = 0;
  assert.deepEqual(current, { version: both.version, granted: ['analytics'] });
  const restored = createConsent({ ...both, storage });
  assert.ok(Object.isFrozen(restored.get()?.granted));
  let active = false;
  const stop = restored.gate('analytics', () => {
    active = true;
    return () => { active = false; };
  });
  assert.equal(active, true);
  stop();
  assert.equal(active, false);
  assert.equal(createConsent({ ...both, storage, version: '2026-02' }).get(), null);
  restored.rejectAll();
  assert.deepEqual(createConsent({ ...both, storage }).get()?.granted, []);
});

test('invalid input, undeclared purposes and malformed records never grant permission', () => {
  assert.throws(() => createConsent({ version: ' ' }));
  for (const record of [null, 1, {}, ...['analytics', ['analytics', 'other'], ['analytics', false], ['analytics', 'media']].map(granted => ({ version: both.version, granted }))]) {
    const consent = createConsent({ ...both, purposes: ['analytics'], storage: { read: () => record, write: () => undefined } });
    assert.equal(consent.get(), null);
    consent.save(['media']);
    assert.equal(consent.allows('media'), false);
  }
});

test('a broken storage adapter or cleanup cannot prevent another service from stopping', () => {
  const errors: unknown[] = [];
  const fail = () => { throw new Error('unavailable'); };
  const consent = createConsent({ ...both, storage: { read: fail, write: fail }, onError: error => errors.push(error) });
  assert.equal(consent.get(), null);
  consent.gate('analytics', () => fail);
  const events: string[] = [];
  consent.gate('media', () => () => { events.push('stop'); });
  consent.acceptAll();
  consent.rejectAll();
  assert.deepEqual(events, ['stop']);
  assert.equal(consent.allows('media'), false);
  assert.equal(errors.length, 4);
});

test('revocation from inside a starting service still releases it', () => {
  const consent = createConsent(both);
  let stopped = false;
  consent.gate('media', () => {
    consent.rejectAll();
    return () => { stopped = true; };
  });
  consent.acceptAll();
  assert.equal(stopped, true);
  assert.equal(consent.allows('media'), false);
});

test('only explicit, own choices from storage establish permission', () => {
  const inherited: unknown = Object.create({ version: both.version, granted: ['analytics'] });
  const consent = createConsent({ ...both, storage: { read: () => inherited, write: () => undefined } });
  assert.equal(consent.get(), null);
  // A JavaScript caller passing text must never grant access via a substring match.
  consent.save('disable analytics' as unknown as ['analytics']);
  assert.equal(consent.allows('analytics'), false);
});

test('one broken subscriber cannot block a different gate from revoking', () => {
  const fail = () => { throw new Error('unavailable'); };
  const consent = createConsent({ ...both, onError: fail });
  const unsubscribe = consent.subscribe(fail);
  consent.acceptAll();
  let active = true;
  consent.gate('media', () => () => { active = false; });
  consent.rejectAll();
  assert.equal(active, false);
  unsubscribe();
});
