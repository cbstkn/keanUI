// The one boundary where bytes from a server become events the rest of the
// package trusts. The protocol's rule is asymmetric on purpose: material this
// version does not know is dropped or stripped with a warning, because the
// sender may be newer; a field the protocol does describe with a value its
// schema rejects is fatal, because that is a defect and repairing it hides it.
import { AgentCoreError, clip, EXTENSION_NAMESPACE } from './errors.ts';
import type { Warning, WarningCode } from './thread.ts';
import type { AgentEvent } from './wire.ts';

// A small schema language, so that thirty-one events cost a table and not
// thirty-one functions. A key ending in `?` is optional.
//   's' string · 'S' string not empty · 'i' integer · 'n' integer from 0 · 'N' integer from 1
//   'f' number · 'b' boolean · 'p' JSON pointer · 'j' any JSON · 'v' any JSON but null · 'o' an object whose keys are data
//   [..] one of these strings · {a} list, with `min` and `max` items, `whole`: one unknown item drops the list
//   {f} exact object · {u, m} union by a key · {x} text or list
type Spec =
  | 's' | 'S' | 'i' | 'n' | 'N' | 'f' | 'b' | 'p' | 'j' | 'v' | 'o'
  | readonly string[]
  | { readonly a: Spec; readonly min?: number; readonly max?: number; readonly whole?: true }
  | { readonly f: Fields }
  | { readonly u: string; readonly m: Readonly<Record<string, Fields>>; readonly open?: true }
  | { readonly x: Spec };
type Fields = Readonly<Record<string, Spec>>;

/** A value this version does not recognise: removed where it sits, never repaired. */
const DROP = Symbol();
type Warn = (code: WarningCode, detail: string) => void;

const isList = (spec: Spec): spec is readonly string[] => Array.isArray(spec);
const POINTER = /^(\/([^/~]|~[01])*)*$/;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function check(value: unknown, spec: Spec, path: string, warn: Warn): unknown {
  const bad = (): never => {
    throw new AgentCoreError('malformed_event', path);
  };
  if (typeof spec === 'string') {
    const ok =
      spec === 's' ? typeof value === 'string'
      : spec === 'S' ? typeof value === 'string' && value !== ''
      : spec === 'i' ? Number.isSafeInteger(value)
      : spec === 'n' ? Number.isSafeInteger(value) && (value as number) >= 0
      : spec === 'N' ? Number.isSafeInteger(value) && (value as number) >= 1
      : spec === 'f' ? Number.isFinite(value)
      : spec === 'b' ? typeof value === 'boolean'
      : spec === 'p' ? typeof value === 'string' && POINTER.test(value)
      : spec === 'o' ? isObject(value)
      : spec === 'v' ? value !== null && value !== undefined
      : value !== undefined;
    return ok ? value : bad();
  }
  if (isList(spec)) return typeof value !== 'string' ? bad() : spec.includes(value) ? value : DROP;
  if ('x' in spec) return typeof value === 'string' ? value : check(value, { a: spec.x }, path, warn);
  if ('a' in spec) {
    if (!Array.isArray(value) || value.length < (spec.min ?? 0) || value.length > (spec.max ?? Infinity)) return bad();
    const items: unknown[] = [];
    for (const [index, item] of value.entries()) {
      const checked = check(item, spec.a, `${path}/${index}`, warn);
      // A patch is applied whole or not at all: one operation this version cannot apply drops it all.
      if (checked === DROP && spec.whole) return DROP;
      if (checked === DROP) warn('unrecognised_value', `${path}/${index}`);
      else items.push(checked);
    }
    return items;
  }
  if (!isObject(value)) return bad();
  let fields: Fields;
  if ('u' in spec) {
    const tag = value[spec.u];
    if (typeof tag !== 'string') throw new AgentCoreError('malformed_event', `${path}/${spec.u}`);
    const member = Object.hasOwn(spec.m, tag) ? spec.m[tag] : undefined;
    if (!member) return DROP;
    fields = { ...member, [spec.u]: 's' };
    // An open union member keeps what it does not describe: RFC 6902 says so of patch operations.
    if (spec.open) {
      for (const [key, sub] of Object.entries(fields)) check(value[key], sub, `${path}/${key}`, warn);
      return value;
    }
  } else fields = spec.f;

  const out: Record<string, unknown> = {};
  for (const [name, sub] of Object.entries(fields)) {
    const optional = name.endsWith('?');
    const key = optional ? name.slice(0, -1) : name;
    if (optional && value[key] === undefined) continue;
    const checked = check(value[key], sub, `${path}/${key}`, warn);
    if (checked !== DROP) out[key] = checked;
    else if (optional) warn('unrecognised_value', `${path}/${key}`);
    else return DROP;
  }
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(fields, key) && !Object.hasOwn(fields, `${key}?`)) warn('unknown_property', `${path}/${key}`);
  }
  return out;
}

