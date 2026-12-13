// The AG-UI 1.0 events and messages as they travel, written from the pinned
// schema (contracts/agent-stream/ag-ui-1.0.schema.json). Types only: nothing
// in this file reaches the built package.

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type JsonObject = Readonly<Record<string, Json>>;

interface Base {
  readonly timestamp?: number;
  readonly rawEvent?: Json;
  readonly metadata?: JsonObject;
}
interface Attributed extends Base {
  readonly subagentRunId?: string;
}

export type TextRole = 'developer' | 'system' | 'assistant' | 'user';

export interface PartSource {
  readonly type: 'data' | 'url' | 'file';
  readonly value: string;
  readonly mimeType?: string;
  readonly provider?: string;
}
export type ContentPart =
  | { readonly type: 'text'; readonly id?: string; readonly text: string; readonly metadata?: Json }
  | {
      readonly type: 'image' | 'audio' | 'video' | 'document';
      readonly id?: string;
      readonly source: PartSource;
      readonly metadata?: Json;
    };
export type Content = string | readonly ContentPart[];

export interface WireToolCall {
  readonly id: string;
  readonly type: 'function';
  readonly function: { readonly name: string; readonly arguments: string };
  readonly encryptedValue?: string;
  readonly metadata?: JsonObject;
}
interface WireMessageBase {
  readonly id: string;
  readonly subagentRunId?: string;
  readonly metadata?: JsonObject;
}
export type WireMessage =
  | (WireMessageBase & { readonly role: 'developer'; readonly content: string; readonly name?: string; readonly encryptedValue?: string })
  | (WireMessageBase & { readonly role: 'system'; readonly content: string; readonly name?: string; readonly encryptedValue?: string })
  | (WireMessageBase & {
      readonly role: 'assistant';
      readonly content?: string;
      readonly toolCalls?: readonly WireToolCall[];
      readonly name?: string;
      readonly encryptedValue?: string;
    })
  | (WireMessageBase & {
      readonly role: 'user';
      readonly content: Content;
      readonly name?: string;
      readonly encryptedValue?: string;
    })
  | (WireMessageBase & {
      readonly role: 'tool';
      readonly content: Content;
      readonly toolCallId: string;
      readonly error?: string;
      readonly encryptedValue?: string;
    })
  | (WireMessageBase & { readonly role: 'activity'; readonly activityType: string; readonly content: JsonObject })
  | (WireMessageBase & { readonly role: 'reasoning'; readonly content: string; readonly encryptedValue?: string });

export interface PatchOperation {
  readonly op: 'add' | 'remove' | 'replace' | 'move' | 'copy' | 'test';
  readonly path: string;
  readonly from?: string;
  readonly value?: Json;
}

export interface Interrupt {
  readonly id: string;
  readonly reason: string;
  readonly message?: string;
  readonly toolCallId?: string;
  readonly responseSchema?: JsonObject;
  readonly expiresAt?: string;
  readonly metadata?: JsonObject;
  readonly subagentRunId?: string;
}
export interface ResumeEntry {
  readonly interruptId: string;
  readonly status: 'resolved' | 'cancelled';
  readonly payload?: Json;
  readonly metadata?: JsonObject;
}
export interface TokenUsage {
  readonly provider?: string;
  readonly model?: string;
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
  readonly reasoningTokens?: number;
  readonly cachedInputTokens?: number;
  readonly cacheWriteInputTokens?: number;
}
export type RunOutcome =
  | { readonly type: 'success'; readonly pendingToolCallIds?: readonly string[] }
  | { readonly type: 'interrupt'; readonly interrupts: readonly Interrupt[] }
  | { readonly type: 'cancelled' }
  /** Not on the wire: what the decoder makes of an outcome of a kind this version does not know. */
  | { readonly type: 'unknown' };

