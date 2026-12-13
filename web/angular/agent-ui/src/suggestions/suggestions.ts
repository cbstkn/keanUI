import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { KeanuButton, KeanuIcon } from '@keanui/ui';

import { agentLabel } from '../labels';
import { injectAgentThread } from '../thread/store';

/**
 * First questions to start from, as buttons: from `items`, or from what the conversation offers
 * (`thread.suggestions`, which the server sends). Choosing one sends it as the person's message and says which
 * through `chosen`. While an answer is on its way, or waits for a decision, the buttons are off. Nothing is drawn,
 * not even its name, when there is nothing to suggest. It goes inside the empty state of the list of messages.
 */
@Component({
  selector: 'keanu-agent-suggestions',
  imports: [KeanuButton, KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-agent-suggestions',
    '[attr.role]': "list().length > 0 ? 'group' : null",
    '[attr.aria-label]': 'list().length > 0 ? label : null',
  },
  template: `
    @for (item of list(); track $index) {
      <button type="button" keanuButton class="keanu-agent-suggestions-item keanu-button-plain keanu-chip" [disabled]="busy()" (click)="choose(item)">{{ item }} <keanu-icon name="arrow-forward" /></button>
    }
  `,
})
export class KeanuAgentSuggestions {
  /** The suggestions; the conversation's own without it. */
  readonly items = input<readonly string[] | undefined>(undefined);
  /** A suggestion was chosen and the conversation took it. */
  readonly chosen = output<string>();

  private readonly agent = injectAgentThread();
  protected readonly label = agentLabel('keanu.agentSuggestions.label');
  protected readonly list = computed(() => this.items() ?? this.agent.thread().suggestions);
  protected readonly busy = computed(() => this.agent.status() !== 'idle' && this.agent.status() !== 'error');

  protected choose(text: string): void {
    const controller = this.agent.controller;
    const before = controller.getSnapshot();
    const sending = this.agent.send({ text });
    // A failure of the run is the thread's to show; a refusal changes nothing and is not said as chosen.
    sending.catch(() => undefined);
    if (controller.getSnapshot() !== before) this.chosen.emit(text);
  }
}
