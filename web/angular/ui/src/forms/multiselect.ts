import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-multiselect, div[kMultiselect]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-multiselect' },
})
export class KeanuMultiselect extends KeanuControl<'multiselect'> {
  constructor() { super(); this.bind('multiselect'); }
}
