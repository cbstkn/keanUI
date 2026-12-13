import { booleanAttribute, ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID } from '@angular/core';

/**
 * A named progress bar for an operation that runs: indeterminate until it knows how far it is (0 to 100). With
 * `percentage` it also shows how far in words at the end of its label ("40%"), for the eye: assistive technology
 * reads the bar's own value. The bar is drawn alike in every engine, in the colours of the brand: a track of the
 * subtle surface, the part done in the accent colour; an indeterminate bar is the track alone until it knows.
 */
@Component({
  selector: 'keanu-progress',
  host: { class: 'keanu-progress' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="keanu-progress-field">
      <span class="keanu-progress-label">
        <span>{{ label() }}</span>
        @if (shownValue(); as shown) {
          <span class="keanu-progress-value" aria-hidden="true">{{ shown }}</span>
        }
      </span>
      <progress class="keanu-progress-bar" max="100" [attr.value]="value()"></progress>
    </label>
  `,
})
export class KeanuProgress {
  readonly label = input.required<string>();
  readonly value = input<number | null>(null);
  /** Shows how far it is in words beside the label, where the value is known. */
  readonly percentage = input(false, { transform: booleanAttribute });
  private readonly format = new Intl.NumberFormat(inject(LOCALE_ID), { style: 'percent', maximumFractionDigits: 0 });
  protected readonly shownValue = computed(() => {
    const value = this.value();
    if (!this.percentage() || value === null || !Number.isFinite(value)) return '';
    return this.format.format(Math.min(100, Math.max(0, value)) / 100);
  });
}
