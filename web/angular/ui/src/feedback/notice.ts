import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { iconPath, type IconName } from '@keanui/design';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';
import { KeanuTooltip } from '../variants/tooltip';
import { chosenIcons, KEANU_UI_OPTIONS, type Icons } from '../variants/variants';
import { KeanuFeedback } from './feedback';
import { KeanuSupportCode } from './support-code';
import { KeanuVoice } from './voice';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error' | 'neutral';
/** `inline` and `banner` belong to a page and stay with it; `toast` floats over it (`keanu-messages`). */
export type NoticeSurface = 'inline' | 'banner' | 'toast';

/** What hides the messages of the application from assistive technology while it is open, and speaks for itself. */
const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"], .cdk-overlay-pane';

const ICONS: Record<NoticeTone, IconName> = {
  info: 'info',
  success: 'check-circle',
  warning: 'warning',
  error: 'error',
  neutral: 'notifications',
};

/**
 * A message at its severity, said to assistive technology when it appears: politely, or
 * at once for an error. In a page where `keanu-messages` is placed, the live regions of
 * the messages say it (they are in the page before it, so it is said); elsewhere, and
 * in a dialog, it is a live region of its own. What goes with it (a way to retry, to
 * undo) goes inside the element; a failure shows its support code. In its page, a
 * notice stays quiet about a failure a floating message has said, and shows only its
 * actions while one says it.
 *
 * Variants: a `heading` leads the message in bold (a notice has none by default); `icons="none"` leaves out the icon
 * of the tone (a notice keeps its words, so `only` draws the icon before them); `density` for its padding.
 */
@Component({
  selector: 'keanu-notice',
  imports: [KeanuSupportCode, KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: { class: 'keanu-notice', '[attr.data-tone]': 'tone()', '[attr.data-surface]': 'surface()' },
  template: `
    @if (!repeated() && shownIcons() !== 'none') {
      <svg class="keanu-icon keanu-notice-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false">
        <path [attr.d]="icon()" />
      </svg>
    }
    <div class="keanu-notice-body">
      @if (!repeated()) {
        <span
          class="keanu-notice-message"
          [attr.id]="messageId() || null"
          [attr.role]="own() ? (tone() === 'error' ? 'alert' : 'status') : null"
          [attr.aria-live]="own() ? (tone() === 'error' ? 'assertive' : 'polite') : null"
          [attr.aria-atomic]="own() || null"
          >@if (heading()) {
            <strong class="keanu-notice-heading">{{ heading() }}</strong>&ngsp;
          }{{ message() }}</span
        >
        @if (code(); as code) {
          <keanu-support-code [code]="code" />
        }
      }
      <div class="keanu-notice-actions"><ng-content /></div>
    </div>
    @if (dismissible()) {
      <button
        type="button"
        class="keanu-icon-button keanu-notice-close"
        aria-label="Close message"
        i18n-aria-label="@@keanu.notice.close"
        keanuTooltip
        (click)="dismissed.emit()"
      >
        <keanu-icon name="close" />
      </button>
    }
  `,
})
export class KeanuNotice {
  readonly tone = input<NoticeTone>('info');
  readonly surface = input<NoticeSurface>('inline');
  readonly message = input.required<string>();
  /** Whether the notice is said to assistive technology when it appears. */
  readonly announce = input(true, { transform: booleanAttribute });
  /** An id for the message, for a field or a region that it describes. */
  readonly messageId = input<string | undefined>(undefined);
  /** The support code of a failure. */
  readonly code = input<string | null | undefined>(undefined);
  readonly dismissible = input(false, { transform: booleanAttribute });
  /** A title in bold before the message, said with it. */
  readonly heading = input('');
  /** `none` leaves out the icon of the tone. */
  readonly icons = input<Icons | undefined>(undefined);
  readonly dismissed = output();

  private readonly feedback = inject(KeanuFeedback);
  private readonly voice = inject(KeanuVoice);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly options = inject(KEANU_UI_OPTIONS);
  protected readonly icon = computed(() => iconPath(ICONS[this.tone()]));
  protected readonly shownIcons = computed(() => chosenIcons(this.icons(), this.options, 'leading'));
  /** The words the messages last said for it. */
  private said = '';

  constructor() {
    // Said by the regions of the messages when it appears, and again when its words change.
    afterRenderEffect(() => {
      const words = [this.heading(), this.message()].filter(Boolean).join(' ');
      const urgent = this.tone() === 'error';
      if (!this.live() || this.repeated() || !this.voiced() || words === this.said) return;
      this.said = words;
      this.voice.say(words, urgent);
    });
  }

  /** In a dialog or a sheet: it covers the messages of the application and speaks for itself. */
  private inDialog(): boolean {
    return !!this.element.nativeElement.closest(DIALOG);
  }

  /** In a page, not over it. */
  private inPage(): boolean {
    return this.surface() === 'inline' && !this.inDialog();
  }

  /** Whether the live regions of the messages say it: in a page where they are placed, not among them. */
  private voiced(): boolean {
    return this.voice.speakers() > 0 && !this.inDialog() && !this.element.nativeElement.closest('keanu-messages');
  }

  /** While a floating message says the same failure, its place shows only what can be done about it. */
  protected repeated(): boolean {
    return this.inPage() && this.feedback.reported(this.code(), this.message());
  }

  /**
   * Whether the notice is said. A failure a floating message has already said is shown
   * in its place without being said again: the message goes after a few seconds, and
   * its place speaking up then would interrupt whatever the reader has moved on to.
   */
  protected live(): boolean {
    return this.announce() && !(this.inPage() && this.feedback.announced(this.code()));
  }

  /** Whether the notice is a live region of its own: said, and not by the regions of the messages. */
  protected own(): boolean {
    return this.live() && !this.voiced();
  }
}
