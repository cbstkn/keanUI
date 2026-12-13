// The whole behaviour of a thread as one pure function: the state before, one
// event or local action, the state after. Nothing here reads a clock, touches
// the network or keeps anything between calls, which is what makes a recorded
// stream a test, a resume a replay, and both frameworks' components agree.
import { approves } from './approval.ts';
import { expand } from './chunks.ts';
import { AgentCoreError, clip, EXTENSION_NAMESPACE } from './errors.ts';
import { applyPatch } from './patch.ts';
import { toUtf16Range } from './text.ts';
import { own } from './thread.ts';
import type { Citation, EndReason, FilePart, Grounding, Message, Part, RunError, RunStatus, Source, Thread, ToolPart, ToolState, Warning, WarningCode } from './thread.ts';
import type { AgentEvent, Content, EventOf, Json, JsonObject, PatchOperation, ResumeEntry, WireMessage } from './wire.ts';

/** What the application did or learned, as opposed to what the server sent. */
export type LocalAction =
  /** The user sent a message: show it at once, and expect run `runId`. */
  | { readonly type: 'local.send'; readonly runId: string; readonly message: { readonly id: string; readonly text: string; readonly files?: readonly FilePart[] }; readonly at?: number }
  /** Ask again after a failure: the next answer grows from the last user message, as a new branch. */
  | { readonly type: 'local.retry'; readonly runId: string }
  /** The user answered every open interrupt. */
  | { readonly type: 'local.respond'; readonly runId: string; readonly answers: readonly ResumeEntry[] }
  /** A run found on the server is about to be read from its log. */
  | { readonly type: 'local.attach'; readonly runId: string }
  /** The connection dropped and is being re-established. */
  | { readonly type: 'local.reconnecting' }
  /** The server refused the request: no run started. */
  | { readonly type: 'local.rejected'; readonly error: RunError }
  /** The stream broke the protocol: the run is treated as failed. */
  | { readonly type: 'local.failed'; readonly error: RunError }
  /** The stream ended without a terminal event and could not be resumed. */
  | { readonly type: 'local.truncated' }
  /** The run was stopped here, with no word from the server. */
  | { readonly type: 'local.stopped' }
  | { readonly type: 'local.warning'; readonly warning: Warning };

type Draft = { -readonly [Key in keyof Thread]: Thread[Key] };

const MAX_WARNINGS = 100;
const IDLE_RUN = { interrupts: [], open: [], chunks: {} } as const;
const isObject = (value: unknown): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value);
/** `{ key: value }`, or nothing when the value is absent: optional fields are left out, never undefined. */
const given = <K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> => (value === undefined ? {} : ({ [key]: value } as Record<K, V>));
function omit<T extends object, K extends keyof T>(value: T, ...keys: K[]): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !(keys as PropertyKey[]).includes(key))) as Omit<T, K>;
}
function parseArgs(text: string): { args?: Json } {
  try {
    return { args: JSON.parse(text) as Json };
  } catch {
    // Arguments are model output: text that does not parse is shown as text and is nobody's crash.
    return {};
  }
}

function setMessage(t: Draft, message: Message): void {
  t.messages = { ...t.messages, [message.id]: message };
}
function warn(t: Draft, code: WarningCode, detail: string, seq: number | undefined): void {
  t.warnings = [...t.warnings, { code, detail: clip(detail), ...given('seq', seq) }].slice(-MAX_WARNINGS);
}

const messageAt = (t: Draft, id: string | null) => (id === null ? undefined : own(t.messages, id));

/**
 * The messages the run is writing, newest first: back from the head to the
 * last message a person wrote. Ids from the stream are looked up here only, so
 * a run never reaches into an earlier turn or into the user's own words.
 */
function current(t: Draft): Message[] {
  const turn: Message[] = [];
  for (let message = messageAt(t, t.head); message && (message.role === 'assistant' || message.untrusted); message = messageAt(t, message.parentId)) turn.push(message);
  return turn;
}

