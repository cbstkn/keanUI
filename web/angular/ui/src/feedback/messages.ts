import { InputModalityDetector } from '@angular/cdk/a11y';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import {
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  InjectionToken,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  foldedMessages,
  incidentTone,
  MESSAGE_TIMES,
  messageOrder,
  messageTimers,
  type MessageTimes,
  nextWords,
  timedMessages,
  waitsForCountdown,
} from '@keanui/ui-core';
import { map } from 'rxjs';

import { KeanuDensity } from '../variants/density';
import { KEANU_UI_OPTIONS, type Width } from '../variants/variants';
import { KeanuCountdown } from './countdown';
import { KeanuFeedback, type FeedbackIncident } from './feedback';
import { KeanuNotice } from './notice';
import { KeanuQuestion } from './question';
import { KeanuVoice } from './voice';

/** How long each message stays on screen, in milliseconds (`@keanui/ui-core`). */
export type { MessageTimes } from '@keanui/ui-core';

/** The times of the floating messages; the defaults stay within the 5 to 10 seconds a reader needs. */
export const KEANU_MESSAGE_TIMES = new InjectionToken<MessageTimes>('KEANU_MESSAGE_TIMES', {
  factory: () => ({ ...MESSAGE_TIMES }),
});

/** What takes Escape for itself while it is open: a dialog, a menu, a guided tour; not a tooltip, which Escape hides too. */
const MODAL = '.cdk-overlay-pane:not(.keanu-tooltip-pane), dialog[open], [aria-modal="true"]';

/** Gives a live region new words; the same words again carry an invisible mark, so they are said again. */
function say(region: WritableSignal<string>, words: string[]): void {
  const text = nextWords(region(), words);
  if (text !== null) region.set(text);
}

/**
 * The messages of the application, floating over the page: the question it asks, the
 * failures it reports, the outcome of an operation and, unless the application watches
 * it itself, a lost connection. They never move the layout and go away by themselves,
 * each on its own time; a warning with a countdown stays until the countdown ends.
 * The time stops while the pointer or the focus is on a message, and while the
 * application says so (`paused`). The close button or Escape dismisses what is on
 * screen; Escape answers an open question with its second answer. Place it once,
 * near the top of the application; `--keanu-messages-top` says how far from the top
 * of the viewport the messages float.
 *
 * The stack never leaves the viewport: past its height it scrolls inside itself. On a
 * phone two messages are open at most; the others wait behind a button that says how
 * many, and their time starts when they show. A message leaves with a short movement
 * (none with reduced motion). Closed from the keyboard, it gives the focus to the next
 * message, or back to where it was before the messages.
 *
 * Everything is said by two live regions that are in the page from the start (a region
 * inserted with its words is often not said): an error at once, the rest politely, each
 * once and only while nothing (a modal sheet) hides the page from assistive technology.
 * They say what a notice of the page asks too (`KeanuVoice`). A failure said here is
 * recorded as said (`markAnnounced`), so that its place in the page stays quiet later.
 *
 * Variants: `width` for the column of the messages (22, 34 or 48 rem, never wider than the window less its
 * margins); `density` for the messages and their buttons.
 */
