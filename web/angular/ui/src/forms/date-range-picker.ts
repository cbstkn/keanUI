import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-date-range-picker, div[kDateRangePicker]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-date-range-picker' },
})
export class KeanuDateRangePicker extends KeanuControl<'date-range-picker'> {
  constructor() { super(); this.bind('date-range-picker'); }
}
