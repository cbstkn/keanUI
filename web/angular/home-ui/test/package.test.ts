import '@angular/compiler';

import assert from 'node:assert/strict';
import { test } from 'node:test';

test('the built package exports the two components and their manifest', async () => {
  const entry = new URL('../dist/index.js', import.meta.url);
  const library = await import(entry.href);
  assert.deepEqual(Object.keys(library).sort(), ['KeanuHomeConfirmation', 'KeanuHomePanel', 'MANIFEST']);
});

test('standalone step-up approval waits for reauthentication before emitting', async () => {
  const { KeanuHomeConfirmation } = await import('../dist/index.js');
  const request = { level: 'step_up', expiresAt: '2026-12-09T08:02:00Z' };
  const calls: unknown[] = [];
  let authenticate!: (value: boolean) => void;
  const confirmation = Object.assign(Object.create(KeanuHomeConfirmation.prototype), {
    request: () => request,
    open: () => true,
    busy: () => false,
    destroyRef: { destroyed: false },
    stepUp: () => stepUp,
    clock: () => () => Date.parse('2026-12-09T08:00:00Z'),
    authenticating: localSignal(false),
    authenticationFailed: localSignal(false),
    decision: { emit: (value: unknown) => calls.push(value) },
  });
  function stepUp(value: unknown) {
    calls.push(value);
    return new Promise<boolean>((resolve) => { authenticate = resolve; });
  }
  const deciding = confirmation.answer('approve');
  assert.deepEqual(calls, [request]);
  authenticate(true);
  await deciding;
  assert.deepEqual(calls, [request, { request, decision: 'approve' }]);
});

test('a lost decision response checks pending requests before another click can send', async () => {
  const { KeanuHomePanel } = await import('../dist/index.js');
  const request = { id: 'request-1', argumentsHash: 'a'.repeat(64), expiresAt: '2026-12-09T08:02:00Z' };
  for (const pending of ['consumed', 'unavailable', 'still-pending']) {
    const calls: unknown[] = [];
    let completeLookup!: () => void;
    const source = {
      decide: async (...args: unknown[]) => {
        calls.push(args);
        if (calls.length === 1) throw new Error('decision response lost');
        return { status: 'approved' };
      },
      pendingConfirmations: async () => {
        calls.push('pending');
        await new Promise<void>((resolve) => { completeLookup = resolve; });
        if (pending === 'unavailable') throw new Error('pending list unavailable');
        return pending === 'consumed' ? [] : [request];
      },
    };
    const panel = Object.assign(Object.create(KeanuHomePanel.prototype), {
      source: () => source,
      clock: () => () => Date.parse('2026-12-09T08:00:00Z'),
      generation: 0,
      confirmation: localSignal(request),
      loading: localSignal(false),
      busy: localSignal(false),
      failed: localSignal(false),
      result: localSignal(''),
      actor: localSignal(''),
      words: (key: string) => key,
      load: async () => undefined,
    });
    const event = { request, decision: 'approve' };
    const first = panel.decide(event);
    await Promise.resolve();
    assert.equal(panel.busy(), true);
    await panel.decide(event);
    assert.deepEqual(calls, [[request.id, 'approve'], 'pending']);
    completeLookup();
    await first;
    await panel.decide(event);
    if (pending === 'still-pending') {
      assert.deepEqual(calls, [[request.id, 'approve'], 'pending', [request.id, 'approve']]);
      assert.equal(panel.result(), 'approved');
    } else {
      assert.deepEqual(calls, [[request.id, 'approve'], 'pending']);
      assert.equal(panel.result(), 'decisionUnknown');
    }
    assert.equal(panel.confirmation(), null);
  }
});

test('the confirmation renders the group member label in Italian and English', async () => {
  const { KeanuHomeConfirmation, MANIFEST } = await import('../dist/index.js');
  const { homeLabels } = await import('../src/labels.ts');
  for (const [locale, expected] of [['it', 'Membro'], ['en', 'Member']] as const) {
    const dialog = Object.assign(Object.create(KeanuHomeConfirmation.prototype), { words: homeLabels(locale) });
    assert.equal(dialog.summaryLabel('member'), expected);
  }
  assert(MANIFEST[1].messages.some((message: string) => message === 'keanu.home.member'));
});

function localSignal<T>(initial: T) {
  let value = initial;
  return Object.assign(() => value, { set: (next: T) => { value = next; } });
}

test('the blind slider sends one action when the step is committed, never one per arrow key', async () => {
  const { KeanuHomePanel } = await import('../dist/index.js');
  const blind = { entityId: 'cover.kitchen_blind', position: 50 };
  const sent: unknown[] = [];
  const panel = Object.assign(Object.create(KeanuHomePanel.prototype), {
    act: async (action: unknown) => { sent.push(action); },
  });
  const range = { value: '50', get valueAsNumber() { return Number(this.value); } };
  const key = (name: string) => ({ key: name, target: range, preventDefault: () => undefined });
  const step = (value: number) => {
    panel.blindKey(blind, key('ArrowRight'));
    range.value = String(value);
    panel.blindChange(blind, { target: range });
  };

  step(51);
  step(52);
  assert.deepEqual(sent, [], 'arrow steps alone send nothing');
  panel.blindKey(blind, key('Enter'));
  assert.deepEqual(sent, [{ domain: 'cover', action: 'set_cover_position', target: { entityIds: [blind.entityId] }, data: { position: 52 } }]);
  assert.equal(range.value, '50', 'the slider shows the reported position until the house reports the new one');

  step(53);
  panel.blindBlur(blind, { target: range });
  assert.equal(sent.length, 1, 'leaving the slider without committing sends nothing');
  assert.equal(range.value, '50');

  panel.blindPointer();
  range.value = '70';
  panel.blindChange(blind, { target: range });
  assert.equal(sent.length, 2, 'a pointer release commits once');
  assert.deepEqual(sent[1], { domain: 'cover', action: 'set_cover_position', target: { entityIds: [blind.entityId] }, data: { position: 70 } });
});

test('the confirmation shows the risk once, as its badge, and not again among the summary rows', async () => {
  const { KeanuHomeConfirmation } = await import('../dist/index.js');
  const summary = [
    { label: 'action', value: 'cover.set_cover_position' },
    { label: 'risk', value: 'medium' },
    { label: 'target', value: '"Kitchen blind" (cover.kitchen_blind)' },
  ];
  const dialog = Object.create(KeanuHomeConfirmation.prototype);
  assert.deepEqual(dialog.rows(summary), [summary[0], summary[2]]);
});
