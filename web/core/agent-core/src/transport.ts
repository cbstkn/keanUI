// How frames reach the client. The controller knows this interface and nothing
// of HTTP, so a vendor's protocol, a test or a gallery screen is one more
// implementation of it.
import { AgentCoreError } from './errors.ts';
import { parseSse, readBody } from './sse.ts';
import type { RunInput, SequencedEvent } from './wire.ts';

export interface Transport {
  /** Starts a run and yields its frames until the stream ends. Throws `rejected` when the server refuses before streaming. */
  run(input: RunInput, signal: AbortSignal): AsyncIterable<SequencedEvent>;
  /** Yields the frames of a run after `afterSeq`, from the server's log. Never starts or re-runs anything. */
  resume(threadId: string, runId: string, afterSeq: number, signal: AbortSignal): AsyncIterable<SequencedEvent>;
  /** Asks the server to stop a run. Safe to call twice. */
  cancel(threadId: string, runId: string): Promise<void>;
  /** The run still going on a thread, for a page that was reloaded. */
  activeRun?(threadId: string): Promise<{ readonly runId: string } | null>;
}

/** Time as the package sees it, so that a test or a gallery screen can hold it still. */
export interface Clock {
  now(): number;
  /** Resolves after `ms`; rejects when the signal aborts. */
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

const aborted = () => new DOMException('The operation was aborted.', 'AbortError');

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(aborted());
      const timer = setTimeout(resolve, ms);
      signal?.addEventListener('abort', () => (clearTimeout(timer), reject(aborted())), { once: true });
    }),
};

export interface ManualClock extends Clock {
  /** Moves time forward, waking every sleeper that falls due, in order. */
  advance(ms: number): Promise<void>;
}

/** A clock that moves only when told to: a recorded stream can be frozen between any two frames. */
export function manualClock(start = 0): ManualClock {
  let now = start;
  let sleepers: { at: number; wake: () => void }[] = [];
  // Whoever was woken gets to run, and to sleep again, before time moves on.
  const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
  return {
    now: () => now,
    sleep: (ms, signal) =>
      new Promise((resolve, reject) => {
        if (signal?.aborted) return reject(aborted());
        const sleeper = { at: now + ms, wake: resolve };
        sleepers.push(sleeper);
        signal?.addEventListener('abort', () => ((sleepers = sleepers.filter((other) => other !== sleeper)), reject(aborted())), { once: true });
      }),
    async advance(ms) {
      const target = now + ms;
      for (;;) {
        await settle();
        const due = sleepers.filter((sleeper) => sleeper.at <= target).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        sleepers = sleepers.filter((sleeper) => sleeper !== due);
        now = due.at;
        due.wake();
      }
      now = target;
    },
  };
}

export interface HttpTransportOptions {
  /** Where the contract's paths start, for example `/api`. */
  readonly baseUrl: string;
  /** The application's fetch, which is where its credentials and its interceptors live. */
  readonly fetch?: typeof fetch;
  /** Headers for every request, asked for each time so that a refreshed token is used. */
  readonly headers?: () => HeadersInit | Promise<HeadersInit>;
  /** The largest frame accepted, in characters; a larger one fails the run (`malformed_frame`). 8 MiB by default. */
  readonly maxFrameSize?: number;
}

/** The HTTP binding of contracts/agent-stream: POST and SSE for the run, GET for replay and the active run, POST to cancel. */
export function agUiHttpTransport(options: HttpTransportOptions): Transport {
  const base = options.baseUrl.replace(/\/+$/, '');
  const thread = (threadId: string) => `${base}/agent/threads/${encodeURIComponent(threadId)}`;
  const runOf = (threadId: string, runId: string) => `${thread(threadId)}/runs/${encodeURIComponent(runId)}`;

  async function call(url: string, init: RequestInit, accept: string): Promise<Response> {
    const headers = new Headers(await options.headers?.());
    headers.set('Accept', accept);
    if (init.body) headers.set('Content-Type', 'application/json');
    // Looked up at call time: a module that is only imported touches nothing of the browser.
    const response = await (options.fetch ?? fetch)(url, { ...init, headers });
    if (response.ok) return response;
    let problem: unknown;
    if (response.headers.get('Content-Type')?.includes('json')) problem = await response.json().catch(() => undefined);
    throw new AgentCoreError('rejected', `HTTP ${response.status}`, { status: response.status, problem });
  }

  async function* frames(response: Response, afterSeq: number): AsyncGenerator<SequencedEvent, void, undefined> {
    if (response.status === 204 || !response.body) return;
    if (!response.headers.get('Content-Type')?.includes('text/event-stream')) {
      await response.body.cancel().catch(() => undefined);
      throw new AgentCoreError('rejected', 'the response is not an event stream', { status: response.status });
    }
    let last = afterSeq;
    for await (const { id, data } of parseSse(readBody(response.body), options.maxFrameSize === undefined ? {} : { maxEventSize: options.maxFrameSize })) {
      let event: unknown;
      try {
        event = JSON.parse(data);
      } catch {
        throw new AgentCoreError('malformed_frame', 'a frame is not JSON');
      }
      // A plain AG-UI server sends no ids: its frames are numbered as they arrive.
      last = id !== undefined && /^\d+$/.test(id) ? Number(id) : last + 1;
      yield { seq: last, event };
    }
  }

  return {
    async *run(input, signal) {
      const response = await call(`${thread(input.threadId)}/runs`, { method: 'POST', body: JSON.stringify(input), signal }, 'text/event-stream');
      yield* frames(response, 0);
    },
    async *resume(threadId, runId, afterSeq, signal) {
      const response = await call(`${runOf(threadId, runId)}/events?after=${afterSeq}`, { method: 'GET', signal }, 'text/event-stream');
      yield* frames(response, afterSeq);
    },
    async cancel(threadId, runId) {
      await call(`${runOf(threadId, runId)}/cancel`, { method: 'POST' }, 'application/json');
    },
    async activeRun(threadId) {
      let response: Response;
      try {
        response = await call(`${thread(threadId)}/active-run`, { method: 'GET' }, 'application/json');
      } catch (error) {
        // A thread the server has never seen has no run either.
        if (error instanceof AgentCoreError && error.status === 404) return null;
        throw error;
      }
      if (response.status === 204) return null;
      const body = (await response.json()) as { runId?: unknown } | null;
      if (typeof body?.runId !== 'string') throw new AgentCoreError('malformed_frame', 'the active run has no id');
      return { runId: body.runId };
    },
  };
}

