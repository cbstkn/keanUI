// The one object an interface holds for a conversation: it owns the thread's
// state, talks to the transport, and turns what happens (a lost connection, a
// stop, an answer to an approval) into actions for the reducer. Both component
// sets subscribe to it; neither holds any logic of its own.
import { AgentCoreError } from './errors.ts';
import { applyFrame } from './fold.ts';
import { toRunMessages } from './input.ts';
import { reduce, type LocalAction } from './reduce.ts';
import { emptyThread, type FilePart, type Thread } from './thread.ts';
import { systemClock, type Clock, type Transport } from './transport.ts';
import type { Json, ResumeEntry, RunInput, SequencedEvent } from './wire.ts';

export interface CreateThreadOptions {
  readonly threadId: string;
  readonly transport: Transport;
  /** A thread restored from storage. */
  readonly initial?: Thread;
  readonly clock?: Clock;
  /** Ids for runs and user messages; `crypto.randomUUID` when absent. */
  readonly idGenerator?: () => string;
  /** How often a lost stream is resumed before the run is shown as truncated, and the first wait, doubled each time. */
  readonly retry?: { readonly attempts: number; readonly delayMs: number };
}

export interface OutgoingMessage {
  readonly text: string;
  /** Uploaded files, as the attachment state machine hands them over when all are ready. */
  readonly attachments?: readonly FilePart[];
  readonly context?: RunInput['context'];
  readonly forwardedProps?: Json;
}

export interface ThreadController {
  /** The current thread. The same object until something changes, as `useSyncExternalStore` and a signal both need. */
  getSnapshot(): Thread;
  subscribe(listener: () => void): () => void;
  /** Sends a user message and reads the run. Resolves when the run has ended, however it ended: failures are state, not rejections. */
  send(message: OutgoingMessage): Promise<void>;
  /**
   * Stops the run on the server, a run whose stream was lost included, and reads
   * it to its cancelled end; the partial answer stays. Does nothing when no run
   * is going. Rejects with the transport's error when the server could not be
   * told after the attempts: the run is then left as it is, never shown as stopped.
   */
  stop(): Promise<void>;
  /** After a failure: resumes a truncated run from its log, or asks again when the run itself failed. */
  retry(): Promise<void>;
  /** Answers every open interrupt at once and reads the run that continues. */
  respond(answers: readonly ResumeEntry[]): Promise<void>;
  /** On mount: joins a run that is still going on the server, from the last frame this thread applied. */
  attach(): Promise<void>;
  /** Drops the connection and the listeners. The run on the server is not stopped. */
  dispose(): void;
}

type Outcome = 'closed' | 'dropped' | 'refused' | 'aborted';

