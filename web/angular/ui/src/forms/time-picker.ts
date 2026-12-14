import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-time-picker, div[kTimePicker]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-time-picker' },
})
export class KeanuTimePicker extends KeanuControl<'time-picker'> {
  constructor() { super(); this.bind('time-picker'); }
}
