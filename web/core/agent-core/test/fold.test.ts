import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { AgentCoreError } from '../src/errors.ts';
import { applyFrame, foldRecording } from '../src/fold.ts';
import { reduce } from '../src/reduce.ts';
import { parseSse } from '../src/sse.ts';
import { emptyThread, type Thread } from '../src/thread.ts';
import type { SequencedEvent } from '../src/wire.ts';

import { frames, golden, recordings, sse } from './corpus.ts';

const fold = (recording: readonly SequencedEvent[]) => foldRecording(emptyThread('t1'), recording);
const plain = (thread: Thread) => JSON.parse(JSON.stringify(thread)) as Thread;

describe('every recorded stream folds to its golden thread', () => {
  for (const recording of recordings) {
    test(`${recording.name}: ${recording.title}`, () => {
      assert.deepEqual(plain(fold(frames(recording.name))), golden(recording.name));
    });
  }

  test('the corpus holds at least the eighteen recordings the contract names', () => {
    assert.ok(recordings.length >= 18);
  });
});

describe('properties of the fold', () => {
  const recording = fc.constantFrom(...recordings.map((item) => item.name));

  test('any cut of the byte stream gives the same thread', async () => {
    const encoder = new TextEncoder();
    await fc.assert(
      fc.asyncProperty(recording, fc.array(fc.nat(), { maxLength: 30 }), async (name, offsets) => {
        const bytes = encoder.encode(sse(frames(name)));
        const points = [...new Set(offsets.map((offset) => offset % (bytes.length + 1)))].sort((a, b) => a - b);
        async function* chunks() {
          let from = 0;
          for (const point of [...points, bytes.length]) {
            yield bytes.slice(from, point);
            from = point;
          }
        }
        const read: SequencedEvent[] = [];
        for await (const event of parseSse(chunks())) read.push({ seq: Number(event.id), event: JSON.parse(event.data) as unknown });
        assert.deepEqual(plain(fold(read)), golden(name));
      }),
      { numRuns: 150 },
    );
  });

  test('replaying any stretch of the frames already applied changes nothing', () => {
    fc.assert(
      fc.property(recording, fc.nat(), fc.nat(), (name, at, back) => {
        const all = frames(name);
        // Cut inside the recording, then serve again some frames that came before the cut and belong to the same run.
        const cut = at % (all.length + 1);
        const runStart = all.slice(0, cut).findLastIndex((frame) => (frame.event as { type?: string }).type === 'RUN_STARTED');
        const from = runStart < 0 ? cut : runStart + (back % (cut - runStart + 1));
        const replayed = [...all.slice(0, cut), ...all.slice(from, cut), ...all.slice(from, cut), ...all.slice(cut)];
        assert.deepEqual(plain(fold(replayed)), golden(name));
      }),
      { numRuns: 300 },
    );
  });

  test('a frame applied twice returns the very same thread the second time', () => {
    fc.assert(
      fc.property(recording, (name) => {
        let thread = emptyThread('t1');
        for (const frame of frames(name)) {
          try {
            thread = applyFrame(thread, frame);
          } catch {
            return;
          }
          assert.equal(applyFrame(thread, frame), thread);
        }
      }),
    );
  });

  test('folding never changes the thread it was given', () => {
    const freeze = <T>(value: T): T => {
      if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
        Object.freeze(value);
        Object.values(value).forEach(freeze);
      }
      return value;
    };
    for (const { name } of recordings) {
      let thread = freeze(emptyThread('t1'));
      for (const frame of frames(name)) {
        try {
          thread = freeze(applyFrame(thread, frame));
        } catch {
          break;
        }
      }
    }
  });
});

