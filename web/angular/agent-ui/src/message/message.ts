import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, forwardRef, input, output, type Type } from '@angular/core';
import type { FilePart, Message, Part } from '@keanui/agent-core';
import { citationNumbers } from '@keanui/agent-core/view';
import { KeanuButton, KeanuNotice } from '@keanui/ui';

import { KeanuAgentBranches } from '../actions/branches';
import { agentLabel } from '../labels';
import { KeanuAgentMarkdown, type CitationActivation } from '../markdown/markdown';
import { KEANU_AGENT_MESSAGE } from '../sources/selection';
import { injectAgentUi } from '../thread/options';
import { injectAgentThread } from '../thread/store';
import { MESSAGE_ACTIONS, PART_RENDERERS } from './parts';

/** How an answer that did not finish ended, for the styles. */
type Ending = 'stopped' | 'truncated' | 'error';

/**
 * One message of the conversation: an article with a heading that names who speaks ("You", "Assistant"), hidden on
 * screen. The person's own words are shown as they were written; an answer's text is markdown
 * (`keanu-agent-markdown`), and its other parts are drawn by the component of their kind. An answer that did not
 * finish says how it ended: a line for one that was stopped, a notice for one that failed or was cut short, with
 * "Try again" on the last message. The notice is not a live region: the status region of the thread says a failure
 * once. A finished answer that cites sources says how many.
 */