const BASE: Fields = { 'timestamp?': 'i', 'rawEvent?': 'v', 'metadata?': 'o' };
const OWNED: Fields = { ...BASE, 'subagentRunId?': 's' };
const ID: Fields = { ...OWNED, messageId: 's' };
const CALL: Fields = { ...OWNED, toolCallId: 's' };
const TEXT_ROLE = ['developer', 'system', 'assistant', 'user'];

const MEDIA: Fields = {
  'id?': 's',
  'metadata?': 'v',
  source: { u: 'type', m: { data: { value: 's', mimeType: 's' }, url: { value: 's', 'mimeType?': 's' }, file: { value: 's', 'provider?': 's', 'mimeType?': 's' } } },
};
const CONTENT: Spec = { x: { u: 'type', m: { text: { 'id?': 's', text: 's', 'metadata?': 'v' }, image: MEDIA, audio: MEDIA, video: MEDIA, document: MEDIA } } };
const HELD: Fields = { id: 's', 'subagentRunId?': 's', 'metadata?': 'o', 'encryptedValue?': 's' };
const NAMED: Fields = { ...HELD, 'name?': 's' };
const MESSAGE: Spec = {
  u: 'role',
  m: {
    developer: { ...NAMED, content: 's' },
    system: { ...NAMED, content: 's' },
    user: { ...NAMED, content: CONTENT },
    assistant: {
      ...NAMED,
      'content?': 's',
      'toolCalls?': { a: { f: { id: 's', type: ['function'], function: { f: { name: 's', arguments: 's' } }, 'encryptedValue?': 's', 'metadata?': 'o' } } },
    },
    tool: { ...HELD, content: CONTENT, toolCallId: 's', 'error?': 's' },
    activity: { id: 's', 'subagentRunId?': 's', 'metadata?': 'o', activityType: 's', content: 'o' },
    reasoning: { ...HELD, content: 's' },
  },
};
const PATCH: Spec = {
  whole: true,
  a: {
    u: 'op',
    open: true,
    m: { add: { path: 'p', value: 'j' }, remove: { path: 'p' }, replace: { path: 'p', value: 'j' }, move: { from: 'p', path: 'p' }, copy: { from: 'p', path: 'p' }, test: { path: 'p', value: 'j' } },
  },
};
const USAGE: Spec = {
  a: { f: { 'provider?': 's', 'model?': 's', 'inputTokens?': 'n', 'outputTokens?': 'n', 'totalTokens?': 'n', 'reasoningTokens?': 'n', 'cachedInputTokens?': 'n', 'cacheWriteInputTokens?': 'n' } },
};
const INTERRUPT: Spec = { f: { id: 's', reason: 's', 'message?': 's', 'toolCallId?': 's', 'responseSchema?': 'o', 'expiresAt?': 's', 'metadata?': 'o', 'subagentRunId?': 's' } };
const INPUT: Spec = {
  f: {
    threadId: 's',
    runId: 's',
    'protocolVersion?': 's',
    'parentRunId?': 's',
    'state?': 'v',
    messages: { a: MESSAGE },
    'tools?': { a: { f: { name: 's', description: 's', 'parameters?': 'v', 'metadata?': 'o' } } },
    'context?': { a: { f: { description: 's', value: 's' } } },
    'forwardedProps?': 'v',
    'resume?': { a: { f: { interruptId: 's', status: ['resolved', 'cancelled'], 'payload?': 'v', 'metadata?': 'o' } } },
  },
};
const SUBAGENT: Fields = { ...BASE, subagentRunId: 's' };

