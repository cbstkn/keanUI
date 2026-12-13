import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { createMarkdownStream, levelsBefore, type CitationRange, type UpdateOptions } from '@keanui/agent-markdown';
import { KeanuSheets } from '@keanui/ui';

import { injectAgentUi } from '../thread/options';
import { KeanuAgentMarkdownBlock, type SafeCitation, type SafeLink } from './block';
import { KeanuAgentLinkDialog, type LinkQuestion } from './link-dialog';

/** The source whose marker was pressed, and the number the marker shows. */
export interface CitationActivation {
  readonly sourceId: string;
  readonly number: number;
}

/**
 * The text of an answer, as markdown, while it arrives and after. The text is cut into blocks; a block that has
 * closed is parsed once and drawn once, and only the last, open one is parsed again as it grows, its unfinished
 * markers closed so that none shows. What is drawn is a closed set of elements, under the policy of
 * `provideAgentUi`: links to https and mailto only, another site only after a question that shows its real host,
 * images not loaded unless the policy lists where they may come from, no markup from the text.
 *
 * The element is not a live region, and nothing in it is: the status region of the thread speaks for the run.
 */
@Component({
  selector: 'keanu-agent-markdown',
  imports: [KeanuAgentMarkdownBlock],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-agent-markdown', '[attr.data-keanu-streaming]': 'streaming() || null' },
  template: `
    @for (block of blocks(); track block.key) {
      <div
        class="keanu-agent-markdown-block"
        [nodes]="block.nodes"
        [base]="options.headingLevel"
        [after]="before()[$index]"
        [confirmExternal]="options.policy.links.confirmExternal"
        (linkActivated)="ask($event)"
        (citationActivated)="cite($event)"
      ></div>
    }
  `,
})
export class KeanuAgentMarkdown {
  readonly text = input.required<string>();
  /** The text is still arriving. */
  readonly streaming = input(false, { transform: booleanAttribute });
  /** The passages a source supports, as offsets in the text. */
  readonly citations = input<readonly CitationRange[]>([]);
  /** The number of each source; by order of first appearance in this text without it. */
  readonly numberOf = input<((sourceId: string) => number) | undefined>(undefined);
  /** A marker of a source was pressed. */
  readonly citationActivated = output<CitationActivation>();

  protected readonly options = injectAgentUi();
  private readonly sheets = inject(KeanuSheets);
  private readonly stream = createMarkdownStream(this.options.policy);
  /** The blocks of the text. The stream keeps what it parsed: a block that did not change is the same object. */
  protected readonly blocks = computed(() => {
    const numberOf = this.numberOf();
    const options: UpdateOptions = { streaming: this.streaming(), citations: this.citations(), ...(numberOf ? { numberOf } : {}) };
    return this.stream.update(this.text(), options);
  });

  /** The level of the heading before each block, so that no heading of the answer skips a level (`model/headings`). */
  protected readonly before = computed(() => levelsBefore(this.blocks().map((block) => block.nodes), this.options.headingLevel));

  /** Asks before the link opens; the answer is the reader's press on the link of the dialog, or on "Stay here". */
  protected ask(link: SafeLink): void {
    this.sheets.openDialog<boolean, LinkQuestion, KeanuAgentLinkDialog>(
      KeanuAgentLinkDialog,
      { href: link.href, host: link.host },
      { role: 'alertdialog', autoFocus: '[data-keanu-cancel]', width: 'narrow' },
    );
  }

  protected cite(citation: SafeCitation): void {
    this.citationActivated.emit({ sourceId: citation.sourceId, number: citation.number });
  }
}