@Component({
  selector: 'keanu-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuNotice, KeanuQuestion, KeanuCountdown],
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: { class: 'keanu-messages-host', '(document:keydown.escape)': 'close($event)', '[attr.data-width]': 'shownWidth()' },
  template: `
    <div class="keanu-visually-hidden" role="status" aria-live="polite" aria-atomic="true">{{ polite() }}</div>
    <div class="keanu-visually-hidden" role="alert" aria-live="assertive" aria-atomic="true">{{ urgent() }}</div>
    @if (shown()) {
      <aside
        #region
        class="keanu-messages"
        aria-label="Messages"
        i18n-aria-label="@@keanu.messages.region"
        animate.leave="keanu-messages-leaving"
        (pointerenter)="hover.set(true)"
        (pointerleave)="hover.set(false)"
        (focusin)="entered($event)"
        (focusout)="focused.set(false)"
      >
        <div class="keanu-messages-list">
          <keanu-question [announce]="false" (answered)="keepFocus()" />
          @if (shownOffline()) {
            <keanu-notice
              surface="toast"
              tone="warning"
              [message]="offlineMessage"
              [announce]="false"
              dismissible
              animate.leave="keanu-notice-leaving"
              (dismissed)="keepFocus(); offlineNotice.set(null)"
            />
          }
          @for (item of shownIncidents(); track item.kind) {
            <keanu-notice
              surface="toast"
              [tone]="tone(item)"
              [message]="item.message"
              [code]="item.code"
              [announce]="false"
              dismissible
              animate.leave="keanu-notice-leaving"
              (dismissed)="keepFocus(); feedback.dismiss(item)"
            >
              @if (item.deadline; as deadline) {
                <keanu-countdown [deadline]="deadline" (elapsed)="expire(item)" />
              }
            </keanu-notice>
          }
          @if (shownOutcome(); as outcome) {
            <keanu-notice
              tone="success"
              surface="toast"
              [announce]="false"
              [message]="outcome.message"
              dismissible
              animate.leave="keanu-notice-leaving"
              (dismissed)="keepFocus(); feedback.dismissOutcome(outcome)"
            >
              @if (outcome.undo) {
                <button type="button" class="keanu-button" (click)="keepFocus(); feedback.undo(outcome)" i18n="@@keanu.messages.undo">Undo</button>
              }
            </keanu-notice>
          }
          @if (folded().length; as count) {
            <button type="button" class="keanu-button keanu-messages-more" (click)="unfold()" i18n="@@keanu.messages.more"
              >More messages: {{ count // i18n(ph="count") }}</button
            >
          }
        </div>
      </aside>
    }
  `,
})
export class KeanuMessages {
  /** Stops the time of every message, as while the application asks the reader to sign in again. */
  readonly paused = input(false, { transform: booleanAttribute });
  /** Says when the connection drops; turn it off where the application says it itself. */
  readonly connection = input(true, { transform: booleanAttribute });
  /** The width of the column of the messages; the application's, or `regular`, without it. */
  readonly width = input<Width | undefined>(undefined);
  private readonly options = inject(KEANU_UI_OPTIONS);
  protected readonly shownWidth = computed(() => this.width() ?? this.options.width ?? 'regular');

