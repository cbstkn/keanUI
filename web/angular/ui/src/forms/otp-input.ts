import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuControl } from './control';

@Component({
  selector: 'keanu-otp-input, div[kOtpInput]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-input-otp-input' },
})
export class KeanuOtpInput extends KeanuControl<'otp-input'> {
  constructor() { super(); this.bind('otp-input'); }
}
