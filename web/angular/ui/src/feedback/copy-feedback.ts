import { Clipboard } from '@angular/cdk/clipboard';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';

import { KeanuIcon } from '../icon/icon';
import { KeanuTooltip } from '../variants/tooltip';

/**
 * A button that copies a value and says whether it worked. Where nothing can copy it
 * (no clipboard, no permission) it shows the whole value in a field, selected and
 * focused, so the reader can copy it by hand. `compact` makes it an icon button, named
 * by its label in a tooltip on hover and focus, its result said to assistive technology only.
 * A copy that worked is shown for `resetAfter` milliseconds (2000), then the button is as
 * before, ready for the next; the value offered to copy by hand stays.
 */
@Component({
  selector: 'keanu-copy-feedback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuIcon, KeanuTooltip],
  host: { class: 'keanu-copy-feedback', '[class.keanu-compact]': 'compact()' },
  template: `
    @if (compact()) {
      <button type="button" class="keanu-icon-button" [attr.aria-label]="label()" keanuTooltip (click)="copy()">
        <keanu-icon [name]="result() === 'copied' ? 'check' : 'copy'" />
      </button>
    } @else {
      <button type="button" class="keanu-link-button" (click)="copy()">{{ label() }}</button>
    }
    <span role="status" aria-live="polite" class="keanu-copy-result" [class.keanu-visually-hidden]="compact()">
      @if (result() === 'copied') {
        {{ copiedMessage() }}
      }
      @if (result() === 'manual') {
        {{ manualMessage() }}
      }
    </span>
    @if (result() === 'manual') {
      <label class="keanu-copy-feedback-field">
        @if (compact()) {
          {{ manualMessage() }}
        } @else if (fieldLabel()) {
          {{ fieldLabel() }}
        } @else {
          <span i18n="@@keanu.copy.field">Full text</span>
        }
        <input class="keanu-copy-feedback-input" #field readonly dir="ltr" [value]="value()" (focus)="field.select()" />
      </label>
    }
  `,
})
export class KeanuCopyFeedback {
  readonly value = input.required<string>();
  /** The words of the button; the name of the icon button when compact. */
  readonly label = input.required<string>();
  readonly copiedMessage = input.required<string>();
  readonly manualMessage = input.required<string>();
  /** The name of the field that offers the value to copy by hand; "Full text" without it. */
  readonly fieldLabel = input('');
  readonly compact = input(false);
  /** How long a copy that worked is shown, in milliseconds; 0 keeps it until the next copy or a new value. */
  readonly resetAfter = input(2000);
  private readonly clipboard = inject(Clipboard);
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The result of the last copy; a new value forgets it. */
  protected readonly result = linkedSignal<string, 'copied' | 'manual' | null>({
    source: this.value,
    computation: () => null,
  });
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  constructor() {
    // The field that offers the value takes the focus as it appears.
    effect(() => this.field()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected async copy(): Promise<void> {
    clearTimeout(this.timer);
    const value = this.value();
    let copied: boolean;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      if (this.value() !== value) return;
      copied = this.clipboard.copy(value);
    }
    if (this.value() !== value) return;
    this.result.set(copied ? 'copied' : 'manual');
    // The check and the words go; emptied, the status says nothing more.
    const after = this.resetAfter();
    if (copied && after > 0) this.timer = setTimeout(() => this.result.set(null), after);
  }
}