function locate(t: Draft, type: Part['type'], id: string, everywhere = false): { message: Message; index: number } | undefined {
  for (const message of everywhere ? Object.values(t.messages) : current(t)) {
    const index = message.parts.findIndex((part) => part.type === type && part.id === id);
    if (index >= 0) return { message, index };
  }
  return undefined;
}
/** Replaces one part of the current turn (or of any message, `everywhere`); false when there is no such part. */
function update<T extends Part['type']>(t: Draft, type: T, id: string, change: (part: Extract<Part, { type: T }>) => Part, everywhere = false): boolean {
  const found = locate(t, type, id, everywhere);
  if (!found) return false;
  const parts = [...found.message.parts];
  parts[found.index] = change(parts[found.index] as Extract<Part, { type: T }>);
  setMessage(t, { ...found.message, parts });
  return true;
}

/** The assistant message the run is writing: the head when it is one, else a new one under the head. */
/** An id no message has yet: the one asked for, or it followed by `+` until it is free. */
function freeId(t: Draft, id: string): string {
  while (own(t.messages, id)) id += '+';
  return id;
}
function turn(t: Draft, timestamp: number | undefined): Message {
  const head = messageAt(t, t.head);
  if (head?.role === 'assistant') return head;
  const id = freeId(t, `turn:${t.run.runId}`);
  const message: Message = { id, role: 'assistant', parentId: t.head, parts: [], ...given('runId', t.run.runId), ...given('createdAt', timestamp) };
  t.head = id;
  return message;
}
function append(t: Draft, part: Part, timestamp?: number): void {
  // New content reopens a turn that an earlier run had ended.
  const message = omit(turn(t, timestamp), 'end', 'error');
  setMessage(t, { ...message, parts: [...message.parts, part] });
}

function remove(t: Draft, id: string): void {
  const gone = t.messages[id] as Message;
  t.messages = Object.fromEntries(
    Object.values(t.messages)
      .filter((message) => message !== gone)
      .map((message) => [message.id, message.parentId === id ? { ...message, parentId: gone.parentId } : message]),
  );
  if (t.head === id) t.head = gone.parentId;
}

/** Ends whatever the run left open, and the calls that were still running, in the given state. */
function settle(t: Draft, toolState: ToolState): void {
  for (const key of t.run.open) {
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'text' || kind === 'reasoning') update(t, kind, id, (part) => ({ ...part, streaming: false }));
    else if (kind === 'tool') update(t, 'tool', id, (part) => ({ ...part, state: toolState }));
  }
  const head = t.head === null ? undefined : own(t.messages, t.head);
  if (head?.parts.some((part) => part.type === 'tool' && part.state === 'running')) {
    setMessage(t, { ...head, parts: head.parts.map((part) => (part.type === 'tool' && part.state === 'running' ? { ...part, state: toolState } : part)) });
  }
}

/** Closes the run on the wire and says how it ended, on the run and on the message it was writing. */
function finish(t: Draft, status: RunStatus, end: EndReason, error?: RunError): void {
  t.run = { ...omit(t.run, 'error'), status, active: false, end, open: [], chunks: {}, ...given('error', error) };
  const head = t.head === null ? undefined : own(t.messages, t.head);
  if (head?.role === 'assistant') setMessage(t, { ...omit(head, 'error'), end, ...given('error', error) });
}
function fail(t: Draft, error: RunError): void {
  settle(t, 'failed');
  finish(t, 'error', 'error', error);
  t.run = { ...t.run, interrupts: [] };
}
function begin(t: Draft, status: RunStatus, runId: string): void {
  t.run = { ...IDLE_RUN, status, active: status === 'streaming', runId };
  t.suggestions = [];
}

/**
 * Applies the answers a continuing run echoes to the open interrupts. A call
 * runs only when its answer approves exactly what the confirmation showed;
 * anything else denies it, proposed arguments included (the server proposes
 * them as a new call). Only the echo resolves: an answer given here is a
 * request the server may refuse, and an interrupt the echo leaves out keeps
 * its call waiting.
 */
