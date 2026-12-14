import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-number-input, div[kNumberInput]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-number-input' },
})
export class KeanuNumberInput extends KeanuControl<'number-input'> {
  constructor() { super(); this.bind('number-input'); }
}
