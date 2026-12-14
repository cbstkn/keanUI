import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-slider, div[kSlider]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-slider' },
})
export class KeanuSlider extends KeanuControl<'slider'> {
  constructor() { super(); this.bind('slider'); }
}
