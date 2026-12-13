import { isPlatformBrowser } from '@angular/common';
import { booleanAttribute, ChangeDetectionStrategy, Component, DestroyRef, Directive, effect, ElementRef, inject, input, LOCALE_ID, model, PLATFORM_ID } from '@angular/core';
import { bindInput, type InputKind, type InputOptions, type InputValues } from '@keanui/ui-inputs';

@Directive()
abstract class KeanuControl<K extends InputKind> {
  readonly label = input.required<string>();
  readonly config = input<Omit<InputOptions, 'label'>>({});
  readonly name = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly value = model<InputValues[K]>();

  protected bind(kind: K) {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const locale = inject(LOCALE_ID);
    const field = bindInput(host, kind, next => this.value.set(next));
    effect(() => {
      const config = this.config();
      const name = this.name();
      field.update({
        locale, ...config, label: this.label(), disabled: this.disabled() || !!config.disabled, ...(name ? {name} : {}),
      }, this.value());
    });
    inject(DestroyRef).onDestroy(() => field.destroy());
  }
}

@Component({
  selector: 'keanu-select', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-select' },
})
export class KeanuSelect extends KeanuControl<'select'> {
  constructor() { super(); this.bind('select'); }
}

@Component({
  selector: 'keanu-combobox', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-combobox' },
})
export class KeanuCombobox extends KeanuControl<'combobox'> {
  constructor() { super(); this.bind('combobox'); }
}

@Component({
  selector: 'keanu-multiselect', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-multiselect' },
})
export class KeanuMultiselect extends KeanuControl<'multiselect'> {
  constructor() { super(); this.bind('multiselect'); }
}

@Component({
  selector: 'keanu-tag-input', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-tag-input' },
})
export class KeanuTagInput extends KeanuControl<'tag-input'> {
  constructor() { super(); this.bind('tag-input'); }
}

@Component({
  selector: 'keanu-number-input', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-number-input' },
})
export class KeanuNumberInput extends KeanuControl<'number-input'> {
  constructor() { super(); this.bind('number-input'); }
}

@Component({
  selector: 'keanu-otp-input', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-otp-input' },
})
export class KeanuOtpInput extends KeanuControl<'otp-input'> {
  constructor() { super(); this.bind('otp-input'); }
}

@Component({
  selector: 'keanu-date-picker', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-date-picker' },
})
export class KeanuDatePicker extends KeanuControl<'date-picker'> {
  constructor() { super(); this.bind('date-picker'); }
}

@Component({
  selector: 'keanu-date-range-picker', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-date-range-picker' },
})
export class KeanuDateRangePicker extends KeanuControl<'date-range-picker'> {
  constructor() { super(); this.bind('date-range-picker'); }
}

@Component({
  selector: 'keanu-time-picker', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-time-picker' },
})
export class KeanuTimePicker extends KeanuControl<'time-picker'> {
  constructor() { super(); this.bind('time-picker'); }
}

@Component({
  selector: 'keanu-slider', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-slider' },
})
export class KeanuSlider extends KeanuControl<'slider'> {
  constructor() { super(); this.bind('slider'); }
}

@Component({
  selector: 'keanu-range-slider', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-range-slider' },
})
export class KeanuRangeSlider extends KeanuControl<'range-slider'> {
  constructor() { super(); this.bind('range-slider'); }
}

@Component({
  selector: 'keanu-toggle', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-toggle' },
})
export class KeanuToggle extends KeanuControl<'toggle'> {
  constructor() { super(); this.bind('toggle'); }
}

@Component({
  selector: 'keanu-toggle-group', template: '', changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-toggle-group' },
})
export class KeanuToggleGroup extends KeanuControl<'toggle-group'> {
  constructor() { super(); this.bind('toggle-group'); }
}
