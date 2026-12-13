import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { KeanuCopyFeedback } from './copy-feedback';

/**
 * A support code the reader can give to whoever helps them, with the way to copy it.
 * A long code is shortened on screen (its first and last four characters), and given
 * whole to assistive technology and to the copy. Where it does not fit beside its
 * label it moves to the next line whole; it breaks only where it is wider than a line.
 */
@Component({
  selector: 'keanu-support-code',
  host: { class: 'keanu-support-code' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuCopyFeedback],
  template: `
    <span class="keanu-support-code-reference"
      ><span class="keanu-support-code-label" i18n="@@keanu.supportCode.label">Support code</span>&ngsp;<code
        class="keanu-support-code-value"
        dir="ltr"
        [attr.aria-hidden]="shortCode() ? 'true' : null"
        [class.keanu-support-code-short]="!!shortCode()"
        >{{ shortCode() ?? code() }}</code
      >@if (shortCode()) {
        <span class="keanu-visually-hidden" dir="ltr">{{ code() }}</span>
      }</span
    >
    <keanu-copy-feedback
      [value]="code()"
      label="Copy code"
      i18n-label="@@keanu.supportCode.copy"
      copiedMessage="Code copied"
      i18n-copiedMessage="@@keanu.supportCode.copied"
      manualMessage="Copy the selected code by hand."
      i18n-manualMessage="@@keanu.supportCode.manual"
      fieldLabel="Full code"
      i18n-fieldLabel="@@keanu.supportCode.field"
    />
  `,
})
export class KeanuSupportCode {
  readonly code = input.required<string>();
  /** What a long code shows on screen; nothing for a code short enough to show whole. */
  protected readonly shortCode = computed(() => {
    const code = this.code();
    return code.length > 20 ? code.slice(0, 4) + '…' + code.slice(-4) : null;
  });
}
