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
              @case ('select') { <keanu-select [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('combobox') { <keanu-combobox [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('multiselect') { <keanu-multiselect [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('tag-input') { <keanu-tag-input [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('number-input') { <keanu-number-input [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('otp-input') {
                <div class="code-example">
                  <keanu-otp-input [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" />
                  @if (item.config.error) {
                    <button type="button" class="retry-code" (click)="item.value = ''; item.config = {hint: demo.reset}">{{ demo.retry }}</button>
                  }
                </div>
              }
              @case ('date-picker') { <keanu-date-picker [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('date-range-picker') { <keanu-date-range-picker [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('time-picker') { <keanu-time-picker (valueChange)="$index === 0 && arrival.set($event ?? arrival())" [label]="item.label" [config]="$index === 1 ? {step: 15, hint: demo.shift(arrival(), item.value)} : item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('slider') { <keanu-slider [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('range-slider') { <keanu-range-slider [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('toggle') { <keanu-toggle [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
              @case ('toggle-group') { <keanu-toggle-group [label]="item.label" [config]="item.config" [disabled]="demo.disabled" [(value)]="item.value" /> }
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
