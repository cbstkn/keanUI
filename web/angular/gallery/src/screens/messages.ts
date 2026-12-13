import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { KeanuFeedback, KeanuPageHeader } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/**
 * The floating messages of the application (`keanu-messages`, in the frame of the
 * gallery): each button reports one kind, "Every message" all of them at once.
 */
@Component({
  selector: 'gallery-messages',
  imports: [KeanuPageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Floating messages"
      i18n-title="@@gallery.messages.heading"
      [context]="lookName"
      description="They float over the page without moving it, and leave when closed or with Escape."
      i18n-description="@@gallery.messages.description"
    >
      <button
        type="button"
        class="keanu-button keanu-button-primary"
        data-first-view="action"
        data-gallery-message="all"
        (click)="all()"
        i18n="@@gallery.messages.all"
      >
        Every message
      </button>
    </keanu-page-header>
    <p class="gallery-result" role="status">{{ answer() }}</p>
    <section class="gallery-section" aria-labelledby="outcome-heading">
      <h2 id="outcome-heading" i18n="@@gallery.messages.outcomes">Outcomes</h2>
      <div class="gallery-row">
        <button type="button" class="keanu-button" data-gallery-message="success" (click)="success()" i18n="@@gallery.messages.success">
          Save the draft
        </button>
        <button type="button" class="keanu-button" data-gallery-message="undo" (click)="undoable()" i18n="@@gallery.messages.undoable">
          Remove an item
        </button>
      </div>
    </section>
    <section class="gallery-section" aria-labelledby="incident-heading">
      <h2 id="incident-heading" i18n="@@gallery.messages.incidents">Failures</h2>
      <div class="gallery-row">
        <button type="button" class="keanu-button" data-gallery-message="warning" (click)="warning()" i18n="@@gallery.messages.warning">
          A busy service
        </button>
        <button type="button" class="keanu-button" data-gallery-message="error" (click)="error()" i18n="@@gallery.messages.error">
          A service that does not answer
        </button>
      </div>
    </section>
    <section class="gallery-section" aria-labelledby="question-heading">
      <h2 id="question-heading" i18n="@@gallery.messages.questions">Question</h2>
      <button type="button" class="keanu-button" data-gallery-message="question" (click)="question()" i18n="@@gallery.messages.ask">
        Ask about a new version
      </button>
    </section>
    <section class="gallery-section" aria-labelledby="clear-heading">
      <h2 id="clear-heading" i18n="@@gallery.messages.clearing">Clearing</h2>
      <button type="button" class="keanu-button" data-gallery-message="clear" (click)="clear()" i18n="@@gallery.messages.clear">
        Clear the messages
      </button>
    </section>
  `,
})
export class MessagesScreen {
  private readonly feedback = inject(KeanuFeedback);
  protected readonly lookName = lookName(inject(LOOK));
  /** What the reader did with the last question or undo. */
  protected readonly answer = signal('');

  protected success(): void {
    this.feedback.success($localize`:@@gallery.messages.saved:Draft saved.`);
  }

  protected undoable(): void {
    this.feedback.success($localize`:@@gallery.messages.removed:Item removed.`, () =>
      this.answer.set($localize`:@@gallery.messages.restored:The item is back.`),
    );
  }

  protected warning(): void {
    this.feedback.report('PUT /draft', {
      kind: 'retryable',
      tone: 'warning',
      code: 'GA-5D2E8B0C41F7A936',
      message: $localize`:@@gallery.messages.busy:The service is busy. Try again shortly.`,
      deadline: Date.now() + 90_000,
    });
  }

  protected error(): void {
    this.feedback.report('GET /items', {
      kind: 'unavailable',
      code: 'GA-9A41C07E3B2D5F18',
      message: $localize`:@@gallery.messages.unavailable:The service does not answer.`,
      deadline: null,
    });
  }

  protected question(): void {
    void this.feedback
      .ask({
        message: $localize`:@@gallery.messages.version:A new version is ready.`,
        accept: $localize`:@@gallery.messages.reload:Reload`,
        decline: $localize`:@@gallery.messages.later:Later`,
      })
      .then((accepted) =>
        this.answer.set(
          accepted
            ? $localize`:@@gallery.messages.accepted:Answered: reload.`
            : $localize`:@@gallery.messages.declined:Answered: later.`,
        ),
      );
  }

  protected all(): void {
    this.question();
    this.warning();
    this.error();
    this.undoable();
  }

  protected clear(): void {
    this.feedback.clear();
  }
}
