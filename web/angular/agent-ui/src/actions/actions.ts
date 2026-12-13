import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Message } from '@keanui/agent-core';
import type { Icons } from '@keanui/ui';
import { KeanuCopyFeedback } from '@keanui/ui';

import { agentLabel } from '../labels';

/**
 * What a person may do with a finished answer, in a line under it: copy its text (as the model wrote it, markdown
 * included, one blank line between its parts), with the feedback of `@keanui/ui`: "Answer copied", or the whole text
 * in a field to copy by hand where the clipboard is out of reach. What the application projects goes after it.
 * Only the text parts are copied: no reasoning, no tool call, no file. An answer without text has no copy.
 *
 * Variant: `icons` (`leading` by default: the words; `only`: the icon alone, named and with a tooltip).
 */
@Component({
  selector: 'keanu-agent-actions',
  imports: [KeanuCopyFeedback],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-agent-actions', '[attr.data-icons]': 'shownIcons()' },
  template: `
    @if (copyable(); as value) {
      <keanu-copy-feedback class="keanu-agent-actions-copy" [value]="value" [label]="copy" [copiedMessage]="copied" [manualMessage]="copy" [compact]="shownIcons() === 'only'" />
    }
    <ng-content />
  `,
})
export class KeanuAgentActions {
  readonly message = input.required<Message>();
  readonly icons = input<Icons | undefined>(undefined);

  protected readonly copy = agentLabel('keanu.agentActions.copy');
  protected readonly copied = agentLabel('keanu.agentActions.copied');
  protected readonly shownIcons = computed<Icons>(() => this.icons() ?? 'leading');
  /** The text of the answer, or nothing. */
  protected readonly copyable = computed(() =>
    this.message()
      .parts.flatMap((part) => (part.type === 'text' && part.text !== '' ? [part.text] : []))
      .join('\n\n'),
  );
}
