import { computed, DestroyRef, inject, Injectable, InjectionToken, signal } from '@angular/core';
import {
  createFeedback,
  currentOutcome,
  currentQuestion,
  type FeedbackIncident,
  type FeedbackOutcome,
  type FeedbackQuestion,
  isAnnounced,
  isReported,
  shownIncidents,
} from '@keanui/ui-core';

export {
  type FeedbackIncident,
  type FeedbackOutcome,
  type FeedbackQuestion,
  type IncidentTone,
  newSupportCode,
} from '@keanui/ui-core';

/** What starts every support code the application makes; empty unless the application provides one (`AB-`). */
export const KEANU_SUPPORT_CODE_PREFIX = new InjectionToken<string>('KEANU_SUPPORT_CODE_PREFIX', { factory: () => '' });

/**
 * The messages of the application, held across navigation so that one failed operation
 * is announced once: the outcomes of operations (one at a time, in order), the
 * incidents (one per kind), and a question that waits for its answer. `keanu-messages`
 * shows them; a page shows its own failures with `keanu-notice`.
 *
 * The logic is the store of `@keanui/ui-core` (`createFeedback`); this service reads it as signals.
 */
@Injectable({ providedIn: 'root' })
export class KeanuFeedback {
  private readonly core = createFeedback({ supportCodePrefix: inject(KEANU_SUPPORT_CODE_PREFIX) });
  private readonly state = signal(this.core.get());
  // Each part of the state on its own, so a change to one (a failure marked as said) leaves the others' readers alone.
  private readonly outcomes = computed(() => this.state().outcomes);
  private readonly reports = computed(() => this.state().reports);
  private readonly questions = computed(() => this.state().questions);
  private readonly said = computed(() => this.state().said);
  /** The outcome on screen. */
  readonly outcome = computed<FeedbackOutcome | null>(() => currentOutcome({ outcomes: this.outcomes() }));
  /** The incidents to show: of each kind, the one whose retry time is latest. */
  readonly incidents = computed(() => shownIncidents({ reports: this.reports() }));
  /** The question that waits for an answer, one at a time and in the order asked. */
  readonly question = computed<FeedbackQuestion | null>(() => currentQuestion({ questions: this.questions() }));
  /** The support code of the latest failure, or one of its own before any. */
  readonly supportCode = signal(this.core.get().supportCode);

  constructor() {
    const stop = this.core.subscribe(() => {
      const state = this.core.get();
      if (state.supportCode !== this.state().supportCode) this.supportCode.set(state.supportCode);
      this.state.set(state);
    });
    inject(DestroyRef).onDestroy(stop);
  }

  /**
   * Queues the outcome of an operation and returns the way to withdraw it. One that
   * already waits its turn is not queued twice. One that is on screen when it happens
   * again is replaced by a new one with the same words, so whoever shows it says it
   * again and gives it its own time.
   */
  success(message: string, undo?: () => void): () => void {
    return this.core.success(message, undo);
  }

  dismissOutcome(outcome: FeedbackOutcome): void {
    this.core.dismissOutcome(outcome);
  }

  undo(outcome: FeedbackOutcome): void {
    this.core.undo(outcome);
  }

  /**
   * Asks something that waits for its answer: unlike a message it never goes by itself,
   * and clearing the messages leaves it. Resolves `true` for `accept`, `false` for `decline`.
   */
  ask(question: FeedbackQuestion): Promise<boolean> {
    return this.core.ask(question);
  }

  answer(question: FeedbackQuestion, accepted: boolean): void {
    this.core.answer(question, accepted);
  }

  /** Gives the open question its second answer, as Escape does: what it covers can be reached again. */
  postpone(): void {
    this.core.postpone();
  }

  /** Reports a failure under a key; a later report under the same key replaces it. */
  report(key: string, failure: FeedbackIncident): void {
    this.core.report(key, failure);
  }

  /** Whether a failure with this code (and these words) is reported now. */
  // Read through the signals, so a computed or an OnPush template that asks follows the answer.
  reported(code?: string | null, message?: string): boolean {
    return isReported({ reports: this.reports() }, code, message);
  }

  /** Whether a message of the application has already said the failure with this code, now or earlier. */
  announced(code?: string | null): boolean {
    return isAnnounced({ said: this.said() }, code);
  }

  /**
   * Records that a message has said this failure. Whoever shows the messages calls it
   * for the ones it shows: a failure that was only reported (another of its kind took
   * the message, a dialog hid the page) is still unsaid, and its place announces it.
   */
  markAnnounced(code: string): void {
    this.core.markAnnounced(code);
  }

  /** The operation under this key worked again: its failure goes. */
  recovered(key: string): void {
    this.core.recovered(key);
  }

  dismiss(failure: FeedbackIncident): void {
    this.core.dismiss(failure);
  }

  dismissKind(kind: string): void {
    this.core.dismissKind(kind);
  }

  clearIncidents(): void {
    this.core.clearIncidents();
  }

  /** Clears the outcomes and the incidents, as at sign-out; an open question stays. */
  clear(): void {
    this.core.clear();
  }
}
