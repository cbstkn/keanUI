/** A local project review. The two galleries use the same thread, stream events and branch history. */
import { emptyThread, type Message, reduce, visiblePath } from '@keanui/agent-core';
import type { AssistantAction, AssistantDecision, AssistantMessage } from '@keanui/ui-core';

export interface ConversationText {
  readonly handoff: string;
  readonly remaining: string;
  readonly ready: string;
  readonly insert: string;
  readonly inserted: string;
  readonly skipped: string;
  readonly expired: string;
  readonly request: string;
  readonly answer: string;
  readonly summary: string;
  readonly tool: string;
  readonly check: string;
  readonly source: string;
  readonly detail: string;
  readonly approval: string;
  readonly approved: string;
  readonly rejected: string;
  readonly review: string;
  readonly reviewAnswer: string;
  readonly deadline: string;
  readonly reply: string;
  readonly alternate: string;
  readonly stopped: string;
}

const words = (message: Message): string => message.parts.map((part) => part.type === 'text' ? part.text : '').join('');

export function createConversation(text: ConversationText, tasks: readonly string[]) {
  // Document state is independent of the branch being read. Only one proposal can be current.
  let done = tasks.map((_, index) => index === 1);
  let note = '';
  let pending = '';
  const drafts = new Set<string>();
  let thread = emptyThread('north');
  let serial = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  const listeners = new Set<() => void>();
  const feedback = new Map<string, AssistantMessage['feedback']>();
  const decisions = new Map<string, boolean>();
  // Each message remembers the last leaf visited through it, including branches below another fork.
  const leaves = new Map<string, string>();

  function view() {
    const path = visiblePath(thread);
    const siblings = new Map<string | null, string[]>();
    for (const { id, parentId } of Object.values(thread.messages)) {
      const group = siblings.get(parentId) ?? [];
      group.push(id);
      siblings.set(parentId, group);
    }
    const messages = path.map((message): AssistantMessage => {
      const { id, parentId } = message;
      if (thread.head) leaves.set(id, thread.head);
      const group = siblings.get(parentId) ?? [];
      const branch = group.length > 1 ? { branch: { position: group.indexOf(id) + 1, total: group.length } } : {};
      const content = words(message);
      if (message.role === 'user') return { id, role: 'user', text: content, ...branch };

      const base = { id, role: 'assistant' as const, feedback: feedback.get(id) ?? null, ...branch };
      if (message.end === 'stopped') return { ...base, text: content.trimEnd() + '…\n' + text.stopped };
      if (!message.end) return { ...base, text: content };
      const offer = parentId && thread.messages[parentId]?.parentId === null;
      const decision = decisions.get(id);
      if (drafts.has(id)) {
        const current = pending === id && !note;
        const result = decision === undefined ? text.expired : decision ? text.inserted : text.skipped;
        return {
          ...base,
          text: current ? content : content + '\n' + result,
          tools: [{ label: text.check, status: 'done' }],
          sources: [{ id: 'checklist', label: text.source, detail: text.detail }],
          ...(current ? { approval: { id, label: text.insert } } : {}),
        };
      }
      return {
        ...base,
        text: decision === undefined ? content : content + '\n' + (decision ? text.approved : text.rejected),
        summary: text.summary,
        tools: [{ label: text.tool, status: 'done' }, { label: text.check, status: 'done' }],
        sources: [{ id: 'plan', label: text.source, detail: text.detail }],
        ...(offer && decision === undefined ? { approval: { id, label: text.approval } } : {}),
      };
    });
    return {
      messages,
      note,
      done,
      progress: 100 * done.filter(Boolean).length / tasks.length,
      busy: thread.run.active,
      reminder: path.some(({ id }) => !drafts.has(id) && decisions.get(id)),
      suggestions: thread.run.active ? [] : [text.review, text.deadline],
    };
  }

  let snapshot = view();
  function publish(): void {
    snapshot = view();
    listeners.forEach((listener) => listener());
  }

  function cancelTimer(): void {
    clearInterval(timer);
    timer = undefined;
  }

  /** The fixture emits ordinary text deltas. There is no request to a server and no private reasoning. */
  function answer(prompt: string, previous?: Message, initial = false, handoff = false): void {
    if (thread.run.active || !prompt.trim()) return;
    const runId = `run-${++serial}`;
    const threadId = thread.id;
    thread = previous
      ? reduce({ ...thread, head: previous.id }, { type: 'local.retry', runId })
      : reduce(thread, { type: 'local.send', runId, message: { id: `user-${serial}`, text: prompt } });
    thread = reduce(thread, { type: 'RUN_STARTED', threadId, runId });
    const messageId = `reply-${serial}`;
    thread = reduce(thread, { type: 'TEXT_MESSAGE_START', messageId });
    const response = prompt === text.request ? text.answer : prompt === text.review ? text.reviewAnswer : text.reply;
    let next = previous && words(previous) === response ? text.alternate : response;
    if (handoff || (previous && drafts.has(previous.id))) {
      const remaining = tasks.filter((_, index) => !done[index]);
      next = text.detail + '\n' + (remaining.length ? text.remaining + '\n• ' + remaining.join('\n• ') : text.ready);
      pending = thread.head ?? messageId;
      drafts.add(pending);
    }
    const chunks = initial ? [next] : next.match(/\S+\s*/gu) ?? [];
    const tick = (): void => {
      const delta = chunks.shift();
      if (delta) thread = reduce(thread, { type: 'TEXT_MESSAGE_CONTENT', messageId, delta });
      if (!chunks.length) {
        cancelTimer();
        thread = reduce(thread, { type: 'TEXT_MESSAGE_END', messageId });
        thread = reduce(thread, { type: 'RUN_FINISHED', threadId, runId });
      }
      publish();
    };
    tick();
    if (chunks.length) timer = setInterval(tick, 135);
  }

  function act(action: AssistantAction): void {
    const message = thread.messages[action.id];
    if (!message || thread.run.active) return;
    switch (action.type) {
      case 'feedback':
        feedback.set(message.id, action.value);
        break;
      case 'edit':
        if (!action.text.trim()) return;
        thread = { ...thread, head: message.parentId };
        return answer(action.text.trim());
      case 'retry': {
        const parent = message.parentId && thread.messages[message.parentId];
        if (parent) answer(words(parent), message);
        return;
      }
      case 'fork': {
        if (message.role === 'user') {
          thread = { ...thread, head: message.parentId };
          return answer(words(message));
        }
        // A fork ends at the selected answer. Only subsequent sends belong to this new continuation.
        const id = `fork-${++serial}`;
        thread = { ...thread, head: id, messages: { ...thread.messages, [id]: { ...message, id } } };
        if (drafts.has(message.id)) drafts.add(id);
        const decision = decisions.get(message.id);
        if (decision !== undefined) decisions.set(id, decision);
        break;
      }
      case 'previous':
      case 'next': {
        const siblings = Object.values(thread.messages).filter((other) => message.parentId === other.parentId);
        const sibling = siblings[siblings.indexOf(message) + (action.type === 'previous' ? -1 : 1)];
        if (sibling) thread = { ...thread, head: leaves.get(sibling.id) ?? sibling.id };
        break;
      }
    }
    publish();
  }

  answer(text.request, undefined, true);
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) cancelTimer();
      };
    },
    toggle(index: number) {
      done = done.map((value, at) => at === index ? !value : value);
      pending = '';
      publish();
    },
    draft() {
      if (!note) answer(text.handoff, undefined, true, true);
    },
    remove() {
      pending = '';
      note = '';
      publish();
    },
    send: (prompt: string) => answer(prompt),
    stop() {
      if (!thread.run.active) return;
      cancelTimer();
      thread = reduce(thread, { type: 'local.stopped' });
      publish();
    },
    decide({ id, approved }: AssistantDecision) {
      if (!snapshot.messages.some((message) => message.approval?.id === id)) return;
      if (pending === id) {
        const proposal = thread.messages[id];
        if (proposal && approved) note = words(proposal);
        pending = '';
      }
      decisions.set(id, approved);
      publish();
    },
    act,
  };
}

// A wide page can show both panes. On a phone bring the new proposal and its controls into view.
export function reviewDraft(trigger: EventTarget | null): void {
  if (!(trigger instanceof Element)) return;
  const demo = trigger.closest('.gallery-assistant-demo');
  requestAnimationFrame(() => {
    const approvals = demo?.querySelectorAll<HTMLElement>('.keanu-assistant-approval');
    const card = approvals?.item(approvals.length - 1);
    if (!card) return;
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'center' });
  });
}