function resolve(t: Draft, answers: readonly ResumeEntry[]): void {
  for (const interrupt of t.run.interrupts) {
    const answer = answers.find((entry) => entry.interruptId === interrupt.id);
    if (interrupt.toolCallId === undefined || !answer) continue;
    const state = approves(answer, interrupt) ? 'running' : 'denied';
    update(t, 'tool', interrupt.toolCallId, (part) => ({ ...part, state }));
  }
}
/** An answer that did not start the run it asked for: the interrupts are still open, and say why. */
function unanswered(t: Draft, error: RunError): void {
  t.run = { ...omit(t.run, 'answers'), status: 'awaiting-input', active: false, end: 'interrupted', error };
}
/** The server refused the run before it started: the question is kept, marked, so the user can send it again. */
function refused(t: Draft, error: RunError): void {
  if (t.run.answers) return unanswered(t, error);
  const head = messageAt(t, t.head);
  t.run = { ...t.run, status: 'error', active: false, end: 'error', error };
  if (head?.pending) setMessage(t, { ...omit(head, 'pending'), error });
}

/** The words of a message, whatever else it holds. */
const words = (parts: readonly Part[]) => JSON.stringify(parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])));

function contentParts(id: string, content: Content): Part[] {
  if (typeof content === 'string') return [{ type: 'text', id, text: content, streaming: false, citations: [] }];
  let named = false;
  return content.map((part, index): Part => {
    // The first text part without an id of its own takes the message's, as a message sent from here does.
    const partId = part.id ?? (part.type === 'text' && !named ? id : `${id}:${index}`);
    if (part.type !== 'text') return { type: 'file', id: partId, kind: part.type, source: part.source };
    named = true;
    return { type: 'text', id: partId, text: part.text, streaming: false, citations: [] };
  });
}

/**
 * Folds wire messages into the thread. With `complete`, the list is the
 * producer's whole conversation (MESSAGES_SNAPSHOT): what it holds replaces
 * ours in place, what is new is appended, what is absent is dropped, except
 * material no producer tracks. Without it (the input a run echoes), only user
 * and system messages we have not seen are added.
 */
