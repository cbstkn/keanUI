import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ReasoningPart } from '@keanui/agent-core';

import { agentLabel } from '../labels';
import { injectAgentUi } from '../thread/options';

/**
 * What the model said while it thought: a disclosure that is closed, whose line says "Thinking…" while it arrives and
 * "Thought for 4 s" afterwards (from the two times the stream gave; only "Thought" without them). The text is shown
 * as plain text, wrapped as it came: markup in it is characters. The opaque value that comes with it is never read.
 * With `provideAgentUi({ reasoning: 'hidden' })` nothing is drawn at all. It is not a live region: the reader opens
 * it when they want it, and what arrives in it is not announced.
 */
@Component({
  selector: 'keanu-agent-reasoning, div[kAgentReasoning]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reasoning.html',
})
export class KeanuAgentReasoning {
  readonly part = input.required<ReasoningPart>();

  protected readonly shown = injectAgentUi().reasoning !== 'hidden';
  protected readonly thinking = agentLabel('keanu.agentReasoning.thinking');
  protected readonly thoughtDone = agentLabel('keanu.agentReasoning.thoughtDone');
  /** How long it thought, in whole seconds and never none; null when the stream did not say. */
  protected readonly seconds = computed(() => {
    const { startedAt, endedAt } = this.part();
    return startedAt === undefined || endedAt === undefined ? null : Math.max(1, Math.round((endedAt - startedAt) / 1000));
  });

  protected thought(seconds: number): string {
    return agentLabel('keanu.agentReasoning.thought', { SECONDS: seconds });
  }
}
