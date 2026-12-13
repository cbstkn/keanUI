import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, output, type Signal } from '@angular/core';
import type { Source } from '@keanui/agent-core';
import { citationNumbers, locatorText } from '@keanui/agent-core/view';
import { checkUrl, type CheckedLink } from '@keanui/agent-markdown';
import { KeanuButton, KeanuDialogContent, KeanuDialogTitle, KeanuSheets, type Width } from '@keanui/ui';

import { agentLabel } from '../labels';
import { KeanuAgentLinkDialog, type LinkQuestion } from '../markdown/link-dialog';
import { injectAgentUi } from '../thread/options';
import { injectAgentThread } from '../thread/store';
import { AgentSourceSelection, type SourceSelection } from './selection';

/** A source the panel opened on, and the marker that asked for it. */
export interface SourceOpened {
  readonly source: Source;
  readonly citation: SourceSelection;
}

/** One source of the panel, as it is drawn. */
interface SourceItem {
  readonly source: Source;
  readonly number: number;
  readonly title: string;
  readonly origin: string;
  readonly quotes: readonly string[];
  readonly locators: readonly string[];
  /** Where the source may be opened: only an address the policy accepts. */
  readonly link: CheckedLink | null;
  readonly current: boolean;
}

interface PanelData {
  readonly items: Signal<readonly SourceItem[]>;
  readonly width: Width;
  readonly open: (item: SourceItem) => void;
}

/**
 * What an answer rests on, as a panel: a side sheet of `@keanui/ui` from 600 px up, a bottom sheet on a phone (by the
 * sheet's own rule). It lists the sources the message cites, in the numbers of its markers, the one asked for
 * current. Each says its title, where it comes from, what it says, the passages the answer cites and where they are,
 * all as text; and a link to it only when its address passes the policy, through the same question as a link of an
 * answer.
 */
