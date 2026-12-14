import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-range-slider, div[kRangeSlider]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-range-slider' },
})
export class KeanuRangeSlider extends KeanuControl<'range-slider'> {
  constructor() { super(); this.bind('range-slider'); }
}
