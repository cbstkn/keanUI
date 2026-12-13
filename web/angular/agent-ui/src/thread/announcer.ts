import { InjectionToken } from '@angular/core';

/** Whoever says the status of the run to assistive technology. */
export interface AgentAnnouncer {
  /** `urgent` for a failure, which an announcer that can interrupt says at once. */
  say(text: string, urgent: boolean): void;
}

/**
 * The announcer of the agent components. Without one, `keanu-agent-thread` says the status in its own region, which is
 * in the page from its first render. An application that has live regions of its own provides this to use them, and
 * the thread's region then stays empty.
 */
export const KEANU_AGENT_ANNOUNCER = new InjectionToken<AgentAnnouncer>('KEANU_AGENT_ANNOUNCER');
