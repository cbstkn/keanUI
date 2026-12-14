import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { placeHeadings, type SafeInline, type SafeListItem, type SafeNode } from '@keanui/agent-markdown';
import { KeanuTooltip } from '@keanui/ui';

import { agentLabel } from '../labels';
import { KeanuAgentCitation } from '../sources/citation';
import { injectSourceContext } from '../sources/selection';
import { KeanuAgentTemplateOf } from './typed-template';

/** A link of the tree. */
export type SafeLink = Extract<SafeInline, { readonly type: 'link' }>;
/** A marker of a source in the text. */
export type SafeCitation = Extract<SafeInline, { readonly type: 'citation' }>;

const NO_NODES: readonly SafeNode[] = [];
const NO_ITEMS: readonly SafeListItem[] = [];

/**
 * One block of an answer's markdown, drawn from its tree: every element is written in this template, every text is
 * an interpolation, and a kind the template does not name draws nothing. No string ever becomes markup. A block that
 * has closed keeps its tree (the same object), so it is not checked again while the text after it grows.
 *
 * A heading is placed under the heading of its message (`base`) and keeps its own level for the look. A link that
 * leaves the application is a button, which asks first (`linkActivated`); one that stays is a plain link. An image
 * the policy does not allow is its words. Code, tables and formulas scroll inside their own focusable region.
 */
@Component({
  // A class on a plain element: the page holds no element of ours inside an answer, only the elements the tree may become.
  selector: '.keanu-agent-markdown-block',
  imports: [NgTemplateOutlet, KeanuAgentTemplateOf, KeanuAgentCitation, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './block.html',
})
export class KeanuAgentMarkdownBlock {
  /** The tree of the block. The same array means the same block: nothing is drawn again. */
  readonly nodes = input.required<readonly SafeNode[]>();
  /** The level of the heading the answer is under: a heading of the answer is placed below it. */
  readonly base = input(3);
  /** The level of the heading before this block (the message's own before the first): no heading skips a level from it. */
  readonly after = input<number | undefined>(undefined);
  /** Whether a link that leaves the application asks before it opens. */
  readonly confirmExternal = input(true);
  readonly linkActivated = output<SafeLink>();
  readonly citationActivated = output<SafeCitation>();

  /** The types the two templates are checked against. */
  protected readonly NODES = NO_NODES;
  protected readonly ITEMS = NO_ITEMS;
  protected readonly tableLabel = agentLabel('keanu.agentMarkdown.table');
  protected readonly mathLabel = agentLabel('keanu.agentMarkdown.math');
  protected readonly externalLabel = agentLabel('keanu.agentMarkdown.externalLink');
  protected readonly blockedWhy = agentLabel('keanu.agentMarkdown.imageBlockedWhy');
  protected readonly taskDone = agentLabel('keanu.agentMarkdown.taskDone');
  protected readonly taskOpen = agentLabel('keanu.agentMarkdown.taskOpen');

  /** Where each heading of the block sits in the outline of the page. */
  private readonly places = computed(() => placeHeadings(this.nodes(), this.base(), this.after() ?? this.base()).levels);

  /** The level of the element of a heading: below the message's own, one at most below the heading before it, never past 6. */
  protected level(node: SafeNode): number {
    return this.places().get(node) ?? 6;
  }

  /** A link to another site asks first, where the policy says so. A link that writes a message has no site to show: the mail program asks. */
  protected asks(link: SafeLink): boolean {
    return link.external && link.host !== '' && this.confirmExternal();
  }

  protected codeLabel(language: string | undefined): string {
    return language ? agentLabel('keanu.agentMarkdown.codeLanguage', { LANGUAGE: language }) : agentLabel('keanu.agentMarkdown.code');
  }

  protected blockedLabel(alt: string): string {
    return alt.trim() === '' ? agentLabel('keanu.agentMarkdown.imageBlockedNoAlt') : agentLabel('keanu.agentMarkdown.imageBlocked', { ALT: alt });
  }

  private readonly sources = injectSourceContext();

  /** A cited passage is marked while one of its sources is the one the reader asked for, in this message. */
  protected active(sourceIds: readonly string[]): 'true' | null {
    const selected = this.sources.selection?.selected();
    if (!selected || selected.messageId !== this.sources.scope?.message().id) return null;
    return sourceIds.includes(selected.sourceId) ? 'true' : null;
  }
}
