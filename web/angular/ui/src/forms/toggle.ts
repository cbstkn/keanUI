import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-toggle, div[kToggle]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-toggle' },
})
export class KeanuToggle extends KeanuControl<'toggle'> {
  constructor() { super(); this.bind('toggle'); }
}
