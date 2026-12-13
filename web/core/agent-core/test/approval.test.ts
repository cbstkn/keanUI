import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { approvalAnswer, confirmationOf } from '../src/approval.ts';
import { AgentCoreError } from '../src/errors.ts';
import { foldRecording } from '../src/fold.ts';
import { emptyThread } from '../src/thread.ts';
import type { Interrupt } from '../src/wire.ts';

import { frames } from './corpus.ts';

const asked = (): Interrupt => {
  const interrupt = foldRecording(emptyThread('t1'), frames('approval-single').slice(0, 8)).run.interrupts[0];
  assert.ok(interrupt);
  return interrupt;
};

describe('confirmationOf', () => {
  test('is the confirmation request an interrupt carries', () => {
    assert.deepEqual(confirmationOf(asked())?.summary, [
      { label: 'To', value: 'ada@example.test' },
      { label: 'Subject', value: 'Summary' },
    ]);
  });

  test('is nothing when the interrupt carries none, or one without its id and hash', () => {
    for (const metadata of [undefined, {}, { keanu: 'x' }, { keanu: {} }, { keanu: { confirmation: 'x' } }, { keanu: { confirmation: { id: 'cf1' } } }, { keanu: { confirmation: { id: 'cf1', argumentsHash: 7 } } }]) {
      assert.equal(confirmationOf({ id: 'i', reason: 'tool_call', ...(metadata === undefined ? {} : { metadata }) } as Interrupt), undefined);
    }
  });
});

describe('approvalAnswer', () => {
  test('approves, refuses or proposes other arguments, always naming the confirmation that was shown', () => {
    const names = { confirmationId: 'cf1', argumentsHash: 'sha256:9f2c' };
    assert.deepEqual(approvalAnswer(asked(), true), { interruptId: 'int1', status: 'resolved', payload: { approved: true, ...names } });
    assert.deepEqual(approvalAnswer(asked(), false), { interruptId: 'int1', status: 'resolved', payload: { approved: false, ...names } });
    assert.deepEqual(approvalAnswer(asked(), { proposedArgs: { subject: 'Summary (final)' } }), {
      interruptId: 'int1',
      status: 'resolved',
      payload: { approved: false, ...names, proposedArgs: { subject: 'Summary (final)' } },
    });
  });

  test('an interrupt without a confirmation cannot be answered this way: cancel it instead', () => {
    assert.throws(
      () => approvalAnswer({ id: 'int1', reason: 'tool_call', toolCallId: 'tc1' }, true),
      (error: unknown) => error instanceof AgentCoreError && error.code === 'not_applicable',
    );
  });
});
