import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-combobox, div[kCombobox]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-combobox' },
})
export class KeanuCombobox extends KeanuControl<'combobox'> {
  constructor() { super(); this.bind('combobox'); }
}
