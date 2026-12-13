import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { KeanuButton, KeanuEmptyState } from '@keanui/ui';

import { agentLabel } from '../labels';
import { KeanuAgentMessage } from '../message/message';
import { KeanuAgentSuggestions } from '../suggestions/suggestions';
import { FOLLOWING, scrollPolicy, type ScrollEvent } from '@keanui/agent-core/view';
import { injectAgentUi } from '../thread/options';
import { injectAgentThread } from '../thread/store';

/**
 * The messages of the conversation, oldest first, in a region that is the scroll area when they do not fit: it then
 * takes the keyboard focus, so the arrow keys scroll it. The list follows the end of an answer as it grows, until the
 * reader scrolls away; it then stays where the reader put it and offers "Jump to latest". Nothing that arrives moves
 * the focus. A long conversation shows its latest messages (`pageSize` of `provideAgentUi`) and a button for the
 * earlier ones. While there is no message yet it shows what is put inside it (an empty state, suggestions), or an
 * invitation of its own.
 */
@Component({
  selector: 'keanu-agent-messages',
  imports: [KeanuButton, KeanuAgentMessage, KeanuAgentSuggestions, KeanuEmptyState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-agent-messages',
    role: 'region',
    '[attr.aria-label]': 'label',
    '[attr.tabindex]': "overflowing() ? '0' : '-1'",
    '[attr.data-keanu-following]': 'scroll().following',
    '(scroll)': 'scrolled()',
  },
  template: `
    @if (earlier() > 0) {
      <button type="button" keanuButton class="keanu-agent-messages-earlier" (click)="showEarlier()">{{ earlierLabel() }}</button>
    }
    @if (shown().length === 0) {
      <div class="keanu-agent-messages-empty">
        <ng-content>
          <keanu-empty-state kind="first-use" icons="none" [title]="emptyTitle" [headingLevel]="emptyLevel()">{{ emptyHelp }}<keanu-agent-suggestions /></keanu-empty-state>
        </ng-content>
      </div>
    }
    <div #list class="keanu-agent-messages-list">
      @for (message of shown(); track message.id) {
        <keanu-agent-message [message]="message" [headingLevel]="level()" />
      }
    </div>
    <button type="button" keanuButton class="keanu-agent-messages-latest" [hidden]="scroll().following" (click)="jump()">
      {{ scroll().unseen ? latestUnseen : latest }}
    </button>
  `,
})
export class KeanuAgentMessages {
  /** The level of the heading of each message; the application's (`provideAgentUi`) without it. */
  readonly headingLevel = input<2 | 3 | 4 | 5 | 6 | undefined>(undefined);

  private readonly agent = injectAgentThread();
  private readonly options = injectAgentUi();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  protected readonly label = agentLabel('keanu.agentMessages.region');
  protected readonly latest = agentLabel('keanu.agentMessages.latest');
  protected readonly latestUnseen = agentLabel('keanu.agentMessages.latestUnseen');
  protected readonly emptyTitle = agentLabel('keanu.agentMessages.emptyTitle');
  protected readonly emptyHelp = agentLabel('keanu.agentMessages.emptyHelp');

  protected readonly level = computed(() => this.headingLevel() ?? this.options.headingLevel);
  /** The empty state has headings of level 2 to 4. */
  protected readonly emptyLevel = computed(() => Math.min(this.level(), 4));
  /** What the conversation shows: a system message is the application's instruction to the model, not a turn of it. */
  private readonly messages = computed(() => this.agent.path().filter((message) => message.role !== 'system'));
  /** How many of the latest messages are shown. */
  private readonly limit = signal(this.options.pageSize);
  protected readonly shown = computed(() => this.messages().slice(-this.limit()));
  /** How many earlier messages the next press shows. */
  protected readonly earlier = computed(() => Math.min(this.options.pageSize, this.messages().length - this.shown().length));
  protected readonly earlierLabel = computed(() => agentLabel('keanu.agentMessages.earlier', { COUNT: this.earlier() }));

  protected readonly scroll = signal(FOLLOWING);
  /** The messages do not fit: the region scrolls, so the keyboard must reach it. */
  protected readonly overflowing = signal(false);

  constructor() {
    // The reader's own message is always brought into view, wherever the list was.
    let last = untracked(() => this.agent.thread().head);
    effect(() => {
      const thread = this.agent.thread();
      const head = thread.head;
      if (head === last) return;
      last = head;
      const message = head === null ? undefined : thread.messages[head];
      if (message?.role === 'user' && message.pending) untracked(() => this.apply({ type: 'sent' }));
    });

    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      // A conversation that is opened starts at its latest message; a page that scrolls is left where it is.
      this.measure();
      if (this.overflowing()) this.toEnd();
      else this.scrolled();
      let observed = false;
      // Whatever makes the content taller (text that arrives, a card that opens) is one event: it grew.
      const observer = new ResizeObserver(() => {
        this.measure();
        // The first call only reports the sizes as they are.
        if (observed) this.apply({ type: 'grew' });
        observed = true;
      });
      observer.observe(this.list().nativeElement);
      // In the flow layout the page scrolls, not the region.
      const view = this.host.ownerDocument.defaultView;
      const onScroll = (): void => this.scrolled();
      view?.addEventListener('scroll', onScroll, { passive: true });
      destroyed.onDestroy(() => {
        observer.disconnect();
        view?.removeEventListener('scroll', onScroll);
      });
    });
  }

  private measure(): void {
    this.overflowing.set(this.host.scrollHeight > this.host.clientHeight + 1);
  }

  /** How far the end of the list is below what the reader sees, in the region or, when the page scrolls, in the page. */
  private fromEnd(): number {
    if (this.overflowing()) return this.host.scrollHeight - this.host.scrollTop - this.host.clientHeight;
    const view = this.host.ownerDocument.defaultView;
    return view ? Math.max(0, this.host.getBoundingClientRect().bottom - view.innerHeight) : 0;
  }

  private toEnd(): void {
    if (this.overflowing()) this.host.scrollTop = this.host.scrollHeight;
    else this.list().nativeElement.scrollIntoView({ block: 'end' });
  }

  private apply(event: ScrollEvent): void {
    const next = scrollPolicy(this.scroll(), event);
    const before = this.scroll();
    if (next.state.following !== before.following || next.state.unseen !== before.unseen) this.scroll.set(next.state);
    if (next.scrollToEnd) this.toEnd();
  }

  protected scrolled(): void {
    this.apply({ type: 'scrolled', fromEnd: this.fromEnd() });
  }

  /** The reader asked for the latest: the list goes there, and the focus stays in the region the button was in. */
  protected jump(): void {
    this.apply({ type: 'jump' });
    this.host.focus({ preventScroll: true });
  }

  /** Shows a page of earlier messages above the ones on screen, which stay where they are. */
  protected showEarlier(): void {
    const height = this.host.scrollHeight;
    const more = this.earlier() < this.messages().length - this.shown().length;
    this.limit.update((limit) => limit + this.options.pageSize);
    afterNextRender(
      () => {
        this.host.scrollTop += this.host.scrollHeight - height;
        // The button is gone with the last page: the focus it had stays in the region.
        if (!more) this.host.focus({ preventScroll: true });
      },
      { injector: this.injector },
    );
  }
}
