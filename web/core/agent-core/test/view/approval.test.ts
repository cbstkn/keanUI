// What an approval card shows and what it sends: the confirmation request of the guard, read field by field and
// dropped whole when any field is not what the contract says; the exact arguments of the call it names; when it
// expires; and the resume entry each decision becomes.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AgentCoreError, emptyThread, EXTENSION_NAMESPACE, foldRecording, type Interrupt, type Json, type Message, type Thread, type ToolPart } from '../../src/index.ts';

import { approvalView, decisionsComplete, readConfirmation, toResumeEntry, type ConfirmationRequest, type Decision } from '../../src/view/index.ts';
import { frames } from '../corpus.ts';

/** A value the test knows is there; a missing one fails the test where it is read. */
function defined<T>(value: T | undefined): T {
  assert.ok(value !== undefined);
  return value;
}

const CONFIRMATION: ConfirmationRequest = {
  id: 'cf1',
  tool: 'send_email',
  effect: 'external',
  level: 'confirm',
  summary: [{ label: 'To', value: 'ada@example.test' }],
  tainted: true,
  sources: [{ kind: 'web', ref: 'https://example.test/page' }],
  argumentsHash: 'sha256:9f2c',
  policyVersion: '2026-12',
  expiresAt: '2026-12-09T12:00:00Z',
};
const NOON = Date.parse('2026-12-09T12:00:00Z');

const withConfirmation = (confirmation: unknown, extra: Partial<Interrupt> = {}): Interrupt => ({
  id: 'int1',
  reason: 'tool_call',
  toolCallId: 'tc1',
  metadata: { [EXTENSION_NAMESPACE]: { confirmation: confirmation as Json } },
  ...extra,
});

/** The frames of the first run of a recording: the run that stops to ask. */
function firstRun(name: string) {
  const all = frames(name);
  const next = all.findIndex((frame, index) => index > 0 && (frame.event as { type?: string }).type === 'RUN_STARTED');
  return next === -1 ? all : all.slice(0, next);
}

const tool = (extra: Partial<ToolPart> = {}): ToolPart => ({ type: 'tool', id: 'tc1', name: 'send_email', argsText: '{"to":"ada@example.test"}', args: { to: 'ada@example.test' }, state: 'awaiting-approval', ...extra });
function threadWith(...parts: ToolPart[]): Thread {
  const message: Message = { id: 'turn:r1', role: 'assistant', parentId: null, parts };
  return { ...emptyThread('t1'), messages: { [message.id]: message }, head: message.id };
}

describe('readConfirmation', () => {
  test('reads a request that has every field of the contract, and copies it', () => {
    const read = readConfirmation(withConfirmation(CONFIRMATION));
    assert.deepEqual(read, CONFIRMATION);
    assert.notEqual(read, CONFIRMATION);
  });

  test('reads every effect and every level the contract names', () => {
    for (const effect of ['read', 'write', 'external']) assert.equal(readConfirmation(withConfirmation({ ...CONFIRMATION, effect }))?.effect, effect);
    for (const level of ['none', 'notify', 'confirm', 'step-up', 'dual']) assert.equal(readConfirmation(withConfirmation({ ...CONFIRMATION, level }))?.level, level);
  });

  test('an interrupt without metadata, without our key, or without a request has none', () => {
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call' }), undefined);
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call', metadata: { other: true } }), undefined);
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call', metadata: { [EXTENSION_NAMESPACE]: 'yes' } }), undefined);
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call', metadata: { [EXTENSION_NAMESPACE]: [] } }), undefined);
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call', metadata: { [EXTENSION_NAMESPACE]: {} } }), undefined);
    assert.equal(readConfirmation({ id: 'int1', reason: 'tool_call', metadata: { [EXTENSION_NAMESPACE]: null } }), undefined);
  });

  test('a request that is not an object is none', () => {
    for (const value of [null, 'cf1', 3, true, [CONFIRMATION]]) assert.equal(readConfirmation(withConfirmation(value)), undefined, JSON.stringify(value));
  });

  test('a request that lacks a field, or has one more, is none', () => {
    for (const key of Object.keys(CONFIRMATION)) {
      const without = Object.fromEntries(Object.entries(CONFIRMATION).filter(([name]) => name !== key));
      assert.equal(readConfirmation(withConfirmation(without)), undefined, key);
    }
    assert.equal(readConfirmation(withConfirmation({ ...CONFIRMATION, approved: true })), undefined);
  });

  test('a field of the wrong type or outside its values makes the whole request none', () => {
    const wrong: Record<string, unknown[]> = {
      id: [1, null, ''],
      tool: [1, null],
      effect: ['delete', 1],
      level: ['high', null],
      summary: ['To: Ada', {}, [{ label: 'To' }], [{ label: 1, value: 'x' }], [{ label: 'To', value: 2 }], [{ label: 'To', value: 'x', more: 1 }], ['row'], [null]],
      tainted: ['false', 0, null],
      sources: ['web', [{ kind: 'web' }], [{ kind: 1, ref: 'x' }], [{ kind: 'web', ref: 2 }], [{ kind: 'web', ref: 'x', more: 1 }], [7]],
      argumentsHash: [7, ''],
      policyVersion: [2026],
      expiresAt: [12, 'noon', ''],
    };
    for (const [key, values] of Object.entries(wrong)) {
      for (const value of values) assert.equal(readConfirmation(withConfirmation({ ...CONFIRMATION, [key]: value })), undefined, `${key}: ${JSON.stringify(value)}`);
    }
  });

  test('an inherited key is not a field', () => {
    const inherited = Object.create({ id: 'cf1' }) as Record<string, unknown>;
    Object.assign(inherited, { ...CONFIRMATION });
    delete inherited['id'];
    assert.equal(readConfirmation(withConfirmation(inherited)), undefined);
  });

  test('the recorded approvals carry a request it reads; those without one have none', () => {
    const waiting = (name: string) => foldRecording(emptyThread('t1'), firstRun(name)).run.interrupts;
    assert.equal(readConfirmation(defined(waiting('approval-single')[0]))?.id, 'cf1');
    assert.equal(readConfirmation(defined(waiting('approval-edited')[0]))?.argumentsHash, 'sha256:9f2c');
    // Since the contract names the confirmation an approval answers (893e945), every tool call of the recording carries one; the question none.
    assert.deepEqual(waiting('interrupts-three-one-cancelled').map((interrupt) => readConfirmation(interrupt)?.id), ['cf1', 'cf2', undefined]);
  });
});

