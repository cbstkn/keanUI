import { LanguageMenu, PageHeader } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

/** The language menu in both forms, linking to the same screen in the selected locale. */
export function LanguageScreen(): ReactNode {
  return element(
    'gallery-language',
    null,
    <PageHeader data-first-view="status" title={t('gallery.language.heading')} context={lookName(LOOK)} description={t('gallery.language.description')} />,
    <section className="gallery-section" aria-labelledby="compact-heading">
      <h2 id="compact-heading">{t('gallery.language.compact')}</h2>
      <p className="gallery-note">{t('gallery.language.compact.note')}</p>
      <LanguageMenu data-first-view="action" data-gallery="compact" />
    </section>,
    <section className="gallery-section" aria-labelledby="labelled-heading">
      <h2 id="labelled-heading">{t('gallery.language.labelled')}</h2>
      <p className="gallery-note">{t('gallery.language.labelled.note')}</p>
      <LanguageMenu labelled data-gallery="labelled" />
    </section>,
  );
}