const EVENTS: Readonly<Record<string, Fields>> = {
  RUN_STARTED: { ...BASE, threadId: 's', runId: 's', 'protocolVersion?': 's', 'parentRunId?': 's', 'input?': INPUT },
  RUN_FINISHED: {
    ...BASE,
    threadId: 's',
    runId: 's',
    'result?': 'v',
    'outcome?': { u: 'type', m: { success: { 'pendingToolCallIds?': { a: 's' } }, interrupt: { interrupts: { a: INTERRUPT } }, cancelled: {} } },
    'usage?': USAGE,
  },
  RUN_ERROR: { ...BASE, message: 's', 'code?': 's', 'usage?': USAGE },
  STEP_STARTED: { ...OWNED, stepName: 's' },
  STEP_FINISHED: { ...OWNED, stepName: 's' },
  TEXT_MESSAGE_START: { ...ID, 'role?': TEXT_ROLE, 'name?': 's' },
  TEXT_MESSAGE_CONTENT: { ...ID, delta: 's' },
  TEXT_MESSAGE_END: ID,
  TEXT_MESSAGE_CHUNK: { ...OWNED, 'messageId?': 's', 'role?': TEXT_ROLE, 'name?': 's', 'delta?': 's' },
  TOOL_CALL_START: { ...CALL, toolCallName: 's', 'parentMessageId?': 's' },
  TOOL_CALL_ARGS: { ...CALL, delta: 's' },
  TOOL_CALL_END: CALL,
  TOOL_CALL_CHUNK: { ...OWNED, 'toolCallId?': 's', 'toolCallName?': 's', 'parentMessageId?': 's', 'delta?': 's' },
  TOOL_CALL_RESULT: { ...ID, toolCallId: 's', content: CONTENT, 'role?': ['tool'] },
  REASONING_START: ID,
  REASONING_END: ID,
  REASONING_MESSAGE_START: { ...ID, role: ['reasoning'] },
  REASONING_MESSAGE_CONTENT: { ...ID, delta: 's' },
  REASONING_MESSAGE_END: ID,
  REASONING_MESSAGE_CHUNK: { ...OWNED, 'messageId?': 's', 'delta?': 's' },
  REASONING_ENCRYPTED_VALUE: { ...OWNED, subtype: ['tool-call', 'message'], entityId: 's', encryptedValue: 's' },
  STATE_SNAPSHOT: { ...OWNED, snapshot: 'j' },
  STATE_DELTA: { ...OWNED, delta: PATCH },
  MESSAGES_SNAPSHOT: { ...BASE, messages: { a: MESSAGE } },
  ACTIVITY_SNAPSHOT: { ...ID, activityType: 's', content: 'o', 'replace?': 'b' },
  ACTIVITY_DELTA: { ...ID, activityType: 's', patch: PATCH },
  RAW: { ...OWNED, event: 'j', 'source?': 's' },
  CUSTOM: { ...OWNED, name: 's', value: 'j' },
  SUBAGENT_STARTED: { ...SUBAGENT, name: 's', 'description?': 's', 'parentSubagentRunId?': 's', 'parentToolCallId?': 's', 'parentMessageId?': 's' },
  SUBAGENT_FINISHED: { ...SUBAGENT, 'result?': 'v', 'outcome?': { u: 'type', m: { success: {}, suspended: { 'interruptIds?': { a: 's' } } } } },
  SUBAGENT_ERROR: { ...SUBAGENT, message: 's', 'code?': 's' },
};

