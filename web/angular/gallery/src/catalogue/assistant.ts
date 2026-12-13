import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { type AssistantLayout, KeanuAssistant, KeanuButton, KeanuCard, KeanuPageHeader, KeanuProgress, KeanuStatusChip } from '@keanui/ui';

import { createConversation, reviewDraft } from './conversation';

const labels = {
  handoff: $localize`:@@gallery.assistant.handoff:Draft a handoff`,
  remaining: $localize`:@@gallery.assistant.remaining:Still to do`,
  ready: $localize`:@@gallery.assistant.ready:All review tasks are complete.`,
  insert: $localize`:@@gallery.assistant.insert:Insert this handoff in the plan?`,
  inserted: $localize`:@@gallery.assistant.inserted:Handoff added to the plan.`,
  skipped: $localize`:@@gallery.assistant.skipped:The plan is unchanged.`,
  expired: $localize`:@@gallery.assistant.expired:This draft is out of date. Request a new one from the plan.`,
  request: $localize`:@@gallery.assistant.request:Which project is due next?`,
  answer: $localize`:@@gallery.assistant.answer:North is due on Friday. The review is still open.`,
  summary: $localize`:@@gallery.assistant.summary:2 checks completed`,
  tool: $localize`:@@gallery.assistant.tool:Checked the project schedule`,
  check: $localize`:@@gallery.assistant.check:Verified the review status`,
  source: $localize`:@@gallery.assistant.source:Project schedule`,
  detail: $localize`:@@gallery.assistant.detail:North · Friday at 16:00 · PRJ-1040`,
  approval: $localize`:@@gallery.assistant.approval:Add a reminder for Thursday?`,
  approved: $localize`:@@gallery.assistant.approved:Reminder added to the sample schedule.`,
  rejected: $localize`:@@gallery.assistant.rejected:The schedule is unchanged.`,
  review: $localize`:@@gallery.assistant.review:Which review is still open?`,
  reviewAnswer: $localize`:@@gallery.assistant.reviewAnswer:The North review is still open. Check the draft and send your notes before Friday at 16:00.`,
  deadline: $localize`:@@gallery.assistant.deadline:When is the deadline?`,
  reply: $localize`:@@gallery.assistant.reply:The deadline for North is Friday at 16:00. The review comes before the final handoff.`,
  alternate: $localize`:@@gallery.assistant.alternate:Plan to finish the review by Friday at 16:00, when North is due for delivery.`,
  stopped: $localize`:@@gallery.assistant.stopped:Reply stopped`,
};

const tasks = [
  $localize`:@@gallery.assistant.draft:Check the draft`,
  $localize`:@@gallery.assistant.checkFiles:Collect the attachments`,
  $localize`:@@gallery.assistant.notes:Send the review notes`,
];

@Component({
  selector: 'gallery-assistant',
  imports: [KeanuAssistant, KeanuButton, KeanuCard, KeanuPageHeader, KeanuProgress, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="gallery-assistant-demo" [attr.data-placement]="layout()">
      @if (layout() === 'sidecar' || layout() === 'floating') {
        <article keanuCard surface="raised" class="gallery-project" data-gallery="project">
          <keanu-page-header title="North review plan" i18n-title="@@gallery.assistant.heading" [context]="detail" phoneDetails
            description="Prepare the final draft for Friday’s handoff. Record any changes in the review notes."
            i18n-description="@@gallery.assistant.brief" />
          <keanu-progress label="Review progress" i18n-label="@@gallery.assistant.progress" [value]="view().progress" percentage />
          <fieldset class="keanu-choices">
            <legend class="keanu-choices-legend" i18n="@@gallery.assistant.checklist">Before delivery</legend>
            @for (task of tasks; track task; let index = $index) {
              <label class="keanu-choice">
                <input type="checkbox" class="keanu-checkbox" [checked]="view().done[index]" (change)="demo.toggle(index)" />
                <span>{{ task }}</span>
              </label>
            }
          </fieldset>
          @if (layout() === 'sidecar') {
            <section class="gallery-handoff">
              <strong i18n="@@gallery.assistant.handoffHeading">Delivery note</strong>
              @if (view().note) {
                <p data-gallery="handoff" role="status">{{ view().note }}</p>
                <button keanuButton type="button" icon="delete" (click)="demo.remove()" i18n="@@gallery.assistant.removeHandoff">Remove handoff</button>
              } @else {
                <p i18n="@@gallery.assistant.preview">Review the draft in chat before inserting it.</p>
                <button keanuButton type="button" icon="assistant" class="keanu-button-primary" [disabled]="view().busy"
                  (click)="demo.draft(); reviewDraft($event.currentTarget)">{{ handoff }}</button>
              }
            </section>
          }
          @if (view().reminder) {
            <keanu-status-chip tone="positive" i18n="@@gallery.assistant.reminder">Thursday reminder</keanu-status-chip>
          }
        </article>
      }
      <keanu-assistant [messages]="view().messages" [layout]="layout()" [suggestions]="view().suggestions"
        [busy]="view().busy" (send)="demo.send($event)" (stop)="demo.stop()"
        (decision)="demo.decide($event)" (action)="demo.act($event)" />
    </div>
  `,
})
export class AssistantDemo {
  readonly layout = input.required<AssistantLayout>();
  protected readonly demo = createConversation(labels, tasks);
  protected readonly view = signal(this.demo.getSnapshot());
  protected readonly tasks = tasks;
  protected readonly detail = labels.detail;
  protected readonly handoff = labels.handoff;
  protected readonly reviewDraft = reviewDraft;

  constructor() {
    inject(DestroyRef).onDestroy(this.demo.subscribe(() => this.view.set(this.demo.getSnapshot())));
  }
}