export interface Timing {
  /** The clock the delays wait on; a manual one freezes the stream between frames. */
  readonly clock?: Clock;
  /** How long to wait before each frame. */
  readonly delayMs?: number;
  /** The first `run` ends, as a lost connection would, after this many frames. */
  readonly dropAfter?: number;
  /** `run` waits before the frame with this sequence number until `cancel` is called. */
  readonly holdAt?: number;
  /** The first `run` is refused with this error. */
  readonly reject?: AgentCoreError;
  /** What `activeRun` answers. */
  readonly activeRunId?: string;
}

export type FakeCall =
  | { readonly method: 'run'; readonly input: RunInput }
  | { readonly method: 'resume'; readonly threadId: string; readonly runId: string; readonly afterSeq: number }
  | { readonly method: 'cancel'; readonly threadId: string; readonly runId: string }
  | { readonly method: 'activeRun'; readonly threadId: string };

export interface FakeTransport extends Transport {
  /** Every call made, in order: a test asserts on what was asked of the server. */
  readonly calls: readonly FakeCall[];
}

/**
 * A transport that plays a recorded stream: no network, no model. Each `run`
 * plays the next run of the recording; `resume` plays a run again from its log.
 */
export function fakeTransport(recording: readonly SequencedEvent[], timing: Timing = {}): FakeTransport {
  const calls: FakeCall[] = [];
  const runs: SequencedEvent[][] = [];
  let runId: unknown;
  for (const frame of recording) {
    const event = frame.event as { type?: unknown; runId?: unknown } | null;
    if (runs.length === 0 || (event?.type === 'RUN_STARTED' && event.runId !== runId)) {
      runId = event?.runId;
      runs.push([]);
    }
    runs.at(-1)?.push(frame);
  }
  let played = 0;
  let dropped = false;
  let refused = false;
  let release: (() => void) | undefined;
  const cancelled = new Promise<void>((resolve) => (release = resolve));

  async function* play(frames: readonly SequencedEvent[], signal: AbortSignal, first: boolean): AsyncGenerator<SequencedEvent, void, undefined> {
    let count = 0;
    for (const frame of frames) {
      if (first && !dropped && count === timing.dropAfter) {
        dropped = true;
        return;
      }
      if (first && frame.seq === timing.holdAt) await cancelled;
      if (timing.delayMs !== undefined) await (timing.clock ?? systemClock).sleep(timing.delayMs, signal);
      if (signal.aborted) throw aborted();
      count++;
      yield frame;
    }
  }

  return {
    calls,
    run(input, signal) {
      calls.push({ method: 'run', input });
      if (timing.reject && !refused) {
        refused = true;
        const error = timing.reject;
        // eslint-disable-next-line require-yield -- a refusal is a stream that throws before its first frame
        return (async function* () {
          throw error;
        })();
      }
      return play(runs[played++] ?? [], signal, true);
    },
    resume(threadId, id, afterSeq, signal) {
      calls.push({ method: 'resume', threadId, runId: id, afterSeq });
      const run = runs.find((frames) => (frames[0]?.event as { runId?: unknown } | null)?.runId === id) ?? [];
      // A log holds each frame once, whatever the recording repeated.
      const log = run.filter((frame, index) => frame.seq > afterSeq && run.findIndex((other) => other.seq === frame.seq) === index);
      return play(log, signal, false);
    },
    cancel(threadId, id) {
      calls.push({ method: 'cancel', threadId, runId: id });
      release?.();
      return Promise.resolve();
    },
    activeRun(threadId) {
      calls.push({ method: 'activeRun', threadId });
      return Promise.resolve(timing.activeRunId === undefined ? null : { runId: timing.activeRunId });
    },
  };
}