export interface RunInput {
  readonly threadId: string;
  readonly runId: string;
  readonly protocolVersion?: string;
  readonly parentRunId?: string;
  readonly state?: Json;
  readonly messages: readonly WireMessage[];
  readonly tools?: readonly { readonly name: string; readonly description: string; readonly parameters?: Json }[];
  readonly context?: readonly { readonly description: string; readonly value: string }[];
  readonly forwardedProps?: Json;
  readonly resume?: readonly ResumeEntry[];
}

type E<T extends string, Fields = object, B = Attributed> = B & { readonly type: T } & Readonly<Fields>;
interface Id {
  messageId: string;
}
interface Call {
  toolCallId: string;
}

/** One event of the protocol, after the decoder has checked it. */
export type AgentEvent =
  | E<'RUN_STARTED', { threadId: string; runId: string; protocolVersion?: string; parentRunId?: string; input?: RunInput }, Base>
  | E<'RUN_FINISHED', { threadId: string; runId: string; result?: Json; outcome?: RunOutcome; usage?: readonly TokenUsage[] }, Base>
  | E<'RUN_ERROR', { message: string; code?: string; usage?: readonly TokenUsage[] }, Base>
  | E<'STEP_STARTED' | 'STEP_FINISHED', { stepName: string }>
  | E<'TEXT_MESSAGE_START', Id & { role?: TextRole; name?: string }>
  | E<'TEXT_MESSAGE_CONTENT', Id & { delta: string }>
  | E<'TEXT_MESSAGE_END', Id>
  | E<'TEXT_MESSAGE_CHUNK', Partial<Id> & { role?: TextRole; name?: string; delta?: string }>
  | E<'TOOL_CALL_START', Call & { toolCallName: string; parentMessageId?: string }>
  | E<'TOOL_CALL_ARGS', Call & { delta: string }>
  | E<'TOOL_CALL_END', Call>
  | E<'TOOL_CALL_CHUNK', Partial<Call> & { toolCallName?: string; parentMessageId?: string; delta?: string }>
  | E<'TOOL_CALL_RESULT', Id & Call & { content: Content; role?: 'tool' }>
  | E<'REASONING_START' | 'REASONING_END', Id>
  | E<'REASONING_MESSAGE_START', Id & { role: 'reasoning' }>
  | E<'REASONING_MESSAGE_CONTENT', Id & { delta: string }>
  | E<'REASONING_MESSAGE_END', Id>
  | E<'REASONING_MESSAGE_CHUNK', Partial<Id> & { delta?: string }>
  | E<'REASONING_ENCRYPTED_VALUE', { subtype: 'tool-call' | 'message'; entityId: string; encryptedValue: string }>
  | E<'STATE_SNAPSHOT', { snapshot: Json }>
  | E<'STATE_DELTA', { delta: readonly PatchOperation[] }>
  | E<'MESSAGES_SNAPSHOT', { messages: readonly WireMessage[] }, Base>
  | E<'ACTIVITY_SNAPSHOT', Id & { activityType: string; content: JsonObject; replace?: boolean }>
  | E<'ACTIVITY_DELTA', Id & { activityType: string; patch: readonly PatchOperation[] }>
  | E<'RAW', { event: Json; source?: string }>
  | E<'CUSTOM', { name: string; value: Json }>
  | E<'SUBAGENT_STARTED', { subagentRunId: string; name: string; description?: string; parentSubagentRunId?: string; parentToolCallId?: string; parentMessageId?: string }, Base>
  | E<'SUBAGENT_FINISHED', { subagentRunId: string; result?: Json; outcome?: { type: 'success' } | { type: 'suspended'; interruptIds?: readonly string[] } }, Base>
  | E<'SUBAGENT_ERROR', { subagentRunId: string; message: string; code?: string }, Base>;

export type EventOf<T extends AgentEvent['type']> = Extract<AgentEvent, { readonly type: T }>;

/** One frame of a stream: the event as it travelled, not yet decoded, and its sequence number in the run. */
export interface SequencedEvent {
  readonly seq: number;
  readonly event: unknown;
}