describe('approvalView', () => {
  test('an approval shows the arguments of the tool part it names, not what the summary says', () => {
    const confirmation = { ...CONFIRMATION, summary: [{ label: 'To', value: 'someone-else@example.test' }] };
    const view = approvalView(threadWith(tool({ id: 'tc0', args: { to: 'decoy' }, argsText: '{"to":"decoy"}' }), tool()), withConfirmation(confirmation), NOON - 1000);
    assert.equal(view.kind, 'approval');
    assert.equal(view.tool?.id, 'tc1');
    assert.equal(view.argumentsText, '{\n  "to": "ada@example.test"\n}');
    assert.deepEqual(view.confirmation, confirmation);
    assert.equal(view.expired, false);
    assert.equal(view.canEdit, true);
    assert.equal(view.needsStepUp, false);
    assert.equal(view.needsSecondPerson, false);
  });

  test('arguments that do not read back to the same text are shown as they came', () => {
    const spaced = tool({ argsText: '{ "amount": 12345678901234567890 }', args: { amount: 12345678901234567000 } });
    assert.equal(approvalView(threadWith(spaced), withConfirmation(CONFIRMATION), 0).argumentsText, '{ "amount": 12345678901234567890 }');
    const { args: _, ...unfinished } = tool({ argsText: '{"to":' });
    void _;
    assert.equal(approvalView(threadWith(unfinished), withConfirmation(CONFIRMATION), 0).argumentsText, '{"to":');
  });

  test('the tool part is looked for on the visible path, the newest first', () => {
    const older: Message = { id: 'turn:r0', role: 'assistant', parentId: null, parts: [tool({ args: { to: 'old' }, argsText: '{"to":"old"}' })] };
    const newer: Message = { id: 'turn:r1', role: 'assistant', parentId: 'turn:r0', parts: [{ type: 'text', id: 'x', text: 'Hi', streaming: false, citations: [] }, tool()] };
    const offPath: Message = { id: 'turn:r9', role: 'assistant', parentId: null, parts: [tool({ args: { to: 'branch' }, argsText: '{"to":"branch"}' })] };
    const thread: Thread = { ...emptyThread('t1'), messages: { [older.id]: older, [newer.id]: newer, [offPath.id]: offPath }, head: newer.id };
    assert.equal(approvalView(thread, withConfirmation(CONFIRMATION), 0).argumentsText, '{\n  "to": "ada@example.test"\n}');
  });

  test('an approval whose call is not in the thread shows no arguments and cannot be edited', () => {
    const view = approvalView(threadWith(), withConfirmation(CONFIRMATION), 0);
    assert.equal(view.kind, 'approval');
    assert.equal(view.tool, undefined);
    assert.equal(view.argumentsText, '');
    assert.equal(view.canEdit, false);
  });

  test('a confirmation without a tool call is still an approval; an interrupt with neither is a question', () => {
    const { toolCallId: _, ...noCall } = withConfirmation(CONFIRMATION);
    void _;
    assert.equal(approvalView(threadWith(tool()), noCall, 0).kind, 'approval');
    const question: Interrupt = { id: 'int3', reason: 'input_required', message: 'Which folder?', responseSchema: { type: 'object' } };
    const view = approvalView(threadWith(tool()), question, 0);
    assert.equal(view.kind, 'question');
    assert.equal(view.confirmation, undefined);
    assert.equal(view.tool, undefined);
    assert.equal(view.canEdit, false);
    assert.equal(view.expiresAt, undefined);
    assert.equal(view.expired, false);
  });

  test('it expires at the earlier of the two times, at that very instant', () => {
    const later = withConfirmation(CONFIRMATION, { expiresAt: '2026-12-09T12:05:00Z' });
    assert.equal(approvalView(threadWith(tool()), later, 0).expiresAt, NOON);
    const earlier = withConfirmation(CONFIRMATION, { expiresAt: '2026-12-09T11:58:00Z' });
    assert.equal(approvalView(threadWith(tool()), earlier, 0).expiresAt, NOON - 120_000);
    assert.equal(approvalView(threadWith(tool()), later, NOON - 1).expired, false);
    const expired = approvalView(threadWith(tool()), later, NOON);
    assert.equal(expired.expired, true);
    assert.equal(expired.canEdit, false);
  });

  test('a time it cannot read is left out; with neither, it does not expire here', () => {
    assert.equal(approvalView(threadWith(tool()), withConfirmation(CONFIRMATION, { expiresAt: 'soon' }), 0).expiresAt, NOON);
    const only: Interrupt = { id: 'int1', reason: 'tool_call', toolCallId: 'tc1', expiresAt: '2026-01-01T00:00:00Z' };
    assert.equal(approvalView(threadWith(tool()), only, NOON).expired, true);
    const unreadable: Interrupt = { id: 'int1', reason: 'tool_call', toolCallId: 'tc1', expiresAt: 'never' };
    const view = approvalView(threadWith(tool()), unreadable, NOON);
    assert.equal(view.expiresAt, undefined);
    assert.equal(view.expired, false);
  });

  test('a stronger sign-in and a second person come from the level of the request', () => {
    assert.equal(approvalView(threadWith(tool()), withConfirmation({ ...CONFIRMATION, level: 'step-up' }), 0).needsStepUp, true);
    assert.equal(approvalView(threadWith(tool()), withConfirmation({ ...CONFIRMATION, level: 'dual' }), 0).needsSecondPerson, true);
    const none = approvalView(threadWith(tool()), { id: 'int1', reason: 'tool_call', toolCallId: 'tc1' }, 0);
    assert.equal(none.needsStepUp, false);
    assert.equal(none.needsSecondPerson, false);
  });
});