export function createThread(options: CreateThreadOptions): ThreadController {
  const { threadId, transport } = options;
  const clock = options.clock ?? systemClock;
  const newId = options.idGenerator ?? (() => crypto.randomUUID());
  const policy = options.retry ?? { attempts: 3, delayMs: 500 };
  const listeners = new Set<() => void>();
  let thread = options.initial ?? emptyThread(threadId);
  let connection: AbortController | undefined;
  let running: Promise<void> | undefined;
  /** The request of the run asked for last, as it was sent. */
  let request: RunInput | undefined;

  function set(next: Thread): void {
    if (next === thread) return;
    thread = next;
    for (const listener of [...listeners]) listener();
  }
  const dispatch = (action: LocalAction) => set(reduce(thread, action));
  const busy = () => connection !== undefined;
  /** A run is asked for, being read, or open on the wire: its stream still has something to say. */
  const awaited = () => thread.run.active || thread.run.status === 'submitted' || thread.run.status === 'reconnecting';

  /** Reads one stream to its end and says how it ended. */
  async function consume(stream: () => AsyncIterable<SequencedEvent>, signal: AbortSignal, first: boolean): Promise<Outcome> {
    const fail = (error: AgentCoreError): Outcome => {
      // The stream broke the protocol: nothing after this frame can be trusted.
      dispatch({ type: 'local.failed', error: { code: error.code, message: error.message } });
      return 'closed';
    };
    const frames = stream()[Symbol.asyncIterator]();
    try {
      for (;;) {
        let frame: IteratorResult<SequencedEvent, unknown>;
        // Only reading can fail for the network's reasons; what we do with a frame is tried apart,
        // so that a defect of ours or of a listener is never taken for a lost connection.
        try {
          frame = await frames.next();
        } catch (error) {
          if (signal.aborted) return 'aborted';
          if (!(error instanceof AgentCoreError)) return 'dropped';
          if (error.code !== 'rejected') return fail(error);
          if (!first) return 'dropped';
          dispatch({ type: 'local.rejected', error: { code: error.code, message: error.message } });
          return 'refused';
        }
        if (signal.aborted) return 'aborted';
        if (frame.done) break;
        let next: Thread;
        try {
          next = applyFrame(thread, frame.value);
        } catch (error) {
          if (!(error instanceof AgentCoreError)) throw error;
          // A frame was lost on the way: the log serves everything after the last frame applied.
          if (error.code === 'sequence_gap') return 'dropped';
          return fail(error);
        }
        set(next);
        // The run has ended: what the stream still carries (a `[DONE]` marker, a late frame) belongs to no run.
        if (!awaited()) break;
      }
    } finally {
      // Whatever ended the reading, the connection is given back.
      await Promise.resolve()
        .then(() => frames.return?.(undefined))
        .catch(() => undefined);
    }
    // A 200 proves nothing: only a terminal event closes a run.
    return awaited() ? 'dropped' : 'closed';
  }

  /**
   * The request to send again when nothing of the run has arrived: it may never
   * have reached the server, and the same run id makes it the same run there.
   * Built from the thread when this page did not send it (a restored thread
   * whose message was never delivered).
   */
  function unstarted(): RunInput | undefined {
    const { runId, active } = thread.run;
    if (runId === undefined || active || thread.lastSeq > 0) return undefined;
    return request?.runId === runId ? request : input(runId, {});
  }

  /** Reads a run to its end, resuming from the log each time the connection is lost. Never starts a run twice. */
  function drive(start: (signal: AbortSignal) => AsyncIterable<SequencedEvent>, startIsRun: boolean): Promise<void> {
    const abort = new AbortController();
    connection = abort;
    const work = (async () => {
      let outcome = await consume(() => start(abort.signal), abort.signal, startIsRun);
      for (let attempt = 0; outcome === 'dropped'; attempt++) {
        const runId = thread.run.runId;
        if (attempt >= policy.attempts || runId === undefined) {
          dispatch({ type: 'local.truncated' });
          break;
        }
        dispatch({ type: 'local.reconnecting' });
        const before = thread.lastSeq;
        try {
          await clock.sleep(policy.delayMs * 2 ** attempt, abort.signal);
        } catch {
          break;
        }
        const again = unstarted();
        outcome = await consume(() => (again ? transport.run(again, abort.signal) : transport.resume(threadId, runId, thread.lastSeq, abort.signal)), abort.signal, again !== undefined);
        // A resume that brought frames was a working connection: the next loss starts counting again.
        if (thread.lastSeq > before) attempt = -1;
      }
    })().finally(() => {
      if (connection === abort) connection = undefined;
      if (running === work) running = undefined;
    });
    running = work;
    return work;
  }

  function input(runId: string, extra: Partial<RunInput>): RunInput {
    return { threadId, runId, protocolVersion: '1.0', state: thread.agentState, messages: toRunMessages(thread), tools: [], context: [], ...extra };
  }
  function post(sent: RunInput): Promise<void> {
    request = sent;
    return drive((signal) => transport.run(sent, signal), true);
  }
  const startRun = (runId: string, extra: Partial<RunInput> = {}) => post(input(runId, extra));

  return {
    getSnapshot: () => thread,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async send(message) {
      if (busy() || thread.run.status === 'awaiting-input') throw new AgentCoreError('busy', 'a run is going or waits for an answer');
      const files = message.attachments ?? [];
      if (message.text.trim() === '' && files.length === 0) throw new AgentCoreError('not_applicable', 'there is nothing to send');
      const runId = newId();
      dispatch({ type: 'local.send', runId, message: { id: newId(), text: message.text, files }, at: clock.now() });
      return startRun(runId, { ...(message.context ? { context: message.context } : {}), ...(message.forwardedProps === undefined ? {} : { forwardedProps: message.forwardedProps }) });
    },

    async stop() {
      const runId = thread.run.runId;
      // A run may be going on the server: one being read or asked for, or one whose stream was lost.
      if (runId === undefined || !(connection || thread.run.active)) return;
      // Closing the connection would not stop the run: the server must be told, again until it hears.
      for (let attempt = 0; ; attempt++) {
        try {
          await transport.cancel(threadId, runId);
          break;
        } catch (error) {
          // Nothing here says the run stopped: it goes on as it is, and the caller learns why.
          if (attempt >= policy.attempts) throw error;
          await clock.sleep(policy.delayMs * 2 ** attempt);
        }
      }
      // Only the stream's cancelled outcome says the run really stopped: read it, from the log when no one is reading.
      await (running ?? drive((signal) => transport.resume(threadId, runId, thread.lastSeq, signal), false));
    },

    async retry() {
      if (busy() || thread.run.status !== 'error') throw new AgentCoreError('not_applicable', 'there is no failure to retry');
      const runId = thread.run.runId;
      const again = thread.run.end === 'truncated' ? unstarted() : undefined;
      if (again) {
        // Nothing of the run ever arrived: the same request again, which the server takes as the same run.
        dispatch({ type: 'local.reconnecting' });
        return post(again);
      }
      if (thread.run.end === 'truncated' && runId !== undefined) {
        // The run may have gone on without us: read its log, never ask the model again.
        dispatch({ type: 'local.reconnecting' });
        return drive((signal) => transport.resume(threadId, runId, thread.lastSeq, signal), false);
      }
      const next = newId();
      dispatch({ type: 'local.retry', runId: next });
      return startRun(next);
    },

    async respond(answers) {
      if (busy() || thread.run.status !== 'awaiting-input') throw new AgentCoreError('not_applicable', 'no interrupt is open');
      for (const interrupt of thread.run.interrupts) {
        const answer = answers.find((entry) => entry.interruptId === interrupt.id);
        // Leaving one out is not abandoning it: every interrupt is answered or explicitly cancelled.
        if (!answer) throw new AgentCoreError('resume_incomplete', 'an open interrupt has no answer');
        // A date this client cannot read is left to the server, which checks expiry whatever is sent.
        const expired = interrupt.expiresAt !== undefined && Date.parse(interrupt.expiresAt) <= clock.now();
        if (expired && answer.status === 'resolved') throw new AgentCoreError('interrupt_expired', 'an expired interrupt can only be cancelled');
      }
      const resume = answers.filter((entry) => thread.run.interrupts.some((interrupt) => interrupt.id === entry.interruptId));
      const runId = newId();
      dispatch({ type: 'local.respond', runId, answers: resume });
      return startRun(runId, { resume });
    },

    async attach() {
      if (busy() || !transport.activeRun) return;
      const active = await transport.activeRun(threadId);
      if (!active || busy()) return;
      dispatch({ type: 'local.attach', runId: active.runId });
      await drive((signal) => transport.resume(threadId, active.runId, thread.lastSeq, signal), false);
    },

    dispose() {
      connection?.abort();
      connection = undefined;
      listeners.clear();
    },
  };
}
