// The compact spelling of the protocol: TEXT_MESSAGE_CHUNK, TOOL_CALL_CHUNK and
// REASONING_MESSAGE_CHUNK stand for start, content and end. They are expanded
// here, before the reducer, so that every rule of the long form applies to them
// and the reducer knows one spelling only.
import { AgentCoreError } from './errors.ts';
import { own, type ChunkStream } from './thread.ts';
import type { AgentEvent } from './wire.ts';

export type Chunks = Readonly<Record<string, ChunkStream>>;

const KIND = { TEXT_MESSAGE_CHUNK: 'text', TOOL_CALL_CHUNK: 'tool', REASONING_MESSAGE_CHUNK: 'reasoning' } as const;
/** Events that end every chunk stream: the run is over, or the conversation is restated. */
const RUN_LEVEL: ReadonlySet<string> = new Set(['RUN_STARTED', 'RUN_FINISHED', 'RUN_ERROR', 'MESSAGES_SNAPSHOT']);
/** Events that stand aside from assembly and end nothing. */
const ASIDE: ReadonlySet<string> = new Set(['RAW', 'ACTIVITY_SNAPSHOT', 'ACTIVITY_DELTA', 'REASONING_ENCRYPTED_VALUE', 'SUBAGENT_STARTED']);

const owner = (lane: string) => (lane === '' ? {} : { subagentRunId: lane });

function end(lane: string, stream: ChunkStream): AgentEvent {
  if (stream.kind === 'tool') return { type: 'TOOL_CALL_END', toolCallId: stream.id, ...owner(lane) };
  return { type: stream.kind === 'text' ? 'TEXT_MESSAGE_END' : 'REASONING_MESSAGE_END', messageId: stream.id, ...owner(lane) };
}

const without = (chunks: Chunks, lane: string): Chunks => Object.fromEntries(Object.entries(chunks).filter(([key]) => key !== lane));

/**
 * Turns one event into the events it stands for, given the chunk streams that
 * are open. Each lane (the parent agent, or one subagent) assembles at most one
 * item at a time; whatever else arrives in the lane closes it.
 */
export function expand(chunks: Chunks, event: AgentEvent): { readonly chunks: Chunks; readonly events: readonly AgentEvent[] } {
  const violation = (what: string) => new AgentCoreError('sequence_violation', `${event.type}: ${what}`);
  const tagged = 'subagentRunId' in event ? event.subagentRunId : undefined;

  if (!Object.hasOwn(KIND, event.type)) {
    const lanes = Object.keys(chunks);
    if (lanes.length === 0 || ASIDE.has(event.type)) return { chunks, events: [event] };
    // An event of the run closes every lane; anything else closes the lane it arrives in (a subagent's end, its own).
    const closing = RUN_LEVEL.has(event.type) ? lanes : lanes.filter((lane) => lane === (tagged ?? ''));
    if (closing.length === 0) return { chunks, events: [event] };
    const closed = closing.map((lane) => end(lane, own(chunks, lane) as ChunkStream));
    return { chunks: closing.reduce(without, chunks), events: [...closed, event] };
  }

  const chunk = event as Extract<AgentEvent, { type: keyof typeof KIND }>;
  const kind = KIND[chunk.type];
  const id = chunk.type === 'TOOL_CALL_CHUNK' ? chunk.toolCallId : chunk.messageId;
  let lane = tagged ?? '';
  if (id === undefined && tagged === undefined && chunks['']?.kind !== kind) {
    // A continuation that names nothing continues the only open stream of its kind.
    const candidates = Object.keys(chunks).filter((key) => own(chunks, key)?.kind === kind);
    if (candidates.length > 1) throw violation('an unattributed chunk could continue more than one stream');
    lane = candidates[0] ?? '';
  }
  const current = own(chunks, lane);
  const events: AgentEvent[] = [];
  const name = chunk.type === 'TOOL_CALL_CHUNK' ? chunk.toolCallName : chunk.type === 'TEXT_MESSAGE_CHUNK' ? chunk.name : undefined;
  const role = chunk.type === 'TEXT_MESSAGE_CHUNK' ? chunk.role : undefined;
  const parent = chunk.type === 'TOOL_CALL_CHUNK' ? chunk.parentMessageId : undefined;
  let next = chunks;

  if (current && current.kind === kind && (id === undefined || id === current.id)) {
    // A continuation may repeat what its opener said, never contradict it.
    const said = { role: kind === 'text' ? (current.role ?? 'assistant') : undefined, name: current.name, parentMessageId: current.parentMessageId };
    if ((role !== undefined && role !== said.role) || (name !== undefined && name !== said.name) || (parent !== undefined && parent !== said.parentMessageId)) {
      throw violation('a chunk contradicts the chunk that opened its item');
    }
  } else {
    if (id === undefined || (kind === 'tool' && name === undefined)) throw violation('the first chunk of an item must identify it');
    if (current) events.push(end(lane, current));
    const stream: ChunkStream = { kind, id, ...(role === undefined ? {} : { role }), ...(name === undefined ? {} : { name }), ...(parent === undefined ? {} : { parentMessageId: parent }) };
    next = { ...chunks, [lane]: stream };
    const optional = { ...(role === undefined ? {} : { role }), ...(kind === 'text' && name !== undefined ? { name } : {}), ...(parent === undefined ? {} : { parentMessageId: parent }) };
    if (kind === 'tool') events.push({ type: 'TOOL_CALL_START', toolCallId: id, toolCallName: name as string, ...optional, ...owner(lane) });
    else if (kind === 'text') events.push({ type: 'TEXT_MESSAGE_START', messageId: id, ...optional, ...owner(lane) } as AgentEvent);
    else events.push({ type: 'REASONING_MESSAGE_START', messageId: id, role: 'reasoning', ...owner(lane) });
  }
  const open = own(next, lane) as ChunkStream;
  if (chunk.delta !== undefined) {
    if (kind === 'tool') events.push({ type: 'TOOL_CALL_ARGS', toolCallId: open.id, delta: chunk.delta, ...owner(lane) });
    else events.push({ type: kind === 'text' ? 'TEXT_MESSAGE_CONTENT' : 'REASONING_MESSAGE_CONTENT', messageId: open.id, delta: chunk.delta, ...owner(lane) });
  }
  return { chunks: next, events };
}
