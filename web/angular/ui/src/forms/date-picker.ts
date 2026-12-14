import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-date-picker, div[kDatePicker]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-date-picker' },
})
export class KeanuDatePicker extends KeanuControl<'date-picker'> {
  constructor() { super(); this.bind('date-picker'); }
}