  protected readonly feedback = inject(KeanuFeedback);
  private readonly voice = inject(KeanuVoice);
  private readonly times = inject(KEANU_MESSAGE_TIMES);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly modality = inject(InputModalityDetector);
  protected readonly hover = signal(false);
  protected readonly focused = signal(false);
  protected readonly offlineMessage = $localize`:@@keanu.messages.offline:You are offline. Reconnect before you save or refresh data.`;
  /** The notice of a dropped connection, a new one each time it drops: it goes like any other message. */
  protected readonly offlineNotice = signal<object | null>(null);
  protected readonly offline = computed(() => this.connection() && !!this.offlineNotice());
  protected readonly shown = computed(
    () => this.offline() || this.feedback.incidents().length > 0 || !!this.feedback.outcome() || !!this.feedback.question(),
  );
  /** Every message on screen, in its order: the question, the lost connection, the incidents, the outcome. */
  private readonly all = computed(() =>
    messageOrder({
      question: this.feedback.question(),
      offline: this.offline() ? this.offlineNotice() : null,
      incidents: this.feedback.incidents(),
      outcome: this.feedback.outcome(),
    }),
  );
  private readonly phone = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.XSmall)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  /** Whether the reader opened what a phone folds; until the messages are gone. */
  private readonly unfolded = signal(false);
  /** The messages a phone folds behind its button: those after the first two. */
  protected readonly folded = computed(() => foldedMessages(this.all(), this.phone(), this.unfolded()));
  protected readonly shownOffline = computed(() => {
    const notice = this.offline() ? this.offlineNotice() : null;
    return !!notice && !this.folded().includes(notice);
  });
  protected readonly shownIncidents = computed(() => this.feedback.incidents().filter((item) => !this.folded().includes(item)));
  protected readonly shownOutcome = computed(() => {
    const outcome = this.feedback.outcome();
    return outcome && !this.folded().includes(outcome) ? outcome : null;
  });
  /** The time of every message stops while someone is on one, or while the application says so. */
  private readonly stopped = computed(() => this.hover() || this.focused() || this.paused());
  /** Whether a modal sheet hides the page, and these messages with it, from assistive technology. */
  private readonly hidden = signal(false);
  /** What the polite region says: outcomes, warnings, the question, a lost connection, a notice of the page. */
  protected readonly polite = signal('');
  /** What the region that interrupts says: an error. */
  protected readonly urgent = signal('');
  /** The messages already said. */
  private readonly heard = new WeakSet<object>();
  /** The messages that leave by themselves, each with its time. A warning with a countdown leaves when that ends. */
  private readonly timed = computed(() =>
    timedMessages(
      {
        offline: this.offline() ? this.offlineNotice() : null,
        incidents: this.feedback.incidents(),
        outcome: this.feedback.outcome(),
        folded: this.folded(),
      },
      this.times,
      {
        offline: () => this.offlineNotice.set(null),
        incident: (item) => this.feedback.dismiss(item),
        outcome: (item) => this.feedback.dismissOutcome(item),
      },
    ),
  );
  /** The timers of the messages on screen, each from when it first showed. */
  private readonly timers = messageTimers();
  /** The failures first shown while a sheet hid the page: nobody heard them, so their place says them. */
  private readonly unheard = new WeakSet<FeedbackIncident>();
  private readonly region = viewChild<ElementRef<HTMLElement>>('region');
  /** Where the focus was before it came to the messages: it goes back there when they are gone. */
  private returnTo: HTMLElement | null = null;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    // A modal sheet marks what is behind it as hidden: the root of the application, and this host inside it.
    const covered = () => this.hidden.set(!!host.closest('[aria-hidden="true"]'));
    const hides = new MutationObserver(covered);
    for (let node = host.parentElement; node; node = node.parentElement)
      hides.observe(node, { attributes: true, attributeFilter: ['aria-hidden'] });
    covered();
    const view = this.document.defaultView;
    const dropped = () => this.offlineNotice.set({});
    const back = () => {
      this.offlineNotice.set(null);
      this.feedback.dismissKind('network');
    };
    view?.addEventListener('offline', dropped);
    view?.addEventListener('online', back);
    if (view?.navigator.onLine === false) dropped();
    this.voice.speakers.update((count) => count + 1);
    destroy.onDestroy(() => {
      hides.disconnect();
      view?.removeEventListener('offline', dropped);
      view?.removeEventListener('online', back);
      this.voice.speakers.update((count) => count - 1);
      this.timers.dispose();
    });
    effect(() => {
      if (this.shown()) return;
      this.hover.set(false);
      this.focused.set(false);
      this.unfolded.set(false);
    });
    // A message removed while it held the focus fires no focusout in some engines: ask the document where it is.
    afterRenderEffect(() => {
      this.all();
      if (!this.region()?.nativeElement.contains(this.document.activeElement)) this.focused.set(false);
    });
    // Whoever stops on a message finds the whole time of each one again afterwards.
    effect(() => this.timers.update(this.timed(), this.stopped()));
    // Each message is said once, when it arrives, folded or not; nothing while a sheet hides the page.
    effect(() => {
      const hidden = this.hidden();
      const question = this.feedback.question();
      const notice = this.offline() ? this.offlineNotice() : null;
      const incidents = this.feedback.incidents();
      const outcome = this.feedback.outcome();
      this.voice.waiting();
      if (hidden) {
        for (const item of incidents) if (!this.heard.has(item)) this.unheard.add(item);
        return;
      }
      const polite: string[] = [];
      const urgent: string[] = [];
      const add = (key: object, text: string, now = false) => {
        if (this.heard.has(key)) return;
        this.heard.add(key);
        (now ? urgent : polite).push(text);
      };
      if (question) add(question, question.message);
      if (notice) add(notice, this.offlineMessage);
      for (const item of incidents) {
        if (this.unheard.has(item)) continue;
        add(item, item.message, this.tone(item) === 'error');
        this.feedback.markAnnounced(item.code);
      }
      if (outcome) add(outcome, outcome.message);
      untracked(() => {
        for (const spoken of this.voice.take()) (spoken.urgent ? urgent : polite).push(spoken.text);
        say(this.polite, polite);
        say(this.urgent, urgent);
      });
    });
  }

  protected tone(item: FeedbackIncident): 'warning' | 'error' {
    return incidentTone(item);
  }

  protected entered(event: FocusEvent): void {
    this.focused.set(true);
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !this.region()?.nativeElement.contains(from)) this.returnTo = from;
  }

  /**
   * Keeps the keyboard's focus when what holds it leaves (a message closed, undone or
   * answered, the folded ones opened): on the message that takes its place, or the one
   * before, else back where it was before the messages; never on the page's body. Called
   * before the page is drawn again, while the control that has the focus is still there.
   * A pointer leaves the focus alone, so that the time of the others runs again.
   */
  protected keepFocus(): void {
    const region = this.region()?.nativeElement;
    const active = this.document.activeElement;
    if (!region || !(active instanceof HTMLElement) || !region.contains(active)) return;
    if (this.modality.mostRecentModality !== 'keyboard') return;
    // The messages before the control: the place of its message, or of the first one it unfolds.
    const own = active.closest('keanu-notice');
    const place = Array.from(region.querySelectorAll('keanu-notice')).filter(
      (notice) => notice !== own && notice.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).length;
    const back = this.returnTo;
    // Once drawn, and once what leaves is marked as leaving (in the same turn, after this).
    afterNextRender({ write: () => queueMicrotask(() => this.refocus(active, place, back)) }, { injector: this.injector });
  }

  private refocus(active: HTMLElement, place: number, back: HTMLElement | null): void {
    const gone = (element: Element) => !element.isConnected || !!element.closest('.keanu-notice-leaving, .keanu-messages-leaving');
    const focus = this.document.activeElement;
    // The reader has gone somewhere else, or the control stayed (another message took the place of its own).
    if (focus && focus !== this.document.body && focus !== active) return;
    if (focus === active && !gone(active)) return;
    const left = Array.from(this.region()?.nativeElement.querySelectorAll<HTMLElement>('keanu-notice') ?? []).filter(
      (notice) => !gone(notice),
    );
    const next = left[place] ?? left[place - 1];
    const control = next?.querySelector<HTMLElement>('.keanu-notice-close') ?? next?.querySelector<HTMLElement>('button');
    (control ?? (back?.isConnected ? back : null))?.focus();
  }

  /** Opens the messages a phone folded; from the keyboard, the focus goes to the first of them. */
  protected unfold(): void {
    this.keepFocus();
    this.unfolded.set(true);
  }

  /**
   * Escape closes what floats, so nothing it covers stays hidden from the keyboard
   * (WCAG 2.4.11). A dialog or a menu that is open takes the key for itself, and so
   * does the application while it pauses the messages; an outcome that waits its turn stays.
   */
  protected close(event: Event): void {
    if (!this.shown() || event.defaultPrevented || this.paused()) return;
    if (this.document.querySelector(MODAL)) return;
    this.keepFocus();
    this.offlineNotice.set(null);
    this.feedback.postpone();
    for (const item of this.feedback.incidents()) this.feedback.dismiss(item);
    const outcome = this.feedback.outcome();
    if (outcome) this.feedback.dismissOutcome(outcome);
  }

  protected expire(item: FeedbackIncident): void {
    if (waitsForCountdown(item) && item.deadline !== null && item.deadline <= Date.now()) this.feedback.dismiss(item);
  }
}
