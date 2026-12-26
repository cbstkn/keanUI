import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { KeanuCopyFeedback } from './copy-feedback';

/**
 * A support code the reader can give to whoever helps them, with the way to copy it.
 * A long code is shortened on screen (its first and last four characters), and given
 * whole to assistive technology and to the copy. Where it does not fit beside its
 * label it moves to the next line whole; it breaks only where it is wider than a line.
 */
@Component({
  selector: 'keanu-support-code, span[kSupportCode]',
  host: { class: 'keanu-support-code' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuCopyFeedback],
  templateUrl: './support-code.html',
})
export class KeanuSupportCode {
  readonly code = input.required<string>();
  /** What a long code shows on screen; nothing for a code short enough to show whole. */
  protected readonly shortCode = computed(() => {
    const code = this.code();
    return code.length > 20 ? code.slice(0, 4) + '…' + code.slice(-4) : null;
  });
}
