import { inject, InjectionToken, type Provider } from '@angular/core';
import { DEFAULT_POLICY, type RenderPolicy } from '@keanui/agent-markdown';

/** The choices of an application for every agent component under it; each has a default. */
export interface AgentUiOptions {
  /** What markdown may become: links, images, math, limits. Closed by default (`DEFAULT_POLICY`). */
  readonly policy?: RenderPolicy;
  /** Whether the reasoning of the model is shown collapsed, or not at all. */
  readonly reasoning?: 'collapsed' | 'hidden';
  /** The level of the heading of each message, for the outline of the page around the thread. */
  readonly headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** How many messages the list shows before "show earlier". */
  readonly pageSize?: number;
}

export const AGENT_UI_DEFAULTS: Required<AgentUiOptions> = { policy: DEFAULT_POLICY, reasoning: 'collapsed', headingLevel: 3, pageSize: 50 };

const KEANU_AGENT_UI_OPTIONS = new InjectionToken<AgentUiOptions>('KEANU_AGENT_UI_OPTIONS', { providedIn: 'root', factory: () => ({}) });

/** The options of the agent components of an application, or of one component's subtree: `providers: [provideAgentUi({ reasoning: 'hidden' })]`. */
export function provideAgentUi(options: AgentUiOptions): Provider {
  return { provide: KEANU_AGENT_UI_OPTIONS, useValue: options };
}

/** The options in force where it is called, the defaults filled in. */
export function injectAgentUi(): Required<AgentUiOptions> {
  const given = inject(KEANU_AGENT_UI_OPTIONS);
  return {
    policy: given.policy ?? AGENT_UI_DEFAULTS.policy,
    reasoning: given.reasoning ?? AGENT_UI_DEFAULTS.reasoning,
    headingLevel: given.headingLevel ?? AGENT_UI_DEFAULTS.headingLevel,
    pageSize: given.pageSize ?? AGENT_UI_DEFAULTS.pageSize,
  };
}
