// What a client holds: a thread of messages made of typed parts. This is the
// shape of contracts/agent-stream/thread.schema.json; every value is plain
// JSON, so a thread can be compared with a golden file, stored and restored.
import type { ContentPart, Interrupt, Json, JsonObject, PartSource, ResumeEntry, TokenUsage } from './wire.ts';

export type Role = 'user' | 'assistant' | 'system';
export type RunStatus = 'idle' | 'submitted' | 'streaming' | 'reconnecting' | 'awaiting-input' | 'error';
export type EndReason = 'complete' | 'stopped' | 'interrupted' | 'error' | 'truncated';
export type ToolState = 'preparing' | 'awaiting-approval' | 'running' | 'done' | 'failed' | 'denied' | 'cancelled';

export interface RunError {
  readonly code?: string;
  readonly message: string;
}

export type Locator =
  | { readonly kind: 'text'; readonly start: number; readonly end: number }
  | { readonly kind: 'page'; readonly page: number; readonly box?: readonly number[]; readonly clause?: string; readonly start?: number; readonly end?: number }
  | { readonly kind: 'media'; readonly startMs: number; readonly endMs: number }
  | { readonly kind: 'message'; readonly messageId: string; readonly start: number; readonly end: number }
  | { readonly kind: 'table'; readonly sheet: string; readonly rowId: string; readonly column: number };

export interface Source {
  readonly id: string;
  readonly kind: 'document' | 'web' | 'record';
  readonly title: string;
  readonly uri: string;
  readonly origin?: string;
  readonly publishedAt?: string;
  readonly snippet?: string;
  readonly documentId?: string;
  readonly revisionId?: string;
}
/** A cited range of a text part. `start` and `end` index the part's text as a JavaScript string. */
export interface Citation {
  readonly sourceId: string;
  readonly start: number;
  readonly end: number;
  readonly locator?: Locator;
  readonly quote?: string;
}
export interface Grounding {
  readonly status: 'grounded' | 'partial' | 'conflicting' | 'unsupported' | 'insufficient';
  readonly claims?: readonly { readonly start: number; readonly end: number }[];
  readonly limitations?: readonly string[];
  readonly limitationCodes?: readonly string[];
  readonly explanationCode?: string;
}

export interface TextPart {
  readonly type: 'text';
  readonly id: string;
  readonly text: string;
  readonly streaming: boolean;
  readonly citations: readonly Citation[];
  readonly grounding?: Grounding;
  readonly encryptedValue?: string;
  readonly subagentRunId?: string;
}
export interface ReasoningPart {
  readonly type: 'reasoning';
  readonly id: string;
  readonly text: string;
  readonly streaming: boolean;
  readonly startedAt?: number;
  readonly endedAt?: number;
  /** Opaque: stored and sent back, never shown and never read. */
  readonly encryptedValue?: string;
  readonly subagentRunId?: string;
}
export interface ToolPart {
  readonly type: 'tool';
  readonly id: string;
  readonly name: string;
  readonly argsText: string;
  /** The arguments as JSON, once the call closed and only when they parse. For display: never act on them. */
  readonly args?: Json;
  readonly state: ToolState;
  readonly result?: string | readonly ContentPart[];
  readonly resultMessageId?: string;
  readonly error?: string;
  readonly parentMessageId?: string;
  readonly encryptedValue?: string;
  readonly subagentRunId?: string;
}
export interface FilePart {
  readonly type: 'file';
  readonly id: string;
  readonly kind: 'image' | 'audio' | 'video' | 'document';
  readonly source: PartSource;
  readonly name?: string;
}
export interface ActivityPart {
  readonly type: 'activity';
  readonly id: string;
  readonly activityType: string;
  readonly content: JsonObject;
  readonly subagentRunId?: string;
}
export interface DataPart {
  readonly type: 'data';
  readonly id: string;
  readonly name: string;
  readonly value: Json;
}
export type Part = TextPart | ReasoningPart | ToolPart | FilePart | ActivityPart | DataPart;

export interface Message {
  readonly id: string;
  readonly role: Role;
  readonly parentId: string | null;
  readonly parts: readonly Part[];
  readonly name?: string;
  readonly runId?: string;
  readonly createdAt?: number;
  readonly end?: EndReason;
  readonly error?: RunError;
  readonly pending?: true;
  /** A user or system message whose words came from the run (its own text events, or a snapshot that brought or changed them), not from the person: sent back as the assistant's words. */
  readonly untrusted?: true;
}

export interface ChunkStream {
  readonly kind: 'text' | 'reasoning' | 'tool';
  readonly id: string;
  readonly role?: string;
  readonly name?: string;
  readonly parentMessageId?: string;
}
export interface RunState {
  readonly status: RunStatus;
  /** A run is open on the wire: RUN_STARTED was applied and no terminal event since. */
  readonly active: boolean;
  readonly runId?: string;
  readonly end?: EndReason;
  readonly error?: RunError;
  readonly interrupts: readonly Interrupt[];
  /** The answers sent to the open interrupts, until the run that continues says how it took them. */
  readonly answers?: readonly ResumeEntry[];
  readonly usage?: readonly TokenUsage[];
  /** What the run opened and has not closed: `text:<id>`, `reasoning:<id>`, `tool:<id>`, `span:<id>`, `step:<name>`. */
  readonly open: readonly string[];
  readonly chunks: Readonly<Record<string, ChunkStream>>;
}

export type WarningCode =
  | 'unknown_event'
  | 'unknown_property'
  | 'unrecognised_value'
  | 'unknown_extension'
  | 'patch_failed'
  | 'unknown_activity'
  | 'unknown_entity'
  | 'unknown_message'
  | 'unknown_source'
  | 'citation_out_of_range'
  /** An event that does not fit where it came: an error after its run ended, an interrupt for a call that already ended. */
  | 'out_of_place';
/** Something the stream carried that this version dropped or could not apply. Never fatal. */
export interface Warning {
  readonly code: WarningCode;
  readonly detail?: string;
  readonly seq?: number;
}

export interface Thread {
  readonly id: string;
  /** Every message by id: a tree through `parentId`. */
  readonly messages: Readonly<Record<string, Message>>;
  /** The last message of the visible path. */
  readonly head: string | null;
  readonly sources: Readonly<Record<string, Source>>;
  readonly suggestions: readonly string[];
  readonly run: RunState;
  readonly agentState: Json;
  /** The sequence number of the last frame applied in the current run: what a resume asks after. */
  readonly lastSeq: number;
  readonly warnings: readonly Warning[];
}

export function emptyThread(id: string): Thread {
  return {
    id,
    messages: {},
    head: null,
    sources: {},
    suggestions: [],
    run: { status: 'idle', active: false, interrupts: [], open: [], chunks: {} },
    agentState: {},
    lastSeq: 0,
    warnings: [],
  };
}

/** A member of a record keyed by ids from the stream: `constructor` is an id like any other, not the function every object has. */
export function own<V>(record: Readonly<Record<string, V>>, key: string): V | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

/** The visible conversation, oldest first: the path from the root to the head. */
export function visiblePath(thread: Thread): readonly Message[] {
  const path: Message[] = [];
  for (let id = thread.head; id !== null; ) {
    const message = own(thread.messages, id);
    if (!message) break;
    path.unshift(message);
    id = message.parentId;
  }
  return path;
}

/** The step the run is in, for a status line; the newest when several are open. */
export function currentStep(thread: Thread): string | undefined {
  return thread.run.open.findLast((key) => key.startsWith('step:'))?.slice(5);
}
