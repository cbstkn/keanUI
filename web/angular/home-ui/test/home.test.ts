import assert from 'node:assert/strict';
import { test } from 'node:test';

import { confirmationSeconds } from '../src/decision.ts';
import { MANIFEST } from '../src/manifest.ts';
import { blindAction, lightAction, riskLabel } from '../src/model.ts';

test('the manifest covers panel and confirmation states and marks the React twin missing', () => {
  assert.deepEqual(MANIFEST.map(({ name, states, status }) => [name, states, status.react]), [
    ['home-panel', ['loading', 'ready', 'empty', 'error', 'busy'], 'missing'],
    ['home-confirmation', ['absent', 'pending', 'step-up', 'tainted', 'expired', 'busy', 'error'], 'missing'],
  ]);
});

test('the countdown rounds up and expires at the deadline or on invalid input', () => {
  assert.equal(confirmationSeconds('2026-12-09T08:02:00Z', Date.parse('2026-12-09T08:01:59.500Z')), 1);
  assert.equal(confirmationSeconds('2026-12-09T08:02:00Z', Date.parse('2026-12-09T08:02:00Z')), 0);
  assert.equal(confirmationSeconds('invalid', 0), 0);
});

test('risk is read from the request summary and unknown values get a neutral fallback', () => {
  assert.equal(riskLabel([{ label: 'risk', value: 'high' }]), 'high');
  assert.equal(riskLabel([{ label: 'risk', value: '<b>high</b>' }]), 'unknown');
  assert.equal(riskLabel([]), 'unknown');
});

test('room controls build explicit area actions and reject invalid blind positions', () => {
  assert.deepEqual(lightAction('kitchen', { on: 1, total: 2 }), {
    domain: 'light', action: 'turn_on', target: { areaIds: ['kitchen'] },
  });
  assert.deepEqual(lightAction('kitchen', { on: 2, total: 2 }), {
    domain: 'light', action: 'turn_off', target: { areaIds: ['kitchen'] },
  });
  assert.equal(lightAction('kitchen', { on: 0, total: 0 }), null);
  assert.deepEqual(blindAction('cover.kitchen_blind', 42), {
    domain: 'cover', action: 'set_cover_position', target: { entityIds: ['cover.kitchen_blind'] }, data: { position: 42 },
  });
  assert.equal(blindAction('cover.invalid target', 42), null);
  assert.equal(blindAction('light.kitchen_ceiling', 42), null);
  for (const value of [-1, 101, 1.5, NaN]) assert.equal(blindAction('cover.kitchen_blind', value), null);
});
