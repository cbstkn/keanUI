'use client';
import {
  AgentCoreError, agUiHttpTransport, attachmentParts, attachmentsReady, createAttachments, createThread, systemClock, visiblePath,
  type AttachmentAdapter, type CreateThreadOptions, type OutgoingMessage, type Thread, type Transport,
} from '@keanui/agent-core';
import type { McpHost } from '@keanui/agent-core/mcp';
import { createBranches } from '@keanui/agent-core/view';
import type { AssistantAction, AssistantFeedback } from '@keanui/ui-react';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';

type Connection = { readonly endpoint: string; readonly transport?: never } | { readonly transport: Transport; readonly endpoint?: never };

export type AssistantOptions = Omit<CreateThreadOptions, 'transport'> & Connection & {
  readonly mcp?: McpHost;
  readonly attachments?: AttachmentAdapter<File>;
  readonly branching?: boolean;
  /** Called after React commits a new snapshot. The application owns storage and retention. */
  readonly onHistory?: (thread: Thread) => void;
  readonly onFeedback?: (messageId: string, value: AssistantFeedback, threadId: string) => void;
};

function session(options: AssistantOptions) {
  if (options.initial && options.initial.id !== options.threadId) throw new RangeError('The initial thread ID must match threadId');
  const transport = options.transport ?? agUiHttpTransport({ baseUrl: options.endpoint });
  const start = (initial?: Thread) => createThread({
    ...options, transport, threadId: initial?.id ?? options.threadId, ...(initial ? { initial } : {}),
  });
  const files = options.attachments ? createAttachments({adapter: options.attachments}) : undefined;
  return {
    options, start, files, core: start(options.initial), clock: options.clock ?? systemClock,
    branches: createBranches(options), feedback: new Map<string, AssistantFeedback>(),
  };
}

/** A session belongs to one root conversation and transport. A branch has its own controller and server cursor. */
export function useAssistant(options: AssistantOptions) {
  const [active, setActive] = useState(() => session(options));
  if (active.options.threadId !== options.threadId || active.options.transport !== options.transport || active.options.endpoint !== options.endpoint) {
    setActive(session(options));
  }
  const { core, files, clock, branches, feedback } = active;
  const thread = useSyncExternalStore(core.subscribe, core.getSnapshot, core.getSnapshot);
  const mcp = options.mcp?.threadId === thread.id ? options.mcp : undefined;
  const owner = useRef<McpHost | undefined>(undefined);
  useEffect(() => {
    owner.current = mcp;
    return () => {
      owner.current = undefined;
      // StrictMode immediately re-subscribes to the same host. Preserve pending requests on that replay.
      if (mcp) queueMicrotask(() => { if (owner.current !== mcp) mcp.cancelAll(); });
    };
  }, [mcp]);
  const history = useEffectEvent((current: Thread) => options.onHistory?.(current));
  useEffect(() => { history(thread); }, [thread]);
  useEffect(() => () => core.dispose(), [core]);
  useEffect(() => () => files?.clear(), [files]);

  async function send(message: string | OutgoingMessage): Promise<void> {
    const next = typeof message === 'string' ? { text: message } : message;
    const queued = files?.getSnapshot() ?? [];
    if (!attachmentsReady(queued)) throw new AgentCoreError('attachment_failed', 'Attachments are not ready');
    const before = core.getSnapshot();
    const done = core.send({ ...next, attachments: [...(next.attachments ?? []), ...attachmentParts(queued)] });
    // The core accepts a turn synchronously, before the network. A refused send leaves the queue in place.
    if (core.getSnapshot() !== before) files?.clear();
    await done;
  }

  async function act(action: AssistantAction): Promise<void> {
    if (core.getSnapshot() !== thread) return;
    if (action.type === 'feedback') {
      setActive({ ...active, feedback: new Map(feedback).set(action.id, action.value) });
      options.onFeedback?.(action.id, action.value, thread.id);
      return;
    }
    if (action.type === 'retry' && thread.run.status === 'error' && action.id === thread.head) return core.retry();
    if (!options.branching || files?.getSnapshot().length) return;
    const variant = branches.act(thread, action);
    if (!variant) return;
    const controller = active.start(variant.thread);
    setActive({ ...active, core: controller, feedback: new Map() });
    if (variant.send) await controller.send(variant.send);
  }

  return {
    thread, path: visiblePath(thread), status: thread.run.status, clock, mcp, files, feedback, core,
    branching: options.branching ?? false,
    branch: (id: string) => branches.branch(thread, id),
    send, act, retry: core.retry, respond: core.respond, stop: core.stop, attach: core.attach,
  };
}

export type AssistantController = ReturnType<typeof useAssistant>;
