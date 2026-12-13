// How a spec drives a recorded stream of contracts/agent-stream/fixtures through the real controller: the fake
// transport of @keanui/agent-core plays the recording one frame per millisecond of a clock that moves only when the
// spec says so, so a run can be looked at between any two frames. Nothing here reaches a network or a model.
import { readFileSync } from 'node:fs';

import { type Provider } from '@angular/core';
import {
  createThread,
  fakeTransport,
  manualClock,
  type FakeTransport,
  type ManualClock,
  type ResumeEntry,
  type SequencedEvent,
  type Thread,
  type ThreadController,
} from '@keanui/agent-core';

import { KEANU_AGENT_FRAME, provideAgentThread } from '../thread/store';

/** The specs run from the folder of the package. */
const FIXTURES = '../../../contracts/agent-stream/fixtures/';

/** The names of the recordings of the contract. */
export const RECORDINGS: readonly string[] = (JSON.parse(readFileSync(`${FIXTURES}index.json`, 'utf8')) as { fixtures: { name: string }[] }).fixtures.map(
  (fixture) => fixture.name,
);

export function recording(name: string): SequencedEvent[] {
  return readFileSync(`${FIXTURES}${name}.jsonl`, 'utf8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as SequencedEvent);
}

/** The thread a recording folds to (`<name>.golden.json`), as plain JSON. */
export function golden(name: string): Thread {
  return JSON.parse(readFileSync(`${FIXTURES}${name}.golden.json`, 'utf8')) as Thread;
}

/**
 * Whether a thread the controller played is the golden thread of its recording: the same run, sources and messages,
 * leaving out what only the page has (the time a question was sent; a question the recording does not echo, which
 * the page sent to start it, and the link of the first answer to it).
 */
export function sameAsGolden(thread: Thread, name: string): { readonly actual: unknown; readonly expected: unknown } {
  const expected = golden(name);
  const plain = JSON.parse(JSON.stringify(thread)) as Thread;
  const messages = Object.fromEntries(
    Object.entries(expected.messages).map(([id, message]) => {
      const ours = Object.hasOwn(plain.messages, id) ? (plain.messages[id] as Thread['messages'][string] & { createdAt?: number }) : undefined;
      if (!ours) return [id, undefined];
      const { createdAt: _, ...kept } = ours;
      void _;
      return [id, message.parentId === null ? { ...kept, parentId: null } : kept];
    }),
  );
  return {
    actual: { run: plain.run, sources: plain.sources, messages, head: plain.head },
    expected: { run: expected.run, sources: expected.sources, messages: expected.messages, head: expected.head },
  };
}

/** A recording of one run that answers a question with `text`, in chunks of `chunk` characters. */
export function answer(text: string, chunk = 250, question = 'Tell me more.'): SequencedEvent[] {
  const events: unknown[] = [
    { type: 'RUN_STARTED', threadId: 't1', runId: 'r1', input: { threadId: 't1', runId: 'r1', messages: [{ id: 'u1', role: 'user', content: question }] } },
    { type: 'TEXT_MESSAGE_START', messageId: 'm1', role: 'assistant' },
  ];
  for (let from = 0; from < text.length; from += chunk) events.push({ type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: text.slice(from, from + chunk) });
  events.push({ type: 'TEXT_MESSAGE_END', messageId: 'm1' }, { type: 'RUN_FINISHED', threadId: 't1', runId: 'r1' });
  return events.map((event, index) => ({ seq: index + 1, event }));
}

interface Started {
  readonly runId: string;
  readonly question?: { readonly id: string; readonly text: string };
  readonly resume?: readonly ResumeEntry[];
}

/** The runs of a recording, as the person started them: with a question, or with the answers to what the run before asked. */
function runsOf(frames: readonly SequencedEvent[]): Started[] {
  const runs: Started[] = [];
  for (const frame of frames) {
    const event = frame.event as { type?: unknown; runId?: unknown; input?: { messages?: { id: string; role: string; content: unknown }[]; resume?: ResumeEntry[] } } | null;
    if (event?.type !== 'RUN_STARTED' || typeof event.runId !== 'string' || runs.some((run) => run.runId === event.runId)) continue;
    const asked = event.input?.messages?.findLast((message) => message.role === 'user');
    runs.push({
      runId: event.runId,
      ...(asked ? { question: { id: asked.id, text: typeof asked.content === 'string' ? asked.content : 'A question.' } } : {}),
      ...(event.input?.resume ? { resume: event.input.resume } : {}),
    });
  }
  return runs;
}

export interface Playback {
  readonly controller: ThreadController;
  readonly transport: FakeTransport;
  readonly clock: ManualClock;
  /** For `TestBed`: the thread of the recording for the component under test, its signal updated at once. */
  readonly providers: Provider[];
  /** Starts the first run: the question of the recording is sent. Nothing has arrived yet. */
  start(): void;
  /** Lets one more frame arrive; a run that waits for answers is first given those of the recording. False when nothing is left to play. */
  step(): Promise<boolean>;
  /** Plays what is left, `each` called after every frame; resolves with the number of frames it let arrive. */
  finish(each?: () => void | Promise<void>): Promise<number>;
  /**
   * Starts the first run and plays it until it stops to ask, answering nothing: the page answers. Then `drain` plays
   * the run the page's answer started.
   */
  ask(each?: () => void | Promise<void>): Promise<void>;
  /** Lets frames arrive while a run is going, whoever started it; answers nothing. */
  drain(each?: () => void | Promise<void>): Promise<void>;
}

/**
 * A recording behind the real controller. The first run is sent as the question the recording echoes; a run that
 * stops to ask is answered with the answers the next run of the recording echoes; a connection that drops is
 * resumed by the controller as it would be in a page. `at` is the time of the clock, by which an approval expires.
 */
export function play(frames: readonly SequencedEvent[], at = Date.parse('2026-12-09T11:55:00Z')): Playback {
  const clock = manualClock(at);
  const transport = fakeTransport(frames, { clock, delayMs: 1 });
  const runs = runsOf(frames);
  const first = runs[0];
  // The controller asks for an id per run, and one more for the question of a run that has one.
  const ids = runs.flatMap((run, index) => (index === 0 || !run.resume ? [run.runId, run.question?.id ?? `u${index + 1}`] : [run.runId]));
  let made = 0;
  const controller = createThread({
    threadId: 't1',
    transport,
    clock,
    idGenerator: () => ids[made++] ?? `id${made}`,
    retry: { attempts: 2, delayMs: 1 },
  });
  let playing = false;
  let next = 1;

  const begin = (work: Promise<void>): void => {
    playing = true;
    void work.catch(() => undefined).then(() => (playing = false));
  };
  /** A run that stopped to ask goes on, at the next step, with the answers the recording holds for it. */
  const goOn = (): boolean => {
    const following = runs[next];
    if (playing || controller.getSnapshot().run.status !== 'awaiting-input' || !following?.resume) return false;
    next++;
    begin(controller.respond(following.resume));
    return true;
  };
  const more = (): boolean => playing || (controller.getSnapshot().run.status === 'awaiting-input' && runs[next]?.resume !== undefined);

  return {
    controller,
    transport,
    clock,
    providers: [{ provide: KEANU_AGENT_FRAME, useValue: (callback: () => void) => callback() }, ...provideAgentThread(() => ({ controller, clock }))],
    start() {
      begin(controller.send({ text: first?.question?.text ?? 'A question.' }));
    },
    async step() {
      if (!playing && !goOn()) return false;
      await clock.advance(1);
      return more();
    },
    async ask(each) {
      begin(controller.send({ text: first?.question?.text ?? 'A question.' }));
      next = 1;
      for (let count = 0; controller.getSnapshot().run.status !== 'awaiting-input' && count < 5000; count++) {
        await clock.advance(1);
        await each?.();
      }
      // The run that asked has ended: let the send that started it settle.
      for (let count = 0; playing && count < 50; count++) await Promise.resolve();
    },
    async drain(each) {
      const going = (): boolean => ['submitted', 'streaming', 'reconnecting'].includes(controller.getSnapshot().run.status);
      for (let count = 0; going() && count < 5000; count++) {
        await clock.advance(1);
        await each?.();
      }
    },
    async finish(each) {
      let count = 0;
      // A recording is a few frames; the longest test stream a few hundred. The bound only stops a run that never ends.
      while ((playing || goOn()) && count < 5000) {
        await clock.advance(1);
        count++;
        await each?.();
      }
      return count;
    },
  };
}
