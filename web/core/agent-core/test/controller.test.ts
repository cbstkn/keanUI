import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { approvalAnswer } from '../src/approval.ts';
import { createThread, type ThreadController } from '../src/controller.ts';
import { AgentCoreError } from '../src/errors.ts';
import type { Thread, ToolPart } from '../src/thread.ts';
import { agUiHttpTransport, fakeTransport, manualClock, type Clock, type FakeTransport, type Timing, type Transport } from '../src/transport.ts';
import type { Interrupt, RunInput, SequencedEvent } from '../src/wire.ts';

import { frames, golden, sse } from './corpus.ts';

/** Ids in the order the recordings use them: a run, then the user message of that run. */
function ids(...list: string[]) {
  return () => list.shift() ?? assert.fail('no id left');
}
const plain = (thread: Thread) => JSON.parse(JSON.stringify(thread)) as Thread;
/** The golden files were folded from the stream alone: they have no time of sending. */
function withoutTimes(thread: Thread): Thread {
  const copy = plain(thread) as { messages: Record<string, { createdAt?: number }> } & Thread;
  for (const message of Object.values(copy.messages)) if (message.createdAt === 0) delete message.createdAt;
  return copy;
}
const quick = { attempts: 2, delayMs: 0 };
/** A clock on which no wait takes any time: the attempts follow each other at once. */
const instant = (): Clock => ({ now: () => 0, sleep: () => Promise.resolve() });

function start(recording: readonly SequencedEvent[], idList: string[], timing: Timing = {}, wrap: (transport: FakeTransport) => Transport = (transport) => transport) {
  const transport = fakeTransport(recording, timing);
  const controller = createThread({ threadId: 't1', transport: wrap(transport), idGenerator: ids(...idList), clock: timing.clock ?? instant(), retry: quick });
  const statuses: string[] = [];
  controller.subscribe(() => {
    const status = controller.getSnapshot().run.status;
    if (statuses.at(-1) !== status) statuses.push(status);
  });
  return { transport, controller, statuses };
}
const tool = (controller: ThreadController, id: string) =>
  Object.values(controller.getSnapshot().messages)
    .flatMap((message) => message.parts)
    .find((part): part is ToolPart => part.type === 'tool' && part.id === id);