function merge(t: Draft, wire: readonly WireMessage[], complete: boolean, seq: number | undefined): void {
  const kept = new Set<string>();
  const roles = new Set<string>(wire.map((message) => message.role));
  // A snapshot restates the whole conversation: what it names may be anywhere in the thread.
  const everywhere = true;
  for (const message of wire) {
    if (message.role === 'user' || message.role === 'system' || message.role === 'developer') {
      kept.add(`message:${message.id}`);
      const existing = own(t.messages, message.id);
      const parts = contentParts(message.id, message.content);
      // The echo repeats what the server was sent. Words a snapshot brings or changes are the producer's, not the user's.
      const untrusted = complete && (!existing || words(parts) !== words(existing.parts)) ? { untrusted: true as const } : {};
      if (existing) setMessage(t, { ...omit(existing, 'pending'), ...(complete ? { parts } : {}), ...untrusted });
      else {
        setMessage(t, { id: message.id, role: message.role === 'user' ? 'user' : 'system', parentId: t.head, parts, ...given('name', message.name), ...untrusted });
        t.head = message.id;
      }
    } else if (!complete) continue;
    else if (message.role === 'assistant') {
      const { content, id } = message;
      if (content !== undefined) {
        kept.add(`text:${id}`);
        const secret = given('encryptedValue', message.encryptedValue);
        const known = update(t, 'text', id, (part) => ({ ...omit(part, 'encryptedValue', ...(part.text === content ? [] : (['grounding'] as const))), text: content, citations: part.text === content ? part.citations : [], ...secret }), everywhere);
        if (!known) append(t, { type: 'text', id, text: content, streaming: false, citations: [], ...secret, ...given('subagentRunId', message.subagentRunId) });
      }
      for (const call of message.toolCalls ?? []) {
        kept.add(`tool:${call.id}`);
        const stated = { name: call.function.name, argsText: call.function.arguments, ...parseArgs(call.function.arguments), parentMessageId: id };
        if (!update(t, 'tool', call.id, (part) => ({ ...omit(part, 'args'), ...stated }), everywhere)) append(t, { type: 'tool', id: call.id, state: 'running', ...stated });
      }
    } else if (message.role === 'tool') {
      const answered = update(
        t,
        'tool',
        message.toolCallId,
        (part) => ({
          ...omit(part, 'error'),
          result: message.content,
          resultMessageId: message.id,
          state: message.error !== undefined ? 'failed' : part.state === 'denied' || part.state === 'failed' ? part.state : 'done',
          ...given('error', message.error),
        }),
        everywhere,
      );
      if (!answered) warn(t, 'unknown_entity', message.toolCallId, seq);
    } else if (message.role === 'reasoning') {
      kept.add(`reasoning:${message.id}`);
      const secret = given('encryptedValue', message.encryptedValue);
      if (!update(t, 'reasoning', message.id, (part) => ({ ...omit(part, 'encryptedValue'), text: message.content, ...secret }), everywhere)) {
        append(t, { type: 'reasoning', id: message.id, text: message.content, streaming: false, ...secret });
      }
    } else {
      kept.add(`activity:${message.id}`);
      const stated = { activityType: message.activityType, content: message.content };
      if (!update(t, 'activity', message.id, (part) => ({ ...part, ...stated }), everywhere)) append(t, { type: 'activity', id: message.id, ...stated });
    }
  }
  if (!complete) return;
  for (const id of Object.keys(t.messages)) {
    // Read afresh each time: dropping one message re-parents those after it.
    const message = t.messages[id] as Message;
    if (message.role !== 'assistant') {
      // A message the user has just sent is ours until the server has seen it.
      if (!kept.has(`message:${message.id}`) && !message.pending) remove(t, message.id);
      continue;
    }
    const parts = message.parts.filter((part) => {
      if (part.type === 'data' || part.type === 'file') return true;
      // Activity and reasoning never travel back to most producers: a snapshot that carries none says nothing about them.
      if ((part.type === 'activity' || part.type === 'reasoning') && !roles.has(part.type)) return true;
      return kept.has(`${part.type}:${part.id}`);
    });
    if (parts.length === message.parts.length) continue;
    if (parts.length > 0) setMessage(t, { ...message, parts });
    else remove(t, message.id);
  }
}

function custom(t: Draft, event: EventOf<'CUSTOM'>, seq: number | undefined): void {
  const prefix = `${EXTENSION_NAMESPACE}.`;
  if (!event.name.startsWith(prefix)) {
    // An application's own event: kept as a data part of the message being written, the latest value per name.
    const part: Part = { type: 'data', id: `data:${event.name}`, name: event.name, value: event.value };
    if (!update(t, 'data', part.id, () => part)) append(t, part, event.timestamp);
    return;
  }
  // The decoder has checked the value against the extension's schema.
  const name = event.name.slice(prefix.length);
  if (name === 'source') {
    const source = event.value as unknown as Source;
    t.sources = { ...t.sources, [source.id]: source };
  } else if (name === 'suggestions') {
    t.suggestions = (event.value as { items: string[] }).items;
  } else if (name === 'citation') {
    const value = event.value as unknown as Citation & { messageId: string };
    const text = locate(t, 'text', value.messageId);
    if (!text) return warn(t, 'unknown_message', value.messageId, seq);
    if (!Object.hasOwn(t.sources, value.sourceId)) return warn(t, 'unknown_source', value.sourceId, seq);
    update(t, 'text', value.messageId, (part) => {
      const range = toUtf16Range(part.text, value.start, value.end);
      if (!range) {
        warn(t, 'citation_out_of_range', value.messageId, seq);
        return part;
      }
      const citation: Citation = { sourceId: value.sourceId, start: range[0], end: range[1], ...given('locator', value.locator), ...given('quote', value.quote) };
      return { ...part, citations: [...part.citations, citation] };
    });
  } else {
    const { messageId, claims, ...rest } = event.value as unknown as Grounding & { messageId: string };
    const known = update(t, 'text', messageId, (part) => {
      const ranges = claims?.flatMap((claim) => {
        const range = toUtf16Range(part.text, claim.start, claim.end);
        if (!range) warn(t, 'citation_out_of_range', messageId, seq);
        return range ? [{ start: range[0], end: range[1] }] : [];
      });
      return { ...part, grounding: { ...rest, ...given('claims', ranges) } };
    });
    if (!known) warn(t, 'unknown_message', messageId, seq);
  }
}

