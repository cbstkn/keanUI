/** Copying a value, the support code a failure shows, and the wait before a retry. */
import { CopyFeedback, Countdown, PageHeader, SupportCode } from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

export function CopyScreen(): ReactNode {
  // A retry allowed in 90 seconds, and one already allowed.
  const [[later, past]] = useState(() => [Date.now() + 90_000, Date.now() - 1_000] as const);
  return element(
    'gallery-copy',
    null,
    <PageHeader data-first-view="status" title={t('gallery.copy.heading')} context={lookName(LOOK)} description={t('gallery.copy.description')} />,
    <section className="gallery-section" aria-labelledby="copy-heading">
      <h2 id="copy-heading">{t('gallery.copy.copy')}</h2>
      <div className="gallery-stack" data-first-view="action">
        <p className="gallery-copy" data-gallery="copy">
          <span>ORD-2026-1042</span>
          <CopyFeedback
            value="ORD-2026-1042"
            label={t('gallery.copy.label')}
            copiedMessage={t('gallery.copy.copied')}
            manualMessage={t('gallery.copy.manual')}
            resetAfter={0}
          />
        </p>
        <p className="gallery-copy" data-gallery="copy-compact">
          <span>PRJ-2026-0042</span>
          <CopyFeedback
            value="PRJ-2026-0042"
            label={t('gallery.copy.compactLabel')}
            copiedMessage={t('gallery.copy.compactCopied')}
            manualMessage={t('gallery.copy.compactManual')}
            compact
            resetAfter={0}
          />
        </p>
      </div>
    </section>,
    <section className="gallery-section" aria-labelledby="code-heading">
      <h2 id="code-heading">{t('gallery.copy.codes')}</h2>
      <div className="gallery-stack">
        <SupportCode code="GA-7F3A" />
        <SupportCode code="GA-3C7E19A0B5D2F846" />
        {/* Longer than 20 characters (a code with a request number): shortened on screen, whole when read. */}
        <SupportCode code="GA-3C7E19A0B5D2F846-0042" />
      </div>
    </section>,
    <section className="gallery-section" aria-labelledby="countdown-heading">
      <h2 id="countdown-heading">{t('gallery.copy.countdown')}</h2>
      <div className="gallery-stack">
        <Countdown deadline={later} />
        <Countdown deadline={past} />
      </div>
    </section>,
  );
}