describe('properties of sequence numbers', () => {
  const readable = recordings.map((item) => item.name);
  /** The frames of each run of a recording, in order. */
  function runs(all: readonly SequencedEvent[]): SequencedEvent[][] {
    const out: SequencedEvent[][] = [];
    let current: unknown;
    for (const frame of all) {
      const event = frame.event as { type?: string; runId?: string };
      if (out.length === 0 || (event.type === 'RUN_STARTED' && event.runId !== current)) {
        current = event.runId;
        out.push([]);
      }
      out.at(-1)?.push(frame);
    }
    return out;
  }

  test('frames lost, repeated or out of order on a connection are read again after the last one applied, to the same thread', () => {
    fc.assert(
      fc.property(fc.constantFrom(...readable), fc.array(fc.array(fc.nat(), { maxLength: 25 }), { minLength: 4, maxLength: 4 }), (name, noise) => {
        let thread = emptyThread('t1');
        let failed = false;
        runs(frames(name)).forEach((run, index) => {
          if (failed) return;
          const runId = (run[0]?.event as { runId: string }).runId;
          // Each run after the first is joined as a page would: from its first frame.
          if (index > 0) thread = reduce(thread, { type: 'local.attach', runId });
          // The connection serves frames of the run in any order, some twice, some never…
          const served = (noise[index] ?? []).map((pick) => run[pick % run.length] as SequencedEvent);
          // …and once the reader sees a gap, the log serves every frame after the last one it applied.
          const log = () => run.filter((frame, at) => frame.seq > thread.lastSeq && run.findIndex((other) => other.seq === frame.seq) === at);
          for (const source of [served, null]) {
            for (const frame of source ?? log()) {
              try {
                thread = applyFrame(thread, frame);
              } catch (error) {
                assert.ok(error instanceof AgentCoreError);
                if (error.code === 'sequence_gap') break;
                thread = reduce(thread, { type: 'local.failed', error: { code: error.code, message: error.message } });
                failed = true;
                return;
              }
            }
          }
        });
        if (thread.run.active) thread = reduce(thread, { type: 'local.truncated' });
        assert.deepEqual(plain(thread), golden(name));
      }),
      { numRuns: 400 },
    );
  });

  test('a frame whose number is not a positive safe integer is malformed, and nothing of it is applied', () => {
    const first = applyFrame(emptyThread('t1'), frames('plain-text')[0] as SequencedEvent);
    fc.assert(
      fc.property(fc.oneof(fc.double().filter((value) => !Number.isSafeInteger(value) || value < 1), fc.integer({ max: 0 }), fc.string(), fc.constant(null), fc.bigInt()), (seq) => {
        assert.throws(
          () => applyFrame(first, { seq: seq as number, event: { type: 'TEXT_MESSAGE_START', messageId: 'm1' } }),
          (error: unknown) => error instanceof AgentCoreError && error.code === 'malformed_frame',
        );
      }),
    );
  });

  test('a recording with a gap ends at the gap, as a stream that was cut there', () => {
    const all = frames('plain-text');
    const thread = foldRecording(emptyThread('t1'), [...all.slice(0, 3), ...all.slice(4)]);
    assert.deepEqual([thread.lastSeq, thread.run.active, thread.run.end], [3, true, 'truncated']);
  });
});

describe('foldRecording', () => {
  test('an error that is not ours is a defect and is not swallowed', () => {
    const hostile: Iterable<SequencedEvent> = {
      [Symbol.iterator]: () => ({
        next: () => {
          throw new TypeError('defect');
        },
      }),
    };
    assert.throws(() => foldRecording(emptyThread('t1'), hostile), TypeError);
  });

  test('a state patch with an operation this version does not know leaves the state as it was', () => {
    const thread = fold([
      { seq: 1, event: { type: 'RUN_STARTED', threadId: 't1', runId: 'r1' } },
      { seq: 2, event: { type: 'STATE_SNAPSHOT', snapshot: { balance: 100, log: [] } } },
      { seq: 3, event: { type: 'STATE_DELTA', delta: [{ op: 'replace', path: '/balance', value: 0 }, { op: 'guard', path: '/balance', min: 0 }, { op: 'add', path: '/log/-', value: 'debited' }] } },
    ]);
    assert.deepEqual(thread.agentState, { balance: 100, log: [] });
    assert.deepEqual(thread.warnings, [{ code: 'unrecognised_value', detail: 'STATE_DELTA', seq: 3 }]);
  });

  test('a frame whose event is not an object is malformed', () => {
    const thread = fold([{ seq: 1, event: 'RUN_STARTED' }]);
    assert.deepEqual(thread.run.error, { code: 'malformed_event', message: 'frame/type' });
  });
});
