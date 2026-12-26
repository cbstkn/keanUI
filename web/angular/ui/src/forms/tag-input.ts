import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-tag-input, div[kTagInput]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-tag-input' },
})
export class KeanuTagInput extends KeanuControl<'tag-input'> {
  constructor() { super(); this.bind('tag-input'); }
}
