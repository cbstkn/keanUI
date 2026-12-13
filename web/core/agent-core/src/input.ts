// The conversation a run is started with: the visible path of the thread, said
// again in the protocol's own messages.
import { visiblePath, type Message, type Thread } from './thread.ts';
import type { ContentPart, WireMessage, WireToolCall } from './wire.ts';

type Assistant = Extract<WireMessage, { role: 'assistant' }>;

function userContent(message: Message): string | ContentPart[] {
  const parts = message.parts.flatMap((part): ContentPart[] => (part.type === 'text' ? [{ type: 'text', text: part.text }] : part.type === 'file' ? [{ type: part.kind, source: part.source }] : []));
  const [only] = parts;
  return parts.length === 1 && only?.type === 'text' ? only.text : parts;
}

/**
 * The messages of a `RunAgentInput` for the thread's visible path.
 *
 * Reasoning goes back with its encrypted value untouched, which is what lets a
 * provider restore its context. A user or system message the run wrote goes
 * back as the assistant's words, never in the user's or the system's name. A tool call goes back only with its result:
 * most models refuse a history in which a call was never answered. Activities
 * and data parts are the client's own and are never sent.
 */
export function toRunMessages(thread: Thread): WireMessage[] {
  const out: WireMessage[] = [];
  for (const message of visiblePath(thread)) {
    if (message.untrusted) {
      // Words the run wrote in another's name go back as what they are: the assistant's.
      out.push({ id: message.id, role: 'assistant', content: message.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('') });
      continue;
    }
    if (message.role !== 'assistant') {
      out.push({ id: message.id, role: message.role, content: userContent(message), ...(message.name === undefined ? {} : { name: message.name }) } as WireMessage);
      continue;
    }
    let calling: { -readonly [Key in keyof Assistant]: Assistant[Key] } | undefined;
    let results: WireMessage[] = [];
    const flush = () => {
      out.push(...results);
      results = [];
      calling = undefined;
    };
    for (const part of message.parts) {
      const secret = 'encryptedValue' in part && part.encryptedValue !== undefined ? { encryptedValue: part.encryptedValue } : {};
      if (part.type === 'tool') {
        if (part.result === undefined) continue;
        const call: WireToolCall = { id: part.id, type: 'function', function: { name: part.name, arguments: part.argsText }, ...secret };
        if (!calling) out.push((calling = { id: `${part.id}:call`, role: 'assistant', toolCalls: [] }));
        calling.toolCalls = [...(calling.toolCalls ?? []), call];
        results.push({ id: part.resultMessageId ?? `${part.id}:result`, role: 'tool', toolCallId: part.id, content: part.result, ...(part.error === undefined ? {} : { error: part.error }) });
      } else if (part.type === 'text') {
        flush();
        // Calls that follow a text belong to the same assistant message, as they did on the way in.
        out.push((calling = { id: part.id, role: 'assistant', content: part.text, ...secret }));
      } else if (part.type === 'reasoning') {
        flush();
        out.push({ id: part.id, role: 'reasoning', content: part.text, ...secret });
      }
    }
    flush();
  }
  return out;
}
