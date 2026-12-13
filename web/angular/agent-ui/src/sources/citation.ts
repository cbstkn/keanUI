import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, output } from '@angular/core';
import { checkUrl } from '@keanui/agent-markdown';

import { agentLabel } from '../labels';
import type { CitationActivation } from '../markdown/markdown';
import { injectAgentUi } from '../thread/options';
import { injectAgentThreadIfAny } from '../thread/store';
import { injectSourceContext } from './selection';

/**
 * The marker of a source in the text of an answer: a toggle button that shows the number of its source and is named
 * by it ("Source 1: Price list"), pressed while that source is the one the reader asked for. Its tooltip shows the
 * title and the origin of the source (`[keanuTooltip]="chip.tooltip()"` beside it, as the markdown of an answer does).
 * Pressing it selects its source in the conversation, which marks the passages the source supports and opens the
 * source panel where there is one (`keanu-agent-sources`).
 *
 * A class on a button, not an element: the text of an answer holds only the elements markdown may become.
 */
@Component({
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button.keanu-agent-citation',
  exportAs: 'keanuAgentCitation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.aria-label]': 'label()',
    '[attr.aria-pressed]': 'pressed() ? "true" : "false"',
    '(click)': 'activate()',
  },
  template: `<span class="keanu-agent-citation-number" aria-hidden="true">{{ number() }}</span>`,
})
export class KeanuAgentCitation {
  readonly number = input.required<number>();
  readonly sourceId = input.required<string>();
  /** The marker was pressed. */
  readonly activated = output<CitationActivation>();

  private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly agent = injectAgentThreadIfAny();
  private readonly context = injectSourceContext();
  private readonly links = injectAgentUi().policy.links;
  private readonly source = computed(() => {
    const sources = this.agent?.thread().sources ?? {};
    const id = this.sourceId();
    return Object.hasOwn(sources, id) ? sources[id] : undefined;
  });
  protected readonly label = computed(() => {
    const title = this.source()?.title.trim() ?? '';
    return title === ''
      ? agentLabel('keanu.agentCitation.labelUntitled', { NUMBER: this.number() })
      : agentLabel('keanu.agentCitation.label', { NUMBER: this.number(), TITLE: title });
  });
  /** The words of the tooltip: the title and where the source comes from; its name alone when it has no origin. */
  readonly tooltip = computed(() => {
    const source = this.source();
    const title = source?.title.trim() ?? '';
    const origin = source?.origin?.trim() || (source ? (checkUrl(source.uri, this.links)?.host ?? '') : '');
    return title !== '' && origin !== '' ? agentLabel('keanu.agentCitation.tooltip', { TITLE: title, ORIGIN: origin }) : '';
  });
  protected readonly pressed = computed(() => {
    const selected = this.context.selection?.selected();
    const messageId = this.context.scope?.message().id;
    return selected !== null && selected !== undefined && selected.sourceId === this.sourceId() && selected.messageId === messageId;
  });

  protected activate(): void {
    const scope = this.context.scope;
    if (scope && this.context.selection) {
      this.context.selection.activate({ messageId: scope.message().id, sourceId: this.sourceId(), number: this.number() }, this.element);
    }
    this.activated.emit({ sourceId: this.sourceId(), number: this.number() });
  }
}
