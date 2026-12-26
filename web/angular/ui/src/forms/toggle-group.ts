import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-toggle-group, div[kToggleGroup]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-toggle-group' },
})
export class KeanuToggleGroup extends KeanuControl<'toggle-group'> {
  constructor() { super(); this.bind('toggle-group'); }
}
