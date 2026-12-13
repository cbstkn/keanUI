import type { OutgoingMessage } from '../controller.ts';
import { emptyThread, visiblePath, type Message, type Thread } from '../thread.ts';

export type BranchAction =
  | { readonly type: 'edit'; readonly id: string; readonly text: string }
  | { readonly type: 'fork' | 'retry' | 'previous' | 'next'; readonly id: string };

export interface Branches {
  /** A conversation switcher on the current tail, including a fork that has only a question. */
  branch(thread: Thread, messageId: string): { readonly position: number; readonly total: number } | undefined;
  /** A snapshot to hand to a new controller, optionally followed by one explicit send. */
  act(thread: Thread, action: BranchAction): { readonly thread: Thread; readonly send?: OutgoingMessage } | undefined;
}

/** Carry the selected prefix and evidence only. A server cursor, state patch or interrupt belongs to its original run. */
function prefix(thread: Thread, id: string, kept: readonly Message[]): Thread {
  const cited = new Set(kept.flatMap(({ parts }) => parts.flatMap((part) => part.type === 'text' ? part.citations.map((citation) => citation.sourceId) : [])));
  return {
    ...emptyThread(id),
    head: kept.at(-1)?.id ?? null,
    messages: Object.fromEntries(kept.map((message) => [message.id, message])),
    sources: Object.fromEntries(Object.entries(thread.sources).filter(([key]) => cited.has(key))),
  };
}

/** One in-memory collection per conversation. Switching saves the current snapshot including any turns since the last fork. */
export function createBranches(options: { readonly idGenerator?: () => string } = {}): Branches {
  const variants: Thread[] = [];
  let index = 0;
  return {
    branch(thread, id) {
      if (variants[index]?.id === thread.id && thread.head === id) return { position: index + 1, total: variants.length };
      return undefined;
    },
    act(thread, action) {
      const { run } = thread;
      if (run.active || run.interrupts.length || run.end === 'truncated' || (run.status !== 'idle' && run.status !== 'error')) return undefined;
      if (variants.length && variants[index]?.id !== thread.id) return undefined;
      if (action.type === 'previous' || action.type === 'next') {
        const to = index + (action.type === 'previous' ? -1 : 1);
        const saved = variants[to];
        if (!saved || action.id !== thread.head) return undefined;
        variants[index] = thread;
        index = to;
        return { thread: saved };
      }

      const path = visiblePath(thread);
      const at = path.findIndex((message) => message.id === action.id);
      const selected = path[at];
      if (!selected || selected.role === 'system') return undefined;
      let end = at + 1;
      let send: OutgoingMessage | undefined;
      if (action.type !== 'fork') {
        if (action.type === 'retry' && selected.role !== 'assistant') return undefined;
        const prompt = action.type === 'edit' ? selected : path.slice(0, at).findLast((message) => message.role === 'user');
        // A server snapshot may have injected user-shaped content. Never re-send it as an actual user turn.
        if (!prompt || prompt.role !== 'user' || prompt.untrusted) return undefined;
        end = path.indexOf(prompt);
        const text = action.type === 'edit' ? action.text : prompt.parts.flatMap((part) => part.type === 'text' ? [part.text] : []).join('');
        const attachments = prompt.parts.filter((part) => part.type === 'file');
        if (!text.trim() && (action.type === 'edit' || !attachments.length)) return undefined;
        send = attachments.length ? { text, attachments } : { text };
      }

      const id = options.idGenerator?.() ?? crypto.randomUUID();
      if (!id || id === thread.id || variants.some((variant) => variant.id === id)) return undefined;
      const next = prefix(thread, id, path.slice(0, end));
      variants[index] = thread;
      index = variants.push(next) - 1;
      return send ? { thread: next, send } : { thread: next };
    },
  };
}
