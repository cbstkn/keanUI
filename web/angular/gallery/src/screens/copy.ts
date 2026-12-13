import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuCopyFeedback, KeanuCountdown, KeanuPageHeader, KeanuSupportCode } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** Copying a value, the support code a failure shows, and the wait before a retry. */
@Component({
  selector: 'gallery-copy',
  imports: [KeanuCopyFeedback, KeanuCountdown, KeanuPageHeader, KeanuSupportCode],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Copy and support codes"
      i18n-title="@@gallery.copy.heading"
      [context]="lookName"
      description="A value copied with one press; where nothing can copy it, the value offered to copy by hand."
      i18n-description="@@gallery.copy.description"
    />
    <section class="gallery-section" aria-labelledby="copy-heading">
      <h2 id="copy-heading" i18n="@@gallery.copy.copy">Copy feedback</h2>
      <div class="gallery-stack" data-first-view="action">
        <p class="gallery-copy" data-gallery="copy">
          <span>ORD-2026-1042</span>
          <keanu-copy-feedback
            value="ORD-2026-1042"
            label="Copy the reference"
            i18n-label="@@gallery.copy.label"
            copiedMessage="Reference copied"
            i18n-copiedMessage="@@gallery.copy.copied"
            manualMessage="Select the reference and copy it."
            i18n-manualMessage="@@gallery.copy.manual"
            [resetAfter]="0"
          />
        </p>
        <p class="gallery-copy" data-gallery="copy-compact">
          <span>PRJ-2026-0042</span>
          <keanu-copy-feedback
            value="PRJ-2026-0042"
            label="Copy the project reference"
            i18n-label="@@gallery.copy.compactLabel"
            copiedMessage="Project reference copied"
            i18n-copiedMessage="@@gallery.copy.compactCopied"
            manualMessage="Select the project reference and copy it."
            i18n-manualMessage="@@gallery.copy.compactManual"
            [compact]="true"
            [resetAfter]="0"
          />
        </p>
      </div>
    </section>
    <section class="gallery-section" aria-labelledby="code-heading">
      <h2 id="code-heading" i18n="@@gallery.copy.codes">Support codes</h2>
      <div class="gallery-stack">
        <keanu-support-code code="GA-7F3A" />
        <keanu-support-code code="GA-3C7E19A0B5D2F846" />
        <!-- Longer than 20 characters (a code with a request number): shortened on screen, whole when read. -->
        <keanu-support-code code="GA-3C7E19A0B5D2F846-0042" />
      </div>
    </section>
    <section class="gallery-section" aria-labelledby="countdown-heading">
      <h2 id="countdown-heading" i18n="@@gallery.copy.countdown">Countdown</h2>
      <div class="gallery-stack">
        <keanu-countdown [deadline]="later" />
        <keanu-countdown [deadline]="past" />
      </div>
    </section>
  `,
})
export class CopyScreen {
  protected readonly lookName = lookName(inject(LOOK));
  /** A retry allowed in 90 seconds, and one already allowed. */
  protected readonly later = Date.now() + 90_000;
  protected readonly past = Date.now() - 1_000;
}