function patch<T extends Json>(t: Draft, event: AgentEvent, document: T, operations: readonly PatchOperation[], seq: number | undefined): Json | undefined {
  const result = applyPatch(document, operations);
  if (result.ok) return result.value;
  // The producer and this thread may now disagree; its next snapshot repairs that.
  warn(t, 'patch_failed', `${event.type}/${result.failedAt}`, seq);
  return undefined;
}

function apply(t: Draft, event: AgentEvent, seq: number | undefined): void {
  const violation = (what: string) => new AgentCoreError('sequence_violation', `${event.type}: ${what}`);
  const isOpen = (key: string) => t.run.open.includes(key);
  const open = (key: string) => {
    if (isOpen(key)) throw violation('already open');
    t.run = { ...t.run, open: [...t.run.open, key] };
  };
  const close = (key: string) => {
    if (!isOpen(key)) throw violation('not open');
    t.run = { ...t.run, open: t.run.open.filter((other) => other !== key) };
  };
  const expectOpen = (key: string) => {
    if (!isOpen(key)) throw violation('not open');
  };
  const owned = given('subagentRunId', 'subagentRunId' in event ? event.subagentRunId : undefined);

  if (event.type === 'RUN_STARTED') {
    if (t.run.active) throw violation('a run is already open');
    if (event.threadId !== t.id) throw violation('a run of another thread');
    // A run that does not say how the interrupts were answered moves no waiting call.
    if (event.input?.resume) resolve(t, event.input.resume);
    begin(t, 'streaming', event.runId);
    if (event.input?.state !== undefined) t.agentState = event.input.state;
    // The server has the message now, whether or not it echoes it.
    for (const message of Object.values(t.messages)) if (message.pending) setMessage(t, omit(message, 'pending'));
    if (event.input) merge(t, event.input.messages, false, seq);
    return;
  }
  if (event.type === 'RUN_ERROR') {
    const error = { message: event.message, ...given('code', event.code) };
    if (t.run.active) return fail(t, error);
    // Before its run started, an error is a refusal; after a run ended, it does not rewrite how.
    return t.run.end === undefined ? refused(t, error) : warn(t, 'out_of_place', event.type, seq);
  }
  if (!t.run.active) throw violation('no run is open');

  switch (event.type) {
    case 'RUN_FINISHED': {
      if (event.runId !== t.run.runId || event.threadId !== t.id) throw violation('the end of another run');
      if (t.run.open.length > 0) throw violation('the run left something open');
      const outcome = event.outcome ?? { type: 'success' };
      if (outcome.type === 'interrupt') {
        for (const interrupt of outcome.interrupts) {
          const id = interrupt.toolCallId;
          if (id === undefined) continue;
          // Only a call that waits for its result, or still for a decision, can wait for one; a finished call keeps how it ended.
          const found = locate(t, 'tool', id);
          const state = found && (found.message.parts[found.index] as ToolPart).state;
          if (state === 'running' || state === 'awaiting-approval') update(t, 'tool', id, (part) => ({ ...part, state: 'awaiting-approval' }));
          else warn(t, state ? 'out_of_place' : 'unknown_entity', id, seq);
        }
        finish(t, 'awaiting-input', 'interrupted');
        t.run = { ...t.run, interrupts: outcome.interrupts };
      } else if (outcome.type === 'cancelled') {
        settle(t, 'cancelled');
        finish(t, 'idle', 'stopped');
      } else if (outcome.type === 'success') finish(t, 'idle', 'complete');
      // A newer producer's way of ending: whatever it means, it is not shown as a success.
      else finish(t, 'error', 'error', { code: 'unknown_outcome', message: 'The run ended in a way this version does not know.' });
      if (event.usage) t.run = { ...t.run, usage: event.usage };
      return;
    }
    case 'STEP_STARTED':
      return open(`step:${event.stepName}`);
    case 'STEP_FINISHED':
      return close(`step:${event.stepName}`);
    case 'REASONING_START':
      return open(`span:${event.messageId}`);
    case 'REASONING_END':
      return close(`span:${event.messageId}`);

    case 'TEXT_MESSAGE_START': {
      const { messageId: id, role = 'assistant' } = event;
      open(`text:${id}`);
      // A closed message may be reopened: what follows appends to it.
      if (update(t, 'text', id, (part) => ({ ...part, streaming: true }))) return;
      const part: Part = { type: 'text', id, text: '', streaming: true, citations: [], ...owned };
      if (role === 'assistant') return append(t, part, event.timestamp);
      // The run speaks in another's name: shown as it says, never sent back as that role, never over a message already there.
      const message = freeId(t, id);
      setMessage(t, { id: message, role: role === 'user' ? 'user' : 'system', parentId: t.head, parts: [part], ...given('name', event.name), ...given('createdAt', event.timestamp), untrusted: true });
      t.head = message;
      return;
    }
    case 'TEXT_MESSAGE_CONTENT':
      expectOpen(`text:${event.messageId}`);
      update(t, 'text', event.messageId, (part) => ({ ...part, text: part.text + event.delta }));
      return;
    case 'TEXT_MESSAGE_END':
      close(`text:${event.messageId}`);
      update(t, 'text', event.messageId, (part) => ({ ...part, streaming: false }));
      return;

    case 'REASONING_MESSAGE_START': {
      const id = event.messageId;
      open(`reasoning:${id}`);
      if (update(t, 'reasoning', id, (part) => ({ ...part, streaming: true }))) return;
      return append(t, { type: 'reasoning', id, text: '', streaming: true, ...given('startedAt', event.timestamp), ...owned }, event.timestamp);
    }
    case 'REASONING_MESSAGE_CONTENT':
      expectOpen(`reasoning:${event.messageId}`);
      update(t, 'reasoning', event.messageId, (part) => ({ ...part, text: part.text + event.delta }));
      return;
    case 'REASONING_MESSAGE_END':
      close(`reasoning:${event.messageId}`);
      update(t, 'reasoning', event.messageId, (part) => ({ ...part, streaming: false, ...given('endedAt', event.timestamp) }));
      return;
    case 'REASONING_ENCRYPTED_VALUE': {
      const secret = { encryptedValue: event.encryptedValue };
      const stored =
        event.subtype === 'tool-call'
          ? update(t, 'tool', event.entityId, (part) => ({ ...part, ...secret }))
          : update(t, 'reasoning', event.entityId, (part) => ({ ...part, ...secret })) || update(t, 'text', event.entityId, (part) => ({ ...part, ...secret }));
      if (!stored) warn(t, 'unknown_entity', event.entityId, seq);
      return;
    }

    case 'TOOL_CALL_START': {
      const id = event.toolCallId;
      open(`tool:${id}`);
      if (update(t, 'tool', id, (part) => ({ ...part, state: 'preparing' }))) return;
      return append(t, { type: 'tool', id, name: event.toolCallName, argsText: '', state: 'preparing', ...given('parentMessageId', event.parentMessageId), ...owned }, event.timestamp);
    }
    case 'TOOL_CALL_ARGS':
      expectOpen(`tool:${event.toolCallId}`);
      update(t, 'tool', event.toolCallId, (part) => ({ ...part, argsText: part.argsText + event.delta }));
      return;
    case 'TOOL_CALL_END':
      close(`tool:${event.toolCallId}`);
      // Closing says the text is complete, not that it is valid; a result that came first keeps its state.
      update(t, 'tool', event.toolCallId, (part): ToolPart => ({ ...omit(part, 'args'), ...parseArgs(part.argsText), state: part.state === 'preparing' ? 'running' : part.state }));
      return;
    case 'TOOL_CALL_RESULT': {
      const ours = event.metadata?.[EXTENSION_NAMESPACE];
      const outcome = isObject(ours) ? ours['toolOutcome'] : undefined;
      const state: ToolState = outcome === 'failed' || outcome === 'denied' ? outcome : 'done';
      // A call refused here stays refused: a result without our metadata does not say it ran.
      if (!update(t, 'tool', event.toolCallId, (part) => ({ ...part, state: part.state === 'denied' ? 'denied' : state, result: event.content, resultMessageId: event.messageId }))) {
        warn(t, 'unknown_entity', event.toolCallId, seq);
      }
      return;
    }

    case 'STATE_SNAPSHOT':
      t.agentState = event.snapshot;
      return;
    case 'STATE_DELTA': {
      const next = patch(t, event, t.agentState, event.delta, seq);
      if (next !== undefined) t.agentState = next;
      return;
    }
    case 'MESSAGES_SNAPSHOT':
      return merge(t, event.messages, true, seq);
    case 'ACTIVITY_SNAPSHOT': {
      const { messageId: id, activityType, content } = event;
      // A snapshot that replaces re-mints the activity, owner included; `replace: false` leaves what is there.
      const known = update(t, 'activity', id, (part) => (event.replace === false ? part : { type: 'activity', id, activityType, content, ...owned }));
      if (!known) append(t, { type: 'activity', id, activityType, content, ...owned }, event.timestamp);
      return;
    }
    case 'ACTIVITY_DELTA': {
      const found = locate(t, 'activity', event.messageId);
      if (!found) return warn(t, 'unknown_activity', event.messageId, seq);
      const content = patch(t, event, (found.message.parts[found.index] as Extract<Part, { type: 'activity' }>).content, event.patch, seq);
      // An activity's content is an object by schema; a patch that would make it anything else is not applied.
      if (isObject(content)) update(t, 'activity', event.messageId, (part) => ({ ...part, activityType: event.activityType, content }));
      else if (content !== undefined) warn(t, 'patch_failed', event.type, seq);
      return;
    }
    case 'CUSTOM':
      return custom(t, event, seq);
    case 'SUBAGENT_STARTED': {
      const subagentRunId = event.subagentRunId;
      if (event.parentToolCallId !== undefined) update(t, 'tool', event.parentToolCallId, (part) => ({ ...part, subagentRunId }));
      return;
    }
    default:
      // RAW, and a subagent's end: nothing a thread shows. Chunks never reach here: they were expanded.
      return;
  }
}