describe('toResumeEntry', () => {
  const view = (interrupt: Interrupt = withConfirmation(CONFIRMATION), now = 0) => approvalView(threadWith(tool()), interrupt, now);

  const named = { confirmationId: 'cf1', argumentsHash: 'sha256:9f2c' };

  test('approve answers the interrupt with an ApprovalPayload: approved true, and the confirmation it saw, by id and hash', () => {
    assert.deepEqual(toResumeEntry(view(), { kind: 'approve' }), { interruptId: 'int1', status: 'resolved', payload: { approved: true, ...named } });
  });

  test('changed arguments are a proposal, never an approval: approved false, the confirmation, and the arguments whole', () => {
    const proposal: Decision = { kind: 'propose', proposedArgs: { to: 'ada@example.test', subject: 'Summary (final)' } };
    assert.deepEqual(toResumeEntry(view(), proposal), {
      interruptId: 'int1',
      status: 'resolved',
      payload: { approved: false, ...named, proposedArgs: { to: 'ada@example.test', subject: 'Summary (final)' } },
    });
  });

  test('reject refuses the call and names the confirmation it refuses', () => {
    assert.deepEqual(toResumeEntry(view(), { kind: 'reject' }), { interruptId: 'int1', status: 'resolved', payload: { approved: false, ...named } });
  });

  test('without a confirmation a call can be neither approved nor changed: refusing it cancels it', () => {
    const bare = view({ id: 'int1', reason: 'tool_call', toolCallId: 'tc1' });
    assert.equal(bare.canApprove, false);
    assert.equal(bare.canEdit, false);
    for (const decision of [{ kind: 'approve' }, { kind: 'propose', proposedArgs: {} }] as Decision[]) {
      assert.throws(() => toResumeEntry(bare, decision), (error) => error instanceof AgentCoreError && error.code === 'not_applicable', decision.kind);
    }
    assert.deepEqual(toResumeEntry(bare, { kind: 'reject' }), { interruptId: 'int1', status: 'cancelled' });
  });

  test('changed arguments for a call the card cannot show are refused, and so are arguments that are not an object', () => {
    const blind = approvalView(threadWith(), withConfirmation(CONFIRMATION), 0);
    assert.throws(() => toResumeEntry(blind, { kind: 'propose', proposedArgs: {} }), (error) => error instanceof AgentCoreError && error.code === 'not_applicable');
    assert.equal(toResumeEntry(blind, { kind: 'approve' }).status, 'resolved');
    for (const proposedArgs of [[], 'x', null, 1]) {
      assert.throws(() => toResumeEntry(view(), { kind: 'propose', proposedArgs } as unknown as Decision), (error) => error instanceof AgentCoreError && error.code === 'not_applicable');
    }
  });

  test('answer and abandon', () => {
    assert.deepEqual(toResumeEntry(view(), { kind: 'answer', payload: { folder: 'Archive' } }), { interruptId: 'int1', status: 'resolved', payload: { folder: 'Archive' } });
    assert.deepEqual(toResumeEntry(view(), { kind: 'abandon' }), { interruptId: 'int1', status: 'cancelled' });
  });

  test('an expired request can be left, or rejected, but neither approved, changed nor answered', () => {
    const expired = view(withConfirmation(CONFIRMATION), NOON);
    assert.equal(expired.canApprove, false);
    for (const decision of [{ kind: 'approve' }, { kind: 'propose', proposedArgs: {} }, { kind: 'answer', payload: 'x' }] as Decision[]) {
      assert.throws(() => toResumeEntry(expired, decision), (error) => error instanceof AgentCoreError && error.code === 'interrupt_expired', decision.kind);
    }
    assert.deepEqual(toResumeEntry(expired, { kind: 'abandon' }), { interruptId: 'int1', status: 'cancelled' });
    assert.equal(toResumeEntry(expired, { kind: 'reject' }).status, 'resolved');
  });

  test('a proposal is the answer the recording sends, and the approval of the new request too', () => {
    const runs = frames('approval-edited');
    const starts = runs.flatMap((frame, index) => ((frame.event as { type?: string }).type === 'RUN_STARTED' ? [index] : []));
    const echoed = (runId: string): unknown => (defined(runs.find((frame) => (frame.event as { runId?: string }).runId === runId)).event as { input: { resume: unknown } }).input.resume;
    const first = foldRecording(emptyThread('t1'), runs.slice(0, starts[1]));
    const proposal = toResumeEntry(approvalView(first, defined(first.run.interrupts[0]), 0), { kind: 'propose', proposedArgs: { to: 'ada@example.test', subject: 'Summary (final)' } });
    assert.deepEqual([proposal], echoed('r2'));
    const second = foldRecording(emptyThread('t1'), runs.slice(0, starts[2]));
    assert.deepEqual([toResumeEntry(approvalView(second, defined(second.run.interrupts[0]), 0), { kind: 'approve' })], echoed('r3'));
  });

  test('the recorded answers are what the decisions become', () => {
    const three = foldRecording(emptyThread('t1'), firstRun('interrupts-three-one-cancelled'));
    const [first, second, third] = three.run.interrupts;
    const entries = [
      toResumeEntry(approvalView(three, defined(first), 0), { kind: 'approve' }),
      toResumeEntry(approvalView(three, defined(second), 0), { kind: 'abandon' }),
      toResumeEntry(approvalView(three, defined(third), 0), { kind: 'answer', payload: { folder: 'Archive' } }),
    ];
    const echoed = (defined(frames('interrupts-three-one-cancelled').find((frame) => (frame.event as { runId?: string }).runId === 'r2')).event as { input: { resume: unknown } }).input.resume;
    assert.deepEqual(entries, echoed);
  });
});

describe('decisionsComplete', () => {
  const interrupts: Interrupt[] = [
    { id: 'a', reason: 'tool_call' },
    { id: 'b', reason: 'input_required' },
  ];
  test('every open interrupt needs a decision; with none open there is nothing to send', () => {
    assert.equal(decisionsComplete(interrupts, new Map()), false);
    assert.equal(decisionsComplete(interrupts, new Map([['a', { kind: 'reject' }]])), false);
    assert.equal(decisionsComplete(interrupts, new Map<string, Decision>([['a', { kind: 'reject' }], ['b', { kind: 'abandon' }]])), true);
    assert.equal(decisionsComplete(interrupts, new Map<string, Decision>([['a', { kind: 'reject' }], ['c', { kind: 'abandon' }]])), false);
    assert.equal(decisionsComplete([], new Map()), false);
  });
});