const SPAN: Fields = { start: 'n', end: 'n' };
/** The values of the CUSTOM events in our namespace (contracts/agent-stream/extensions.schema.json). */
const EXTENSIONS: Readonly<Record<string, Spec>> = {
  source: { f: { id: 'S', kind: ['document', 'web', 'record'], title: 's', uri: 's', 'origin?': 's', 'publishedAt?': 's', 'snippet?': 's', 'documentId?': 's', 'revisionId?': 's' } },
  citation: {
    f: {
      messageId: 's',
      sourceId: 's',
      ...SPAN,
      unit: ['codepoint'],
      'locator?': {
        u: 'kind',
        m: {
          text: SPAN,
          page: { page: 'N', 'box?': { a: 'f', min: 4, max: 4 }, 'clause?': 's', 'start?': 'n', 'end?': 'n' },
          media: { startMs: 'n', endMs: 'n' },
          message: { messageId: 's', ...SPAN },
          table: { sheet: 's', rowId: 's', column: 'N' },
        },
      },
      'quote?': 's',
    },
  },
  grounding: {
    f: {
      messageId: 's',
      status: ['grounded', 'partial', 'conflicting', 'unsupported', 'insufficient'],
      'claims?': { a: { f: SPAN } },
      'limitations?': { a: 's' },
      'limitationCodes?': { a: 's' },
      'explanationCode?': 's',
    },
  },
  suggestions: { f: { items: { a: 'S', max: 8 } } },
};


/** Tells a dropped event from a decoded one. Every event has a type; RUN_ERROR also has a code, so the code proves nothing. */
export function isWarning(value: AgentEvent | Warning): value is Warning {
  return !('type' in value);
}

/**
 * Checks one event against the pinned protocol and our extensions.
 *
 * Returns the event with anything this version does not describe stripped (each
 * strip reported through `onWarning`), or a warning when the whole event is
 * dropped: an unknown type, an unknown extension, a required value of an
 * unknown kind. Throws `AgentCoreError` with code `malformed_event` when a
 * described field is wrong; its message is the place (`TYPE/path`), never the value.
 */
export function decodeAgUi(input: unknown, onWarning?: (warning: Warning) => void): AgentEvent | Warning {
  if (!isObject(input) || typeof input['type'] !== 'string') throw new AgentCoreError('malformed_event', 'frame/type');
  const type = input['type'];
  const fields = Object.hasOwn(EVENTS, type) ? EVENTS[type] : undefined;
  if (!fields) return { code: 'unknown_event', detail: clip(type) };
  const warn: Warn = (code, detail) => onWarning?.({ code, detail: clip(detail) });
  const event = check(input, { f: { ...fields, type: 's' } }, type, warn);
  if (event === DROP) return { code: 'unrecognised_value', detail: type };
  const decoded = event as AgentEvent;
  if (decoded.type === 'RUN_FINISHED') {
    // An interrupt outcome with nothing to answer leaves a reader with nothing to do.
    if (decoded.outcome?.type === 'interrupt' && decoded.outcome.interrupts.length === 0) throw new AgentCoreError('malformed_event', `${type}/outcome/interrupts`);
    // An outcome of a kind this version does not know was stripped: it is still not a success.
    if (input['outcome'] !== undefined && !decoded.outcome) return { ...decoded, outcome: { type: 'unknown' } };
  }
  if (decoded.type === 'CUSTOM' && decoded.name.startsWith(`${EXTENSION_NAMESPACE}.`)) {
    const name = decoded.name.slice(EXTENSION_NAMESPACE.length + 1);
    const spec = Object.hasOwn(EXTENSIONS, name) ? EXTENSIONS[name] : undefined;
    if (!spec) return { code: 'unknown_extension', detail: clip(decoded.name) };
    const value = check(decoded.value, spec, `${decoded.name}/value`, warn);
    if (value === DROP) return { code: 'unrecognised_value', detail: decoded.name };
    return { ...decoded, value } as AgentEvent;
  }
  return decoded;
}