@Component({
  selector: 'keanu-agent-message',
  imports: [KeanuAgentBranches, KeanuAgentMarkdown, KeanuButton, KeanuNotice, NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The markers of sources and the passages they support are in this message.
  providers: [{ provide: KEANU_AGENT_MESSAGE, useExisting: forwardRef(() => KeanuAgentMessage) }],
  host: {
    class: 'keanu-agent-message',
    role: 'article',
    '[attr.data-keanu-role]': 'role()',
    '[attr.data-keanu-end]': 'ending()',
    '[attr.data-keanu-pending]': 'pending() || null',
    '[attr.aria-busy]': 'pending() || null',
  },
  template: `
    <span class="keanu-agent-message-heading" role="heading" [attr.aria-level]="level()">{{ heading() }}</span>
    @if (pending()) {
      <span class="keanu-visually-hidden">{{ pendingLabel }}</span>
    }
    <div class="keanu-agent-message-body">
      @for (part of message().parts; track part.type + ':' + part.id) {
        @switch (part.type) {
          @case ('text') {
            @if (role() === 'user') {
              <p class="keanu-agent-message-text">{{ part.text }}</p>
            } @else {
              <keanu-agent-markdown
                [text]="part.text"
                [streaming]="part.streaming"
                [citations]="part.citations"
                [numberOf]="numberOf()"
                (citationActivated)="citationActivated.emit({ messageId: message().id, sourceId: $event.sourceId, number: $event.number })"
              />
            }
          }
          @case ('file') {
            <p class="keanu-agent-message-file">{{ attachment(part) }}</p>
          }
          @default {
            @if (renderer(part); as component) {
              <ng-container *ngComponentOutlet="component; inputs: { part }" />
            }
          }
        }
      }
    </div>
    @if (ending(); as end) {
      <div class="keanu-agent-message-end">
        @if (end === 'stopped') {
          {{ stopped }}
        } @else {
          <keanu-notice [tone]="end === 'error' ? 'error' : 'warning'" [announce]="false" [message]="end === 'error' ? failed : truncated">
            @if (retryable()) {
              <button type="button" keanuButton icon="refresh" (click)="retry()">{{ retryLabel }}</button>
            }
          </keanu-notice>
        }
      </div>
    }
    @if (grounding(); as note) {
      <p class="keanu-agent-message-grounding">{{ note }}</p>
    }
    @if (agent.branches && !pending()) {
      <keanu-agent-branches [message]="message()" />
    }
    @if (finished()) {
      <div class="keanu-agent-message-actions">
        @if (actions; as component) {
          <ng-container *ngComponentOutlet="component; inputs: { message: message() }" />
        }
      </div>
    }
  `,
})
export class KeanuAgentMessage {
  readonly message = input.required<Message>();
  /** The level of the heading; the application's (`provideAgentUi`) without it. */
  readonly headingLevel = input<2 | 3 | 4 | 5 | 6 | undefined>(undefined);
  /** A marker of a source in the text was pressed. */
  readonly citationActivated = output<CitationActivation & { readonly messageId: string }>();

  protected readonly agent = injectAgentThread();
  private readonly options = injectAgentUi();
  protected readonly actions = MESSAGE_ACTIONS;
  protected readonly pendingLabel = agentLabel('keanu.agentMessage.pending');
  protected readonly stopped = agentLabel('keanu.agentMessage.stopped');
  protected readonly truncated = agentLabel('keanu.agentMessage.truncated');
  protected readonly failed = agentLabel('keanu.agentMessage.failed');
  protected readonly retryLabel = agentLabel('keanu.agentMessage.retry');

  protected readonly level = computed(() => this.headingLevel() ?? this.options.headingLevel);
  /** Whoever wrote it for the reader: an answer is the assistant's, whatever role the stream gave it. */
  protected readonly role = computed(() => (this.message().role === 'user' ? 'user' : 'assistant'));
  protected readonly heading = computed(() => agentLabel(this.role() === 'user' ? 'keanu.agentMessage.roleUser' : 'keanu.agentMessage.roleAssistant'));
  /**
   * An answer is still arriving while it has no end, it is the last message and its run is going: an answer of a
   * conversation that was restored may have no end and is not arriving. A question is pending until the server has it.
   */
  protected readonly pending = computed(() => {
    const message = this.message();
    if (message.role === 'user') return message.pending === true;
    // A finished answer reads nothing of the thread, so a frame that arrives does not reach it.
    if (message.end !== undefined) return false;
    const status = this.agent.status();
    const going = status === 'submitted' || status === 'streaming' || status === 'reconnecting';
    return going && this.agent.thread().head === message.id;
  });
  protected readonly ending = computed<Ending | null>(() => {
    const message = this.message();
    if (message.end === 'stopped' || message.end === 'truncated' || message.end === 'error') return message.end;
    // A question the server refused is kept, marked, so that it can be sent again.
    return message.error ? 'error' : null;
  });
  protected readonly finished = computed(() => this.role() === 'assistant' && !this.pending());
  /** Only the last message can be tried again, and only while the run is at rest on its failure. */
  protected readonly retryable = computed(() => this.agent.thread().head === this.message().id && this.agent.status() === 'error');
  private readonly numbers = computed(() => citationNumbers(this.message()), {
    equal: (a, b) => a.size === b.size && [...a].every(([source, number]) => b.get(source) === number),
  });
  protected readonly numberOf = computed(() => {
    const numbers = this.numbers();
    return (sourceId: string): number => numbers.get(sourceId) ?? 0;
  });
  /**
   * The note under a finished answer: how many sources it rests on; and, when the server says its support is not
   * whole, that only part is supported, that its sources disagree, or that it rests on none, with the limits the
   * server named (its words, as text).
   */
  protected readonly grounding = computed(() => {
    if (!this.finished() || this.message().end !== 'complete') return null;
    const sources = this.numbers().size;
    const groundings = this.message().parts.flatMap((part) => (part.type === 'text' && part.grounding ? [part.grounding] : []));
    const has = (...statuses: string[]): boolean => groundings.some((grounding) => statuses.includes(grounding.status));
    const words: string[] = [];
    if (sources > 0) words.push(agentLabel('keanu.agentMessage.groundingSources', { COUNT: sources }));
    if (has('conflicting')) words.push(agentLabel('keanu.agentMessage.groundingConflicting'));
    else if (has('unsupported', 'insufficient')) words.push(agentLabel(sources > 0 ? 'keanu.agentMessage.groundingPartial' : 'keanu.agentMessage.groundingNone'));
    else if (has('partial')) words.push(agentLabel('keanu.agentMessage.groundingPartial'));
    if (words.length > (sources > 0 ? 1 : 0)) words.push(...groundings.flatMap((grounding) => grounding.limitations ?? []));
    return words.length > 0 ? words.join(' ') : null;
  });

  protected renderer(part: Part): Type<unknown> | null {
    // Reasoning the application hides is not drawn at all: no empty element, no text in the page.
    if (part.type === 'reasoning' && this.options.reasoning === 'hidden') return null;
    return (part.type === 'text' || part.type === 'file' ? undefined : PART_RENDERERS[part.type]) ?? null;
  }

  /** A file is named, never fetched: its address is not given to the browser here. */
  protected attachment(part: FilePart): string {
    return agentLabel('keanu.agentMessage.attachment', { NAME: part.name ?? part.kind });
  }

  protected retry(): void {
    // A retry that cannot start (a run is already going) changes nothing; one that fails is the thread's next state.
    void this.agent.retry().catch(() => undefined);
  }
}
