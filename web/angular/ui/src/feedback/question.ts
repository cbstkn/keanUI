import { booleanAttribute, ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { KeanuFeedback, type FeedbackQuestion } from './feedback';
import { KeanuNotice } from './notice';

/**
 * Shows the question `KeanuFeedback.ask()` holds, where the messages float: the words,
 * then its two answers. It has no close button and no time of its own; whoever hosts
 * it decides what Escape answers (`keanu-messages` answers the second, "later"). It is
 * said when it appears, unless its host says it itself (`announce`, as `keanu-messages` does).
 */
@Component({
  selector: 'keanu-question',
  host: { class: 'keanu-question' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuNotice],
  template: `
    @if (feedback.question(); as question) {
      <keanu-notice surface="toast" tone="info" [message]="question.message" [announce]="announce()" animate.leave="keanu-notice-leaving">
        <button type="button" class="keanu-button keanu-button-primary" (click)="reply(question, true)">
          {{ question.accept }}
        </button>
        <button type="button" class="keanu-button" (click)="reply(question, false)">
          {{ question.decline }}
        </button>
      </keanu-notice>
    }
  `,
})
export class KeanuQuestion {
  /** Whether the question is said when it appears; its host may say it itself. */
  readonly announce = input(true, { transform: booleanAttribute });
  /** Emitted with the answer, once the question has it. */
  readonly answered = output<boolean>();
  protected readonly feedback = inject(KeanuFeedback);

  protected reply(question: FeedbackQuestion, accepted: boolean): void {
    this.feedback.answer(question, accepted);
    this.answered.emit(accepted);
  }
}