@Component({
  selector: 'keanu-agent-sources-panel',
  imports: [KeanuButton, KeanuDialogTitle, KeanuDialogContent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="keanu-agent-sources" [attr.data-width]="data.width">
      <div class="keanu-dialog-header">
        <h2 keanuDialogTitle>{{ title }}</h2>
        <button type="button" keanuButton icon="close" icons="only" class="keanu-dialog-close" [attr.aria-label]="close" (click)="ref.close()">{{ close }}</button>
      </div>
      <div keanuDialogContent>
        @if (data.items().length === 0) {
          <p>{{ empty }}</p>
        } @else {
          <ul class="keanu-agent-sources-list" role="list">
            @for (item of data.items(); track item.source.id) {
              <li class="keanu-agent-sources-item" [attr.aria-current]="item.current ? 'true' : null" [attr.tabindex]="item.current ? -1 : null">
                <h3 class="keanu-agent-sources-title">{{ item.title }}</h3>
                @if (item.origin) {
                  <p class="keanu-agent-sources-origin">{{ originWords(item.origin) }}</p>
                }
                @if (item.source.snippet) {
                  <p class="keanu-agent-sources-snippet">{{ item.source.snippet }}</p>
                }
                @for (quote of item.quotes; track $index) {
                  <blockquote class="keanu-agent-sources-quote"><span class="keanu-visually-hidden">{{ quoteLabel }}: </span>{{ quote }}</blockquote>
                }
                @for (place of item.locators; track $index) {
                  <p class="keanu-agent-sources-locator">{{ locatorWords(place) }}</p>
                }
                @if (item.link; as link) {
                  @if (asks(link)) {
                    <button type="button" keanuButton class="keanu-agent-sources-open" (click)="data.open(item)">{{ openWords(item.title) }}</button>
                  } @else {
                    <a keanuButton class="keanu-agent-sources-open" [attr.href]="link.href" rel="noopener noreferrer" referrerpolicy="no-referrer">{{ openWords(item.title) }}</a>
                  }
                } @else {
                  <p>{{ noLink }}</p>
                }
              </li>
            }
          </ul>
        }
      </div>
    </div>
  `,
})
export class KeanuAgentSourcesPanel {
  protected readonly data = inject<PanelData>(DIALOG_DATA);
  protected readonly ref = inject(DialogRef);
  private readonly confirmExternal = injectAgentUi().policy.links.confirmExternal;
  protected readonly title = agentLabel('keanu.agentSources.title');
  protected readonly close = agentLabel('keanu.agentSources.close');
  protected readonly empty = agentLabel('keanu.agentSources.empty');
  protected readonly quoteLabel = agentLabel('keanu.agentSources.quote');
  protected readonly noLink = agentLabel('keanu.agentSources.noLink');

  protected asks(link: CheckedLink): boolean {
    return link.external && link.host !== '' && this.confirmExternal;
  }
  protected originWords(origin: string): string {
    return agentLabel('keanu.agentSources.origin', { ORIGIN: origin });
  }
  protected locatorWords(place: string): string {
    return agentLabel('keanu.agentSources.locator', { LOCATOR: place });
  }
  protected openWords(title: string): string {
    return agentLabel('keanu.agentSources.open', { TITLE: title });
  }
}

/**
 * The source panel of a conversation: placed once inside `keanu-agent-thread`, it draws nothing until a marker of a
 * source is pressed, then opens on the sources of that marker's message with its source current. Closing it gives
 * the focus back to the marker. `opened` says which source was opened, for the application's own use.
 *
 * Variant: `width` (`narrow`, `regular`, `wide`) of the side sheet.
 */
@Component({
  selector: 'keanu-agent-sources',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ``,
})
export class KeanuAgentSources {
  readonly width = input<Width | undefined>(undefined);
  readonly opened = output<SourceOpened>();

  private readonly agent = injectAgentThread();
  private readonly selection = inject(AgentSourceSelection);
  private readonly sheets = inject(KeanuSheets);
  private readonly links = injectAgentUi().policy.links;
  private ref: DialogRef<unknown, KeanuAgentSourcesPanel> | null = null;

  /** The sources of the message of the selection, in the numbers of its markers. */
  private readonly items = computed<readonly SourceItem[]>(() => {
    const selected = this.selection.selected();
    const thread = this.agent.thread();
    const message = selected && Object.hasOwn(thread.messages, selected.messageId) ? thread.messages[selected.messageId] : undefined;
    if (!selected || !message) return [];
    const citations = message.parts.flatMap((part) => (part.type === 'text' ? part.citations : []));
    return [...citationNumbers(message)].flatMap(([sourceId, number]) => {
      const source = Object.hasOwn(thread.sources, sourceId) ? thread.sources[sourceId] : undefined;
      if (!source) return [];
      const cited = citations.filter((citation) => citation.sourceId === sourceId);
      const link = checkUrl(source.uri, this.links);
      return [
        {
          source,
          number,
          title: source.title.trim() || agentLabel('keanu.agentSources.untitled'),
          origin: source.origin?.trim() || (link?.host ?? ''),
          quotes: [...new Set(cited.flatMap((citation) => (citation.quote ? [citation.quote] : [])))],
          locators: [...new Set(cited.flatMap((citation) => (citation.locator ? [locatorText(citation.locator)] : []).filter((place) => place !== '')))],
          link,
          current: sourceId === selected.sourceId,
        },
      ];
    });
  });

  constructor() {
    const stop = this.selection.listen((selection, trigger) => this.open(selection, trigger));
    inject(DestroyRef).onDestroy(() => {
      stop();
      this.ref?.close();
    });
  }

  private open(selection: SourceSelection, trigger: HTMLElement | null): void {
    const source = this.items().find((item) => item.current)?.source;
    if (!source) return;
    // A panel that is open already shows the new selection: its items follow it.
    if (!this.ref) {
      const width = this.width();
      const data: PanelData = { items: this.items, width: width ?? 'regular', open: (item) => this.ask(item) };
      const ref = this.sheets.openSideSheet<unknown, PanelData, KeanuAgentSourcesPanel>(KeanuAgentSourcesPanel, data, {
        ...(width ? { width } : {}),
        autoFocus: '[aria-current="true"]',
        restoreFocus: trigger ?? true,
      });
      this.ref = ref;
      ref.closed.subscribe(() => {
        this.ref = null;
        this.selection.clear();
        // The CDK gives the focus back too, after its exit; this is at once, and where the person pressed.
        trigger?.focus();
      });
    }
    this.opened.emit({ source, citation: selection });
  }

  /** The address of a source leaves the application: asked about first, as a link of an answer is. */
  private ask(item: SourceItem): void {
    if (!item.link) return;
    this.sheets.openDialog<boolean, LinkQuestion, KeanuAgentLinkDialog>(
      KeanuAgentLinkDialog,
      { href: item.link.href, host: item.link.host },
      { role: 'alertdialog', autoFocus: '[data-keanu-cancel]', width: 'narrow' },
    );
  }
}