function local(t: Draft, action: LocalAction, seq: number | undefined): void {
  const restart = (status: RunStatus, runId: string) => {
    // Open interrupts outlive a new request: only the echo of a run that continues answers them.
    const { interrupts } = t.run;
    settle(t, 'cancelled');
    begin(t, status, runId);
    t.run = { ...t.run, interrupts };
    t.lastSeq = 0;
  };
  switch (action.type) {
    case 'local.send': {
      const { id, text, files = [] } = action.message;
      restart('submitted', action.runId);
      setMessage(t, { id, role: 'user', parentId: t.head, parts: [{ type: 'text', id, text, streaming: false, citations: [] }, ...files], ...given('createdAt', action.at), pending: true });
      t.head = id;
      return;
    }
    case 'local.retry': {
      const head = t.head === null ? undefined : own(t.messages, t.head);
      restart('submitted', action.runId);
      // The failed answer stays in the tree; the new one grows beside it.
      if (head?.role === 'assistant') t.head = head.parentId;
      const asked = t.head === null ? undefined : own(t.messages, t.head);
      if (asked?.error) setMessage(t, omit(asked, 'error'));
      return;
    }
    case 'local.respond':
      // Recorded, not applied: the run that continues says how the server took each answer.
      t.run = { ...IDLE_RUN, status: 'submitted', active: false, runId: action.runId, interrupts: t.run.interrupts, answers: action.answers };
      t.lastSeq = 0;
      return;
    case 'local.attach':
      if (action.runId !== t.run.runId) restart('reconnecting', action.runId);
      else t.run = { ...t.run, status: 'reconnecting' };
      return;
    case 'local.reconnecting':
      t.run = { ...t.run, status: 'reconnecting' };
      return;
    case 'local.rejected':
      return refused(t, action.error);
    case 'local.failed':
      return fail(t, action.error);
    case 'local.truncated': {
      // Nothing is closed: the run may still be going, and a later resume continues it.
      const error: RunError = { code: 'truncated', message: 'The stream ended before the run did.' };
      if (t.run.answers && !t.run.active) return unanswered(t, error);
      const head = t.head === null ? undefined : own(t.messages, t.head);
      t.run = { ...t.run, status: 'error', end: 'truncated', error };
      if (head?.role === 'assistant') setMessage(t, { ...head, end: 'truncated' });
      return;
    }
    case 'local.stopped':
      settle(t, 'cancelled');
      return finish(t, 'idle', 'stopped');
    case 'local.warning':
      t.warnings = [...t.warnings, { ...action.warning, ...given('seq', seq ?? action.warning.seq) }].slice(-MAX_WARNINGS);
      return;
  }
}