async function throws(work: () => Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(work, (error: unknown) => error instanceof AgentCoreError && error.code === code);
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
async function* each<T>(items: readonly T[]): AsyncGenerator<T> {
  for (const item of items) yield item;
}

describe('createThread: sending', () => {
  test('the question is shown at once, then the stream folds to the golden thread', async () => {
    const { controller, transport, statuses } = start(frames('plain-text'), ['r1', 'u1']);
    const done = controller.send({ text: 'What is the notice period?' });
    const shown = controller.getSnapshot();
    assert.equal(shown.run.status, 'submitted');
    assert.deepEqual(shown.messages['u1'], { id: 'u1', role: 'user', parentId: null, parts: [{ type: 'text', id: 'u1', text: 'What is the notice period?', streaming: false, citations: [] }], createdAt: 0, pending: true });
    await done;
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
    assert.deepEqual(statuses, ['submitted', 'streaming', 'idle']);
    assert.deepEqual(transport.calls, [
      { method: 'run', input: { threadId: 't1', runId: 'r1', protocolVersion: '1.0', state: {}, messages: [{ id: 'u1', role: 'user', content: 'What is the notice period?' }], tools: [], context: [] } },
    ]);
  });

  test('the snapshot is the same object until something changes, and a listener can leave', async () => {
    const { controller } = start(frames('plain-text'), ['r1', 'u1']);
    assert.equal(controller.getSnapshot(), controller.getSnapshot());
    let calls = 0;
    const leave = controller.subscribe(() => calls++);
    leave();
    await controller.send({ text: 'Hello' });
    assert.equal(calls, 0);
  });

  test('context and forwarded properties travel with the run; attachments become parts of the message', async () => {
    const { controller, transport } = start(frames('plain-text'), ['r1', 'u1']);
    const file = { type: 'file', id: 'f1', kind: 'image', source: { type: 'url', value: 'https://example.test/a.png' }, name: 'a.png' } as const;
    await controller.send({ text: '', attachments: [file], context: [{ description: 'scope', value: 'work' }], forwardedProps: { scope: 'work' } });
    const call = transport.calls[0];
    assert.ok(call?.method === 'run');
    assert.deepEqual(call.input.context, [{ description: 'scope', value: 'work' }]);
    assert.deepEqual(call.input.forwardedProps, { scope: 'work' });
    assert.deepEqual(call.input.messages, [{ id: 'u1', role: 'user', content: [{ type: 'text', text: '' }, { type: 'image', source: file.source }] }]);
  });

  test('nothing to send, or a run already going, is refused', async () => {
    const clock = manualClock();
    const { controller } = start(frames('plain-text'), ['r1', 'u1'], { clock, delayMs: 10 });
    await throws(() => controller.send({ text: '   ' }), 'not_applicable');
    const done = controller.send({ text: 'Hello' });
    await throws(() => controller.send({ text: 'Again' }), 'busy');
    await throws(() => controller.retry(), 'not_applicable');
    await throws(() => controller.respond([]), 'not_applicable');
    await clock.advance(1000);
    await done;
  });

  test('without an id generator, ids come from the platform', async () => {
    const controller = createThread({ threadId: 't1', transport: fakeTransport(frames('markdown-split')) });
    await controller.send({ text: 'Hello' });
    assert.equal(controller.getSnapshot().run.end, 'complete');
    assert.match(Object.keys(controller.getSnapshot().messages)[0] ?? '', /^[0-9a-f-]{36}$/);
  });
});

describe('createThread: a lost connection', () => {
  test('is resumed from the last sequence number, and the run is never started twice', async () => {
    const { controller, transport, statuses } = start(frames('tool-call'), ['r1', 'u1'], { dropAfter: 7 });
    await controller.send({ text: 'Check the archive.' });
    assert.deepEqual(statuses, ['submitted', 'streaming', 'reconnecting', 'streaming', 'idle']);
    assert.deepEqual(
      transport.calls.map((call) => (call.method === 'resume' ? `resume after ${call.afterSeq}` : call.method)),
      ['run', 'resume after 7'],
    );
    const { messages, ...rest } = withoutTimes(controller.getSnapshot());
    const expected = golden('tool-call');
    assert.deepEqual(messages['turn:r1']?.parts, expected.messages['turn:r1']?.parts);
    assert.deepEqual(rest.run, expected.run);
    assert.equal(rest.lastSeq, expected.lastSeq);
  });

  test('that cannot be resumed leaves the run truncated, open on the wire, and never reported as finished', async () => {
    const { controller, transport } = start(frames('truncated'), ['r1', 'u1']);
    await controller.send({ text: 'Hello' });
    const { run } = controller.getSnapshot();
    assert.deepEqual(run, golden('truncated').run);
    assert.deepEqual(transport.calls.map((call) => call.method), ['run', 'resume', 'resume']);
  });

  test('retry after a truncation reads the log again and asks the model nothing', async () => {
    const recording = frames('plain-text');
    // First the connection is lost after three frames and the log cannot be reached at all.
    const cut = fakeTransport(recording, { dropAfter: 3 });
    const unreachable: Transport = { ...cut, resume: (threadId, runId, afterSeq, signal) => fakeTransport([]).resume(threadId, runId, afterSeq, signal) };
    const first = createThread({ threadId: 't1', transport: unreachable, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await first.send({ text: 'What is the notice period?' });
    assert.equal(first.getSnapshot().run.end, 'truncated');

    // Later the log answers: the thread is completed from frame 4, with no second run.
    const transport = fakeTransport(recording);
    const second = createThread({ threadId: 't1', transport, initial: first.getSnapshot(), idGenerator: ids(), clock: instant(), retry: quick });
    await second.retry();
    assert.deepEqual(withoutTimes(second.getSnapshot()), golden('plain-text'));
    assert.deepEqual(transport.calls, [{ method: 'resume', threadId: 't1', runId: 'r1', afterSeq: 3 }]);
  });

  test('a resume that brings frames starts the count of attempts again', async () => {
    const recording = frames('tool-call');
    const fake = fakeTransport(recording);
    let served = 0;
    // Every connection delivers two frames and is lost: seven losses, with two attempts allowed.
    const lossy: Transport = {
      ...fake,
      run: (input, signal) => fakeTransport(recording, { dropAfter: 2 }).run(input, signal),
      async *resume(threadId, runId, afterSeq, signal) {
        let count = 0;
        for await (const frame of fake.resume(threadId, runId, afterSeq, signal)) {
          if (count++ === 2) return;
          served++;
          yield frame;
        }
      },
    };
    const controller = createThread({ threadId: 't1', transport: lossy, idGenerator: ids('r1', 'u1'), clock: instant(), retry: { attempts: 1, delayMs: 0 } });
    await controller.send({ text: 'Check the archive.' });
    assert.equal(controller.getSnapshot().run.end, 'complete');
    assert.equal(served, 12);
  });

  test('a network error while reading is a lost connection, not a failed run', async () => {
    const recording = frames('plain-text');
    const fake = fakeTransport(recording);
    const flaky: Transport = {
      ...fake,
      async *run(input, signal) {
        for await (const frame of fake.run(input, signal)) {
          if (frame.seq === 4) throw new TypeError('network');
          yield frame;
        }
      },
    };
    const controller = createThread({ threadId: 't1', transport: flaky, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'What is the notice period?' });
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
  });

  test('a frame missing from the stream is a lost connection: the rest is read from the log after the last frame applied', async () => {
    const recording = frames('tool-call');
    const fake = fakeTransport(recording);
    // The connection skips frame 5 and serves frames out of order after it.
    const skipping: Transport = { ...fake, run: () => each([...recording.slice(0, 4), ...recording.slice(5, 7), recording[4] as SequencedEvent, ...recording.slice(7)]) };
    const controller = createThread({ threadId: 't1', transport: skipping, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'Check the archive.' });
    assert.deepEqual(fake.calls, [{ method: 'resume', threadId: 't1', runId: 'r1', afterSeq: 4 }]);
    assert.deepEqual(plain(controller.getSnapshot()).messages['turn:r1']?.parts, golden('tool-call').messages['turn:r1']?.parts);
    assert.deepEqual(plain(controller.getSnapshot()).run, golden('tool-call').run);
  });

  test('over HTTP, an id that is no sequence number fails the run, and a jump in the ids is read again from the log', async () => {
    const recording = frames('plain-text');
    const body = (ids: readonly string[]) => recording.map((frame, index) => `id: ${ids[index] ?? frame.seq}\ndata: ${JSON.stringify(frame.event)}\n\n`).join('');
    const answer = (text: string) => new Response(text, { headers: { 'Content-Type': 'text/event-stream' } });
    const absurd = (async () => answer(body(['1', '2', '30000000000000000000']))) as typeof globalThis.fetch;
    const failed = createThread({ threadId: 't1', transport: agUiHttpTransport({ baseUrl: '', fetch: absurd }), idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await failed.send({ text: 'What is the notice period?' });
    assert.deepEqual([failed.getSnapshot().run.status, failed.getSnapshot().run.error?.code, failed.getSnapshot().lastSeq], ['error', 'malformed_frame', 2]);

    const urls: string[] = [];
    const jumping = (async (url: string | URL | Request) => {
      urls.push(String(url));
      return urls.length === 1 ? answer(body(['1', '2', '9007199254740991'])) : answer(sse(recording.slice(2)));
    }) as typeof globalThis.fetch;
    const resumed = createThread({ threadId: 't1', transport: agUiHttpTransport({ baseUrl: '', fetch: jumping }), idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await resumed.send({ text: 'What is the notice period?' });
    assert.equal(urls[1], '/agent/threads/t1/runs/r1/events?after=2');
    assert.deepEqual(withoutTimes(resumed.getSnapshot()), golden('plain-text'));
  });

  test('the wait between attempts doubles, on the clock it was given', async () => {
    const clock = manualClock();
    const transport = fakeTransport(frames('truncated'));
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1'), clock, retry: { attempts: 2, delayMs: 100 } });
    const done = controller.send({ text: 'Hello' });
    await clock.advance(99);
    assert.equal(transport.calls.length, 1);
    assert.equal(controller.getSnapshot().run.status, 'reconnecting');
    await clock.advance(1);
    assert.equal(transport.calls.length, 2);
    await clock.advance(199);
    assert.equal(transport.calls.length, 2);
    await clock.advance(1);
    await done;
    assert.equal(transport.calls.length, 3);
    assert.equal(controller.getSnapshot().run.end, 'truncated');
  });
});

describe('createThread: a request that never got through', () => {
  /** The recording's transport, but the first `lost` runs fail before any frame, as a request that never reached the server. */
  function unreachable(recording: readonly SequencedEvent[], lost: number) {
    const fake = fakeTransport(recording);
    const posted: RunInput[] = [];
    let failures = 0;
    const transport: Transport = {
      ...fake,
      async *run(input, signal) {
        posted.push(input);
        if (failures < lost) {
          failures++;
          throw new TypeError('Failed to fetch');
        }
        yield* fake.run(input, signal);
      },
    };
    return { transport, posted, fake };
  }

  test('is sent again with the same run id, which makes it the same run, and never read from a log it is not in', async () => {
    const { transport, posted, fake } = unreachable(frames('plain-text'), 1);
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'What is the notice period?' });
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
    assert.equal(posted.length, 2);
    assert.deepEqual(posted[1], posted[0]);
    assert.deepEqual(fake.calls.filter((call) => call.method === 'resume'), []);
  });

  test('a stream that ends before its first frame is sent again too', async () => {
    const recording = frames('plain-text');
    const fake = fakeTransport(recording);
    let calls = 0;
    const empty: Transport = { ...fake, run: (input, signal) => (calls++ === 0 ? each([]) : fake.run(input, signal)) };
    const controller = createThread({ threadId: 't1', transport: empty, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'What is the notice period?' });
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
    assert.equal(calls, 2);
  });

  test('when every attempt is lost the question stays, and retry sends the same run again', async () => {
    const { transport, posted } = unreachable(frames('plain-text'), 3);
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'What is the notice period?' });
    const lost = controller.getSnapshot();
    assert.deepEqual([lost.run.status, lost.run.end, lost.run.runId, lost.lastSeq, lost.messages['u1']?.pending], ['error', 'truncated', 'r1', 0, true]);
    assert.equal(posted.length, 3);
    await controller.retry();
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
    assert.deepEqual(posted.map((input) => input.runId), ['r1', 'r1', 'r1', 'r1']);
    assert.deepEqual(posted[3], posted[0]);
  });

  test('a page restored after such a loss sends the same run again, built from the thread', async () => {
    const lostOnce = unreachable(frames('plain-text'), 3);
    const first = createThread({ threadId: 't1', transport: lostOnce.transport, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await first.send({ text: 'What is the notice period?' });
    const { transport, posted } = unreachable(frames('plain-text'), 0);
    const restored = createThread({ threadId: 't1', transport, initial: first.getSnapshot(), idGenerator: ids(), clock: instant(), retry: quick });
    await restored.retry();
    assert.deepEqual(withoutTimes(restored.getSnapshot()), golden('plain-text'));
    assert.deepEqual(posted, [lostOnce.posted[0]]);
  });

  test('an answer to an approval that was lost on the way is sent again as the same run', async () => {
    const recording = frames('approval-single');
    const fake = fakeTransport(recording);
    const posted: RunInput[] = [];
    const transport: Transport = {
      ...fake,
      async *run(input, signal) {
        posted.push(input);
        if (posted.length === 2) throw new TypeError('Failed to fetch');
        yield* fake.run(input, signal);
      },
    };
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1', 'r2'), clock: instant(), retry: quick });
    await controller.send({ text: 'Send the summary to Ada.' });
    await controller.respond([{ interruptId: 'int1', status: 'resolved', payload: { approved: true } }]);
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('approval-single'));
    assert.deepEqual(posted.map((input) => [input.runId, input.resume?.length]), [['r1', undefined], ['r2', 1], ['r2', 1]]);
  });
});

describe('createThread: stopping', () => {
  test('stop tells the server, and the stream ends with the cancelled outcome', async () => {
    const { controller, transport } = start(frames('cancelled'), ['r1', 'u1'], { holdAt: 7 });
    const done = controller.send({ text: 'Count slowly.' });
    await tick();
    assert.equal(tool(controller, 'tc1')?.state, 'running');
    await controller.stop();
    await done;
    assert.deepEqual(transport.calls.at(-1), { method: 'cancel', threadId: 't1', runId: 'r1' });
    const { run } = controller.getSnapshot();
    assert.deepEqual([run.status, run.end], ['idle', 'stopped']);
    assert.equal(tool(controller, 'tc1')?.state, 'cancelled');
  });

  test('when the server cannot be told after the attempts, stop rejects and the run goes on, never shown as stopped', { timeout: 5000 }, async () => {
    const clock = manualClock();
    let cancels = 0;
    const { controller } = start(frames('tool-call'), ['r1', 'u1'], { clock, delayMs: 10 }, (fake) => ({ ...fake, cancel: () => (cancels++, Promise.reject(new TypeError('offline'))) }));
    const done = controller.send({ text: 'Check the archive.' });
    await clock.advance(65);
    assert.equal(tool(controller, 'tc1')?.state, 'preparing');
    const stopping = assert.rejects(controller.stop(), TypeError);
    await clock.advance(1000);
    await stopping;
    assert.equal(cancels, quick.attempts + 1);
    await clock.advance(1000);
    await done;
    const { run } = controller.getSnapshot();
    assert.deepEqual([run.status, run.end], ['idle', 'complete']);
    assert.equal(tool(controller, 'tc1')?.state, 'done');
  });

  test('a cancel that fails at first, as one that overtook its run, is tried again', { timeout: 5000 }, async () => {
    const clock = manualClock();
    let cancels = 0;
    const { controller } = start(frames('cancelled'), ['r1', 'u1'], { holdAt: 7, clock }, (fake) => ({
      ...fake,
      cancel: (threadId, runId) => (++cancels === 1 ? Promise.reject(new AgentCoreError('rejected', 'HTTP 404', { status: 404 })) : fake.cancel(threadId, runId)),
    }));
    const done = controller.send({ text: 'Count slowly.' });
    await clock.advance(0);
    const stopping = controller.stop();
    await clock.advance(1000);
    await stopping;
    await done;
    assert.equal(cancels, 2);
    assert.deepEqual([controller.getSnapshot().run.status, controller.getSnapshot().run.end], ['idle', 'stopped']);
  });

  test('stop on a run whose stream was lost tells the server, then reads the run to its cancelled end', { timeout: 5000 }, async () => {
    const recording = frames('truncated');
    const end: SequencedEvent[] = [
      { seq: 4, event: { type: 'TEXT_MESSAGE_END', messageId: 'm1' } },
      { seq: 5, event: { type: 'RUN_FINISHED', threadId: 't1', runId: 'r1', outcome: { type: 'cancelled' } } },
    ];
    const fake = fakeTransport(recording);
    let cancelled = false;
    const transport: Transport = {
      ...fake,
      async *resume(threadId, runId, afterSeq, signal) {
        if (!cancelled) throw new TypeError('offline');
        yield* fakeTransport([...recording, ...end]).resume(threadId, runId, afterSeq, signal);
      },
      cancel: async (threadId, runId) => {
        cancelled = true;
        await fake.cancel(threadId, runId);
      },
    };
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'Hello' });
    assert.deepEqual([controller.getSnapshot().run.end, controller.getSnapshot().run.active], ['truncated', true]);
    await controller.stop();
    assert.deepEqual(fake.calls.filter((call) => call.method === 'cancel'), [{ method: 'cancel', threadId: 't1', runId: 'r1' }]);
    const { run, messages } = controller.getSnapshot();
    assert.deepEqual([run.status, run.end, run.active, messages['turn:r1']?.end], ['idle', 'stopped', false, 'stopped']);
  });

  test('stop does nothing for a run that waits for an answer: there is nothing to stop', { timeout: 5000 }, async () => {
    const { controller, transport } = start(frames('approval-single'), ['r1', 'u1']);
    await controller.send({ text: 'Send the summary to Ada.' });
    await controller.stop();
    assert.deepEqual(transport.calls.map((call) => call.method), ['run']);
  });

  test('stop with no run going does nothing', async () => {
    const { controller, transport } = start(frames('plain-text'), []);
    await controller.stop();
    assert.deepEqual(transport.calls, []);
  });

  test('dispose drops the connection and the listeners; the server is not told to stop', async () => {
    const clock = manualClock();
    const { controller, transport, statuses } = start(frames('plain-text'), ['r1', 'u1'], { clock, delayMs: 10 });
    const done = controller.send({ text: 'Hello' });
    await clock.advance(25);
    const before = controller.getSnapshot();
    controller.dispose();
    await clock.advance(1000);
    await done;
    assert.equal(controller.getSnapshot(), before);
    assert.deepEqual(statuses, ['submitted', 'streaming']);
    assert.deepEqual(transport.calls.map((call) => call.method), ['run']);
  });

  test('dispose during the wait before a resume ends the attempts', async () => {
    const clock = manualClock();
    const transport = fakeTransport(frames('truncated'));
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1'), clock, retry: { attempts: 5, delayMs: 100 } });
    const done = controller.send({ text: 'Hello' });
    await clock.advance(10);
    controller.dispose();
    await done;
    assert.equal(transport.calls.length, 1);
  });
});

describe('createThread: approvals', () => {
  test('a run that asks waits; the answer starts the run that continues', async () => {
    const { controller, transport, statuses } = start(frames('approval-single'), ['r1', 'u1', 'r2']);
    await controller.send({ text: 'Send the summary to Ada.' });
    assert.equal(controller.getSnapshot().run.status, 'awaiting-input');
    assert.equal(tool(controller, 'tc1')?.state, 'awaiting-approval');
    await throws(() => controller.send({ text: 'Never mind' }), 'busy');
    await throws(() => controller.respond([]), 'resume_incomplete');

    const answer = approvalAnswer(controller.getSnapshot().run.interrupts[0] as Interrupt, true);
    const done = controller.respond([answer, { interruptId: 'unknown', status: 'cancelled' }]);
    // The answer is on its way: nothing is shown as approved before the run that continues says so.
    assert.deepEqual([controller.getSnapshot().run.status, controller.getSnapshot().run.answers], ['submitted', [answer]]);
    assert.equal(tool(controller, 'tc1')?.state, 'awaiting-approval');
    await done;
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('approval-single'));
    assert.deepEqual(statuses, ['submitted', 'streaming', 'awaiting-input', 'submitted', 'streaming', 'idle']);
    const second = transport.calls[1];
    assert.ok(second?.method === 'run');
    assert.deepEqual(second.input.resume, [answer]);
    assert.equal(second.input.runId, 'r2');
    assert.deepEqual(second.input.messages.map((message) => [message.id, message.role]), [['u1', 'user'], ['m1', 'assistant']]);
  });

  test('an expired interrupt can be cancelled and cannot be approved', async () => {
    const clock = manualClock(Date.parse('2026-06-01T00:00:00Z'));
    const { controller } = start(frames('interrupt-expired'), ['r1', 'u1', 'r2'], { clock });
    await controller.send({ text: 'Pay invoice INV-7.' });
    await throws(() => controller.respond([{ interruptId: 'int1', status: 'resolved', payload: { approved: true } }]), 'interrupt_expired');
    assert.equal(controller.getSnapshot().run.status, 'awaiting-input');
    await controller.respond([{ interruptId: 'int1', status: 'cancelled' }]);
    assert.equal(tool(controller, 'tc1')?.state, 'denied');
    assert.equal(controller.getSnapshot().run.end, 'complete');
  });

  test('an interrupt that has not expired, or whose date cannot be read, can be approved', async () => {
    const early = manualClock(Date.parse('2025-06-01T00:00:00Z'));
    const { controller } = start(frames('interrupt-expired'), ['r1', 'u1', 'r2'], { clock: early });
    await controller.send({ text: 'Pay invoice INV-7.' });
    await controller.respond([{ interruptId: 'int1', status: 'resolved', payload: { approved: true } }]);
    assert.equal(controller.getSnapshot().run.end, 'complete');

    const odd = frames('interrupt-expired').map((frame) => JSON.parse(JSON.stringify(frame).replace('2026-01-01T00:00:00Z', 'next week')) as SequencedEvent);
    const other = start(odd, ['r1', 'u1', 'r2'], { clock: manualClock(Date.parse('2030-01-01T00:00:00Z')) });
    await other.controller.send({ text: 'Pay invoice INV-7.' });
    await other.controller.respond([{ interruptId: 'int1', status: 'resolved' }]);
    assert.equal(other.controller.getSnapshot().run.end, 'complete');
  });
});

describe('createThread: an answer that does not get through', () => {
  /** A transport whose second run (the answer) fails as given, once or always; other runs play the recording. */
  function answering(name: string, failure: () => AsyncIterable<SequencedEvent>, times = 1) {
    const fake = fakeTransport(frames(name));
    let runs = 0;
    let failed = 0;
    const transport: Transport = {
      ...fake,
      run(input, signal) {
        runs++;
        if (runs >= 2 && failed < times) {
          failed++;
          return failure();
        }
        return fake.run(input, signal);
      },
    };
    return transport;
  }
  // eslint-disable-next-line require-yield -- a refusal is a stream that throws before its first frame
  const refusal = async function* (): AsyncGenerator<SequencedEvent> {
    throw new AgentCoreError('rejected', 'HTTP 409', { status: 409 });
  };
  // eslint-disable-next-line require-yield -- a request that never reaches the server
  const offline = async function* (): AsyncGenerator<SequencedEvent> {
    throw new TypeError('Failed to fetch');
  };
  const approve = { interruptId: 'int1', status: 'resolved', payload: { approved: true } } as const;

  test('a refused answer leaves the interrupts open, with the error, and the same question can be answered again', async () => {
    const transport = answering('approval-single', refusal);
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1', 'rX', 'r2'), clock: instant(), retry: quick });
    await controller.send({ text: 'Send the summary to Ada.' });
    await controller.respond([approve]);
    const refused = controller.getSnapshot();
    assert.deepEqual([refused.run.status, refused.run.end, refused.run.error, refused.run.interrupts.length], ['awaiting-input', 'interrupted', { code: 'rejected', message: 'HTTP 409' }, 1]);
    assert.equal(tool(controller, 'tc1')?.state, 'awaiting-approval');
    await controller.respond([approve]);
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('approval-single'));
  });

  test('an answer that never reaches the server leaves the interrupts open, shown as not delivered', async () => {
    // The network is gone for good: neither the answer nor a replay of its run gets through.
    const transport: Transport = { ...answering('approval-single', offline, Infinity), resume: () => offline() };
    const controller = createThread({ threadId: 't1', transport, idGenerator: ids('r1', 'u1', 'r2'), clock: instant(), retry: quick });
    await controller.send({ text: 'Send the summary to Ada.' });
    await controller.respond([approve]);
    const lost = controller.getSnapshot();
    assert.deepEqual([lost.run.status, lost.run.end, lost.run.error?.code, lost.run.interrupts.length], ['awaiting-input', 'interrupted', 'truncated', 1]);
    assert.equal(tool(controller, 'tc1')?.state, 'awaiting-approval');
  });
});

