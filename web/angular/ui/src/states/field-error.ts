import { ChangeDetectionStrategy, Component } from '@angular/core';

import { KeanuIcon } from '../icon/icon';

/**
 * The error under a form field: `<p id="name-error" kFieldError>Write a name.</p>`,
 * with the field's `aria-describedby` pointing to its id. The id stays on the element,
 * so the field keeps its description; empty, it takes no room.
 */
@Component({
  // An attribute: the element keeps its own tag and the id the field's aria-describedby names.
  selector: '[kFieldError], [keanuFieldError]',
  imports: [KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-field-error' },
  templateUrl: './field-error.html',
})
export class KeanuFieldError {}
