import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, forwardRef, inject, input, signal, untracked } from '@angular/core';
import type { ResumeEntry, Thread } from '@keanui/agent-core';
import { admit, announcements, approvalView, decisionsComplete, NOTHING_SPOKEN, toResumeEntry, type Announcement, type Decision } from '@keanui/agent-core/view';
import { KeanuButton, KeanuDensity, type Width } from '@keanui/ui';

import { KeanuAgentApproval } from '../approval/approval';
import { agentLabel } from '../labels';
import { KEANU_AGENT_ANNOUNCER } from './announcer';
import { KEANU_AGENT_DECISIONS, type AgentDecisions } from './decisions';
import { injectAgentThread } from './store';

/** `fill`: the thread takes the height it is given and its list scrolls inside; `flow`: the page scrolls. */
export type AgentThreadLayout = 'fill' | 'flow';

/**
 * A conversation with an agent: the region that holds the list of messages (`keanu-agent-messages`), the cards that
 * ask for a decision, and whatever else is put inside it (the composer). It reads the conversation of the nearest
 * `provideAgentThread`.
 *
 * It owns the one status region of the conversation: in the page from the first render, empty, polite. A run is
 * said there a few times (it started, it lost its connection, how it ended), never the text as it arrives, and never
 * more than `MAX_ANNOUNCEMENTS_PER_RUN` times. An application with live regions of its own provides
 * `KEANU_AGENT_ANNOUNCER` instead. Nothing that arrives moves the focus.
 *
 * It draws an approval card (`keanu-agent-approval`) for each open interrupt of the run, and for nothing else. It
 * keeps the decision of each and sends them in one answer: at once when the run asks one thing, on "Send decisions"
 * when it asks several. The person's answer then moves the focus to the composer's field, where they go on.
 *
 * Variants: `layout` (`fill`, `flow`), `width` (`narrow`, `regular`, `wide`) for the column, `density` for its spacing.
 */
@Component({
  selector: 'keanu-agent-thread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton, KeanuAgentApproval],
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  providers: [{ provide: KEANU_AGENT_DECISIONS, useExisting: forwardRef(() => KeanuAgentThread) }],
  host: {
    class: 'keanu-agent-thread',
    role: 'region',
    '[attr.aria-label]': 'label',
    '[attr.data-layout]': 'layout()',
    '[attr.data-width]': 'width()',
    '[attr.data-keanu-status]': 'agent.status()',
  },
  template: `
    <div class="keanu-agent-thread-status" role="status" aria-live="polite" aria-atomic="true">{{ said() }}</div>
    <ng-content select="keanu-agent-messages" />
    @if (agent.interrupts().length > 0) {
      <ul class="keanu-agent-thread-approvals" role="list" [attr.aria-label]="decisionsHeading">
        @for (interrupt of agent.interrupts(); track interrupt.id) {
          <li><keanu-agent-approval [interrupt]="interrupt" /></li>
        }
      </ul>
      @if (agent.interrupts().length > 1) {
        <div class="keanu-agent-thread-decisions">
          <span>{{ decisionsLeft() }}</span>
          <span>{{ decisionsHelp }}</span>
          <button type="button" keanuButton class="keanu-button-primary" [disabled]="!complete()" (click)="send()">{{ decisionsSend }}</button>
        </div>
      }
    }
    <ng-content />
  `,
})
export class KeanuAgentThread implements AgentDecisions {
  readonly layout = input<AgentThreadLayout>('fill');
  readonly width = input<Width>('narrow');

  protected readonly agent = injectAgentThread();
  private readonly announcer = inject(KEANU_AGENT_ANNOUNCER, { optional: true });
  /** The words in the status region. */
  protected readonly said = signal('');
  protected readonly label = agentLabel('keanu.agentThread.region');
  protected readonly decisionsHeading = agentLabel('keanu.agentThread.decisionsHeading');
  protected readonly decisionsHelp = agentLabel('keanu.agentThread.decisionsHelp');
  protected readonly decisionsSend = agentLabel('keanu.agentThread.decisionsSend');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly made = signal<ReadonlyMap<string, Decision>>(new Map());
  readonly decisions = this.made.asReadonly();
  /** Every open interrupt has its decision: the answer can go. */
  protected readonly complete = computed(() => decisionsComplete(this.agent.interrupts(), this.made()));
  protected readonly decisionsLeft = computed(() => {
    const made = this.made();
    return agentLabel('keanu.agentThread.decisionsLeft', { COUNT: this.agent.interrupts().filter((interrupt) => !made.has(interrupt.id)).length });
  });
  /** The answer is on its way: a second press sends nothing. */
  private sending = false;

  constructor() {
    // Decisions belong to the interrupts they answer: other interrupts, other decisions.
    const asked = computed(() => this.agent.interrupts().map((interrupt) => interrupt.id).join('\n'));
    effect(() => {
      asked();
      untracked(() => this.made.set(new Map()));
    });
    let previous: Thread | undefined;
    let spoken = NOTHING_SPOKEN;
    effect(() => {
      const next = this.agent.thread();
      const before = previous;
      previous = next;
      // The thread as it is first shown says nothing: only what happens from then on does.
      if (before === undefined) return;
      const admitted = admit(spoken, announcements(before, next));
      spoken = admitted.spoken;
      untracked(() => admitted.say.forEach((announcement) => this.speak(announcement)));
    });
  }

  private speak(announcement: Announcement): void {
    const text = agentLabel(announcement.id, announcement.values);
    if (this.announcer) this.announcer.say(text, announcement.urgent);
    else this.said.set(text);
  }

  /** Says a text once in the status region of the conversation (the end of an approval's time). */
  say(text: string): void {
    if (this.announcer) this.announcer.say(text, false);
    else this.said.set(text);
  }

  decide(interruptId: string, decision: Decision): void {
    this.made.update((made) => new Map(made).set(interruptId, decision));
    // One thing asked: the decision is the answer. Several: the person sends them together.
    if (this.agent.interrupts().length === 1) this.send();
  }

  forget(interruptId: string): void {
    if (!this.made().has(interruptId)) return;
    this.made.update((made) => {
      const kept = new Map(made);
      kept.delete(interruptId);
      return kept;
    });
  }

  /**
   * Sends every decision in one answer, each made into its resume entry against the thread as it is now. A decision
   * whose request expired meanwhile is not sent: it is let go, and its card says that the time is past.
   */
  protected send(): void {
    const thread = this.agent.controller.getSnapshot();
    const interrupts = thread.run.interrupts;
    const made = this.made();
    if (this.sending || !decisionsComplete(interrupts, made)) return;
    const now = this.agent.clock.now();
    const entries: ResumeEntry[] = [];
    for (const interrupt of interrupts) {
      const view = approvalView(thread, interrupt, now);
      const decision = made.get(interrupt.id);
      if (!decision) return;
      if (view.expired && decision.kind !== 'abandon') {
        this.forget(interrupt.id);
        return;
      }
      entries.push(toResumeEntry(view, decision));
    }
    this.sending = true;
    // A refused answer leaves the interrupts open: the cards open again, to be answered again.
    void this.agent
      .respond(entries)
      .catch(() => this.made.set(new Map()))
      .finally(() => (this.sending = false));
    // The person answered: they go on in the composer, where there is one.
    this.host.querySelector<HTMLTextAreaElement>('textarea.keanu-agent-composer-field')?.focus();
  }
}
