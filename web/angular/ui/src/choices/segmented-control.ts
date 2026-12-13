import { booleanAttribute, ChangeDetectionStrategy, Component, computed, forwardRef, inject, input, LOCALE_ID, model, signal } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { IconName } from '@keanui/design';
import { formatNumber } from '@keanui/ui-core';

import { KeanuIcon } from '../icon/icon';
import { KeanuDensity } from '../variants/density';

/** One option of a segmented control. */
export interface SegmentedOption {
  readonly value: string;
  readonly label: string;
  /** A count beside the label, written in the language of the page. */
  readonly count?: number;
  readonly icon?: IconName;
  readonly disabled?: boolean;
}

/** A name for each group that is given none, so that two groups on a page never share their radios. */
let groups = 0;

/**
 * One choice of a few, as segments of one track: `<keanu-segmented-control label="View" [options]="views"
 * [(value)]="view" />`. A radio group (APG radio) of native radios, each in the label that is its segment, so the
 * browser gives the keys: Tab reaches the chosen one, the arrows move and choose. `label` names the group, visually
 * hidden unless `showLabel`. Variants: `icons="leading"` draws each option's icon before its words, `fill` shares the
 * width of the row between the segments, `density` their padding. For more than five options, use a list
 * (`keanu-select`).
 *
 * The host takes no box (`display: contents`): the fieldset is the component, as in the React twin. The density's
 * sizes are set on the host and inherited; its name is shown on the fieldset for the segments' padding.
 */
@Component({
  selector: 'keanu-segmented-control',
  imports: [KeanuIcon],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KeanuSegmentedControl), multi: true }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: { style: 'display: contents' },
  template: `<fieldset
    class="keanu-segmented-control"
    role="radiogroup"
    [attr.aria-busy]="formPending() || null"
    [attr.aria-invalid]="formInvalid() || null"
    [attr.aria-describedby]="formDescription()"
    (focusout)="leave($event)"
    [attr.data-keanu-density]="densityInUse()"
    [attr.data-icons]="shownIcons()"
    [attr.data-fill]="fill() ? '' : null"
    [attr.data-show-label]="showLabel() ? '' : null"
  >
    <legend class="keanu-segmented-control-legend" [class.keanu-visually-hidden]="!showLabel()">{{ label() }}</legend>
    @for (option of options(); track option.value) {
      <label class="keanu-segmented-control-option">
        <input
          type="radio"
          class="keanu-segmented-control-input"
          [name]="groupName()"
          [value]="option.value"
          [checked]="option.value === selected()"
          [disabled]="formDisabled() || !!option.disabled"
          (change)="choose(option.value)"
        />
        @if (shownIcons() === 'leading' && option.icon) {
          <keanu-icon [name]="option.icon" />
        }
        <span class="keanu-segmented-control-label">{{ option.label }}</span>
        @if (option.count !== undefined) {
          <span class="keanu-segmented-control-count">{{ count(option.count) }}</span>
        }
      </label>
    }
  </fieldset>`,
})
export class KeanuSegmentedControl implements ControlValueAccessor {
  readonly formPending = signal(false);
  readonly formInvalid = signal(false);
  readonly formDescription = signal<string | null>(null);
  protected readonly formDisabled = signal(false);
  private readonly formValue = signal<string | null | undefined>(undefined);
  private changed?: (value: string) => void;
  private touched?: () => void;

  // A programmatic write must never echo a valueChange to the parent.
  protected readonly selected = computed(() => this.formValue() === undefined ? this.value() : this.formValue());
  writeValue(value: string | null | undefined): void {
    this.formValue.set(value ?? null);
  }

  registerOnChange(fn: (value: string) => void): void {
    this.changed = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.touched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }

  protected choose(value: string): void {
    if (this.formValue() === undefined) this.value.set(value);
    else this.formValue.set(value);
    this.changed?.(value);
  }

  protected leave(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.touched?.();
  }

  readonly label = input.required<string>();
  readonly options = input.required<readonly SegmentedOption[]>();
  /** The value of the chosen option; none chosen while it matches no option. */
  readonly value = model<string | undefined>(undefined);
  readonly icons = input<'none' | 'leading' | undefined>(undefined);
  readonly fill = input(false, { transform: booleanAttribute });
  readonly showLabel = input(false, { transform: booleanAttribute });
  /** The name of the radios; one is made up when none is given. */
  readonly name = input<string | undefined>(undefined);

  private readonly locale = inject(LOCALE_ID);
  /** The density of the host directive (its own, the region's, the application's), shown on the fieldset. */
  protected readonly densityInUse = inject(KeanuDensity, { self: true }).value;
  private readonly fallbackName = `keanu-segmented-control-${++groups}`;
  /** The icons in use: none unless asked for. */
  protected readonly shownIcons = computed(() => this.icons() ?? 'none');
  protected readonly groupName = computed(() => this.name() ?? this.fallbackName);
  protected count(value: number): string {
    return formatNumber(this.locale, value);
  }
}
