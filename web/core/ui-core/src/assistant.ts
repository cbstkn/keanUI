/** A presentation model. The host owns the conversation, including every pending decision. */
export const ASSISTANT_LAYOUTS = ['chat', 'inline', 'workbench', 'sidecar', 'floating'] as const;
export type AssistantLayout = (typeof ASSISTANT_LAYOUTS)[number];

export interface AssistantSource {
  /** An opaque application reference. The adapter never follows a URL from a response. */
  readonly id: string;
  readonly label: string;
  /** Public excerpt to reveal in place, without fetching a document. */
  readonly detail?: string;
}

export interface AssistantTool {
  readonly label: string;
  readonly status: 'done' | 'running' | 'failed';
  readonly detail?: string;
}

export interface AssistantApproval {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
}

export interface AssistantDecision {
  readonly id: string;
  readonly approved: boolean;
}

export interface AssistantBranch {
  /** One-based index of this turn in its siblings. */
  readonly position: number;
  readonly total: number;
}

export type AssistantFeedback = 'up' | 'down' | null;

/** A command for the host, which owns the message history and decides how to persist a change. */
export type AssistantAction =
  | { readonly id: string; readonly type: 'edit'; readonly text: string }
  | { readonly id: string; readonly type: 'retry' | 'fork' | 'previous' | 'next' }
  | { readonly id: string; readonly type: 'feedback'; readonly value: AssistantFeedback };

export interface AssistantMessage {
  /** Stable across updates, including incremental responses. */
  readonly id: string;
  readonly role: 'user' | 'assistant';
  /** Plain text, with line breaks preserved. */
  readonly text: string;
  /** Public activity headline and steps only. Do not pass traces, tool inputs or private reasoning. */
  readonly summary?: string;
  readonly tools?: readonly AssistantTool[];
  readonly branch?: AssistantBranch;
  readonly feedback?: AssistantFeedback;
  readonly sources?: readonly AssistantSource[];
  /** Remove this from the message when the application handles the decision. */
  readonly approval?: AssistantApproval;
}

/** Leave Enter to touch keyboards and input methods, including the last composition key in WebKit. */
export function assistantSendKey(
  event: { readonly key: string; readonly shiftKey: boolean; readonly isComposing: boolean; readonly keyCode: number; readonly repeat: boolean },
  coarsePointer: boolean,
): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229 && !event.repeat && !coarsePointer;
}

/** The same commands, order and pressed state in both adapters. */
export function assistantCommands(message: AssistantMessage) {
  const vote = (value: 'up' | 'down') => {
    const pressed = message.feedback === value;
    return {
      name: value, icon: value === 'up' ? 'thumb-up' : 'thumb-down', pressed,
      action: { id: message.id, type: 'feedback', value: pressed ? null : value },
    } as const;
  };
  const fork = { name: 'fork', icon: 'fork', pressed: undefined, action: { id: message.id, type: 'fork' } } as const;
  const retry = { name: 'retry', icon: 'refresh', pressed: undefined, action: { id: message.id, type: 'retry' } } as const;
  return message.role === 'assistant' ? [retry, fork, vote('up'), vote('down')] : [fork];
}
