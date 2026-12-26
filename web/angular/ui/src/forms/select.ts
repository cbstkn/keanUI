import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-select, div[kSelect]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-select' },
})
export class KeanuSelect extends KeanuControl<'select'> {
  constructor() { super(); this.bind('select'); }
}