describe('createThread: failures', () => {
  test('a refusal keeps the question, marked, and retry sends it again', async () => {
    const refusal = new AgentCoreError('rejected', 'HTTP 503', { status: 503 });
    const { controller, transport } = start(frames('plain-text'), ['r1', 'u1', 'r1'], { reject: refusal });
    await controller.send({ text: 'What is the notice period?' });
    const refused = controller.getSnapshot();
    assert.deepEqual([refused.run.status, refused.run.error], ['error', { code: 'rejected', message: 'HTTP 503' }]);
    assert.deepEqual(refused.messages['u1']?.error, { code: 'rejected', message: 'HTTP 503' });
    assert.equal(refused.messages['u1']?.pending, undefined);

    await controller.retry();
    assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'));
    assert.deepEqual(transport.calls.map((call) => (call.method === 'run' ? call.input.messages.length : -1)), [1, 1]);
  });

  test('after a failed run, retry asks again and the new answer is a branch beside the failed one', async () => {
    const again = frames('plain-text').map((frame) => JSON.parse(JSON.stringify(frame).replaceAll('"r1"', '"r2"').replaceAll('"m1"', '"m2"')) as SequencedEvent);
    const { controller } = start([...frames('error-mid-text'), ...again], ['r1', 'u1', 'r2']);
    await controller.send({ text: 'What is the notice period?' });
    assert.equal(controller.getSnapshot().run.status, 'error');
    assert.equal(controller.getSnapshot().head, 'turn:r1');
    await controller.retry();
    const thread = controller.getSnapshot();
    assert.equal(thread.head, 'turn:r2');
    assert.equal(thread.messages['turn:r2']?.parentId, 'u1');
    assert.equal(thread.messages['turn:r1']?.parentId, 'u1');
    assert.equal(thread.messages['turn:r1']?.end, 'error');
    assert.equal(thread.run.end, 'complete');
  });

  test('a stream that breaks the protocol fails the run, and nothing after the break is applied', async () => {
    const { controller } = start(frames('malformed-known-field'), ['r1', 'u1']);
    await controller.send({ text: 'Hello' });
    const expected = golden('malformed-known-field');
    assert.deepEqual(controller.getSnapshot().run, expected.run);
    assert.deepEqual(controller.getSnapshot().messages['turn:r1']?.parts, expected.messages['turn:r1']?.parts);
  });

  test('a frame that is not JSON fails the run', async () => {
    const fetch = (async () => new Response('id: 1\ndata: {"type":"RUN_STARTED","threadId":"t1","runId":"r1"}\n\nid: 2\ndata: {oops\n\n', { headers: { 'Content-Type': 'text/event-stream' } })) as typeof globalThis.fetch;
    const controller = createThread({ threadId: 't1', transport: agUiHttpTransport({ baseUrl: '', fetch }), idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'Hello' });
    assert.deepEqual(controller.getSnapshot().run.error, { code: 'malformed_frame', message: 'a frame is not JSON' });
    assert.equal(controller.getSnapshot().run.active, false);
  });

  test('what a stream carries after the run ended is not read: a [DONE] marker does not fail a finished run', async () => {
    const answer = (extra: string) => (async () => new Response(sse(frames('plain-text')) + extra, { headers: { 'Content-Type': 'text/event-stream' } })) as typeof globalThis.fetch;
    for (const extra of ['data: [DONE]\n\n', 'id: 9\ndata: {"type":"RUN_ERROR","message":"late"}\n\n']) {
      const controller = createThread({ threadId: 't1', transport: agUiHttpTransport({ baseUrl: '', fetch: answer(extra) }), idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
      await controller.send({ text: 'What is the notice period?' });
      assert.deepEqual(withoutTimes(controller.getSnapshot()), golden('plain-text'), extra);
    }
  });

  test('a defect is not turned into a state: it reaches the caller', async () => {
    const fake = fakeTransport(frames('plain-text'));
    const controller = createThread({ threadId: 't1', transport: fake, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    controller.subscribe(() => {
      if (controller.getSnapshot().run.status === 'streaming') throw new RangeError('a listener with a defect');
    });
    await assert.rejects(controller.send({ text: 'Hello' }), RangeError);
  });
});

describe('createThread: joining a run after a reload', () => {
  test('attach reads the active run from its log and starts nothing', async () => {
    const { controller, transport, statuses } = start(frames('tool-call'), [], { activeRunId: 'r1' });
    await controller.attach();
    assert.deepEqual(plain(controller.getSnapshot()), golden('tool-call'));
    assert.deepEqual(transport.calls, [{ method: 'activeRun', threadId: 't1' }, { method: 'resume', threadId: 't1', runId: 'r1', afterSeq: 0 }]);
    assert.deepEqual(statuses, ['reconnecting', 'streaming', 'idle']);
  });

  test('attach continues a restored thread after the last frame it had applied', async () => {
    const recording = frames('tool-call');
    // A page that saw nine frames of the run, then was closed.
    const seeded = createThread({ threadId: 't1', transport: fakeTransport(recording.slice(0, 9), { activeRunId: 'r1' }), clock: instant(), retry: { attempts: 0, delayMs: 0 } });
    await seeded.attach();
    assert.equal(seeded.getSnapshot().lastSeq, 9);

    const transport = fakeTransport(recording, { activeRunId: 'r1' });
    const restored = createThread({ threadId: 't1', transport, initial: seeded.getSnapshot(), clock: instant(), retry: quick });
    await restored.attach();
    assert.deepEqual(plain(restored.getSnapshot()), golden('tool-call'));
    assert.deepEqual(transport.calls.at(-1), { method: 'resume', threadId: 't1', runId: 'r1', afterSeq: 9 });
  });

  test('attach does nothing when no run is active, when the transport cannot say, or while a run is being read', async () => {
    const idle = start(frames('plain-text'), []);
    await idle.controller.attach();
    assert.deepEqual(idle.transport.calls.map((call) => call.method), ['activeRun']);

    const fake = fakeTransport(frames('plain-text'));
    const mute = createThread({ threadId: 't1', transport: { run: fake.run, resume: fake.resume, cancel: fake.cancel } });
    await mute.attach();
    assert.deepEqual(fake.calls, []);

    const clock = manualClock();
    const going = start(frames('plain-text'), ['r1', 'u1'], { clock, delayMs: 10, activeRunId: 'r1' });
    const done = going.controller.send({ text: 'Hello' });
    await going.controller.attach();
    await clock.advance(1000);
    await done;
    assert.deepEqual(going.transport.calls.map((call) => call.method), ['run']);
  });

  test('a send that starts while attach is asking wins: the run is not read twice', async () => {
    const fake = fakeTransport(frames('plain-text'));
    let answer: (value: { runId: string }) => void = () => undefined;
    const slow: Transport = { ...fake, activeRun: () => new Promise((resolve) => (answer = resolve)) };
    const controller = createThread({ threadId: 't1', transport: slow, idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    const attaching = controller.attach();
    const done = controller.send({ text: 'What is the notice period?' });
    answer({ runId: 'r1' });
    await attaching;
    await done;
    assert.deepEqual(fake.calls.map((call) => call.method), ['run']);
  });

  test('the HTTP transport and the controller read a recorded stream end to end', async () => {
    const body = sse(frames('citations-codepoints'));
    const fetch = (async () => new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })) as typeof globalThis.fetch;
    const controller = createThread({ threadId: 't1', transport: agUiHttpTransport({ baseUrl: '/api', fetch }), idGenerator: ids('r1', 'u1'), clock: instant(), retry: quick });
    await controller.send({ text: 'What does it cost?' });
    const expected = golden('citations-codepoints');
    assert.deepEqual(plain(controller.getSnapshot()).messages['turn:r1']?.parts, expected.messages['turn:r1']?.parts);
    assert.deepEqual(plain(controller.getSnapshot()).warnings, expected.warnings);
  });
});
