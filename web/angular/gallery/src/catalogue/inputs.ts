import { ChangeDetectionStrategy, Component, inject, LOCALE_ID, signal, ViewEncapsulation } from '@angular/core';
import { KeanuSelect, KeanuCombobox, KeanuMultiselect, KeanuTagInput, KeanuNumberInput, KeanuOtpInput, KeanuDatePicker, KeanuDateRangePicker, KeanuTimePicker, KeanuSlider, KeanuRangeSlider, KeanuToggle, KeanuToggleGroup } from '@keanui/ui';

import { examplesFor } from './input-data';

@Component({
  selector: 'gallery-inputs', styleUrl: './inputs.scss', encapsulation: ViewEncapsulation.None,
  imports: [KeanuSelect, KeanuCombobox, KeanuMultiselect, KeanuTagInput, KeanuNumberInput, KeanuOtpInput, KeanuDatePicker, KeanuDateRangePicker, KeanuTimePicker, KeanuSlider, KeanuRangeSlider, KeanuToggle, KeanuToggleGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (group of demo.groups; track group.id) {
      <section [attr.data-family]="group.id">
        @if (demo.all) {
          <h2><a [href]="demo.href(group.id)" target="_top">{{ group.name }}</a>
            @if (group.related; as other) { <a [href]="demo.href(other[0])" target="_top">{{ other[1] }}</a> }
            <span>{{ group.note }}</span></h2>
        }
        <div class="input-examples">
          @for (item of group.items; track $index) {
            @switch (item.id) {
              @case ('select') { <div kSelect [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('combobox') { <div kCombobox [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('multiselect') { <div kMultiselect [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('tag-input') { <div kTagInput [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('number-input') { <div kNumberInput [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('otp-input') {
                <div class="code-example">
                  <div kOtpInput [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div>
                  @if (item.config.error) {
                    <button type="button" class="retry-code" (click)="item.value = ''; item.config = {hint: demo.reset}">{{ demo.retry }}</button>
                  }
                </div>
              }
              @case ('date-picker') { <div kDatePicker [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('date-range-picker') { <div kDateRangePicker [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('time-picker') { <div kTimePicker (valueChange)="$index === 0 && arrival.set($event ?? arrival())" [label]="item.label" [config]="$index === 1 ? {step: 15, hint: demo.shift(arrival(), item.value)} : item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('slider') { <div kSlider [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('range-slider') { <div kRangeSlider [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('toggle') { <div kToggle [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
              @case ('toggle-group') { <div kToggleGroup [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value"></div> }
            }
          }
        </div>
      </section>
    }
  `,
})
export class InputsDemo {
  protected readonly demo = examplesFor(inject(LOCALE_ID), 'angular');
  protected readonly arrival = signal('08:30');
}
