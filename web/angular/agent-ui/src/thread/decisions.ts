import { InjectionToken, type Signal } from '@angular/core';

import type { Decision } from '@keanui/agent-core/view';

/**
 * What the thread does with the decisions of its approval cards: it keeps one per open interrupt and sends them all
 * in one answer, at once when there is one interrupt, on "Send decisions" when there are several. It also says the
 * end of a card's time once, in the status region of the conversation.
 */
export interface AgentDecisions {
  /** The decisions made so far, by interrupt id. */
  readonly decisions: Signal<ReadonlyMap<string, Decision>>;
  decide(interruptId: string, decision: Decision): void;
  /** Drops a decision that can no longer be sent (its request expired before the answer went). */
  forget(interruptId: string): void;
  say(text: string): void;
}

export const KEANU_AGENT_DECISIONS = new InjectionToken<AgentDecisions>('KEANU_AGENT_DECISIONS');
