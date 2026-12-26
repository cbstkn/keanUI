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
  selector: 'keanu-question, div[kQuestion]',
  host: { class: 'keanu-question' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuNotice],
  templateUrl: './question.html',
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