interface Framed {
  readonly type?: unknown;
  readonly runId?: unknown;
}
/** A frame that opens another run, whose numbers start again from one. */
const opens = (thread: Thread, event: Framed) => event.type === 'RUN_STARTED' && event.runId !== thread.run.runId;

/**
 * Whether a frame was already applied: its sequence number is not past the
 * last one, and it does not open another run (whose numbers start again).
 */
export function isReplay(thread: Thread, seq: number, event: Framed): boolean {
  return seq <= thread.lastSeq && !opens(thread, event);
}

/**
 * Places a frame by its number before anything of it is read: `true` when it
 * was already applied, `false` when it is the next one, which is 1 for a frame
 * that opens another run. Throws `malformed_frame` when the number is not a
 * positive safe integer, and `sequence_gap` when frames before it are missing:
 * the reader must read again after `lastSeq`.
 */
export function placeFrame(thread: Thread, seq: number, event: Framed): boolean {
  if (!Number.isSafeInteger(seq) || seq < 1) throw new AgentCoreError('malformed_frame', 'frame/seq');
  if (isReplay(thread, seq, event)) return true;
  if (seq !== (opens(thread, event) ? 1 : thread.lastSeq + 1)) throw new AgentCoreError('sequence_gap', `frame ${seq} after ${thread.lastSeq}`);
  return false;
}

