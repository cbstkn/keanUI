import assert from 'node:assert/strict';
import { test } from 'node:test';

import { submitDecision } from '../src/decision.ts';
import type { ConfirmationRequest } from '../src/model.ts';

const request: ConfirmationRequest = {
  id: 'request-1', tool: 'cover.open_cover', effect: 'physical', level: 'step_up',
  summary: [], tainted: false, sources: [], argumentsHash: 'a'.repeat(64),
  policyVersion: '1', expiresAt: '2026-12-09T08:02:00Z',
};
const live = Date.parse(request.expiresAt) - 1;

test('approves only after step-up and sends only the server request id and decision', async () => {
  const calls: unknown[] = [];
  const result = await submitDecision(request, 'approve', {
    stepUp: async (value) => { calls.push(value); return true; },
    decide: async (...args) => { calls.push(args); return { status: 'approved' }; },
  }, () => live, () => true);
  assert.deepEqual(calls, [request, [request.id, 'approve']]);
  assert.deepEqual(result, { status: 'approved' });
});

test('never dispatches a stale approval after step-up', async () => {
  for (const [now, current, signedIn] of [[live + 1, true, true], [live, false, true], [live, true, false]] as const) {
    let time = live;
    const result = await submitDecision(request, 'approve', {
      stepUp: async () => { time = now; return signedIn; },
      decide: async () => assert.fail('a stale decision was sent'),
    }, () => time, () => current);
    assert.equal(result, null);
  }
});

test('Cancel never starts step-up and sends nothing for expired confirmations', async () => {
  const source = {
    stepUp: async () => assert.fail('Cancel started step-up'),
    decide: async (id: string, word: string) => {
      assert.equal(id, request.id);
      assert.equal(word, 'decline');
      return { status: 'declined' } as const;
    },
  };
  assert.equal((await submitDecision(request, 'decline', source, () => live, () => true))?.status, 'declined');
  assert.equal(await submitDecision(request, 'decline', source, () => live + 1, () => true), null);
});
