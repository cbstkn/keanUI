import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuIcon } from '../icon/icon';

/**
 * The error under a form field: `<p id="name-error" keanuFieldError>Write a name.</p>`,
 * with the field's `aria-describedby` pointing to its id. The id stays on the element,
 * so the field keeps its description; empty, it takes no room.
 */
@Component({
  // An attribute: the element keeps its own tag and the id the field's aria-describedby names.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: '[keanuFieldError]',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-field-error' },
  template: `<keanu-icon class="keanu-field-error-icon" name="error" /><span class="keanu-field-explanation"><ng-content /></span>`,
})
export class KeanuFieldError {}