/**
 * The next state of a thread.
 *
 * Pure: the same thread and action always give the same result, and the thread
 * passed in is never changed. With `seq` (the frame's sequence number) a frame
 * that was already applied returns the same thread, so a replay is harmless.
 *
 * Throws `AgentCoreError` with code `sequence_violation` when the events break
 * the protocol's order, `sequence_gap` when a frame came before the one that
 * should come next, and `malformed_frame` when `seq` is not a positive safe
 * integer; the thread passed in is then still the state to keep.
 */
export function reduce(thread: Thread, action: AgentEvent | LocalAction, seq?: number): Thread {
  if (seq !== undefined && placeFrame(thread, seq, action)) return thread;
  const t: Draft = { ...thread };
  if (action.type.startsWith('local.')) local(t, action as LocalAction, seq);
  else {
    const expanded = expand(t.run.chunks, action as AgentEvent);
    for (const event of expanded.events) apply(t, event, seq);
    if (t.run.active && expanded.chunks !== t.run.chunks) t.run = { ...t.run, chunks: expanded.chunks };
    // A new frame of an open run means the connection is back, and a truncation is no longer how it ended.
    if (t.run.active && t.run.status !== 'streaming') {
      t.run = { ...omit(t.run, 'end', 'error'), status: 'streaming' };
      const head = messageAt(t, t.head);
      if (head?.end === 'truncated') setMessage(t, omit(head, 'end'));
    }
  }
  if (seq !== undefined) t.lastSeq = seq;
  return t;
}
