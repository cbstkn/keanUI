/** Dates and references as a reader takes them, in the language of the page. */
import { DateText, type KnownPerson, PageHeader, ReferenceText } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

/** The reader of the page, known by an internal id. */
const READER: KnownPerson = { id: '6f1c2a90-4b7d-4e15-9a3c-0d8e5b7f2a41', name: 'Alex Sample' };
/** Someone else, known to the page only by an internal id. */
const OTHER = 'c3d9e2b1-7a64-4f08-b5e1-92a07c4d6f3e';

export function FormatsScreen(): ReactNode {
  return element(
    'gallery-formats',
    null,
    <PageHeader data-first-view="status" title={t('gallery.formats.heading')} context={lookName(LOOK)} description={t('gallery.formats.description')} />,
    <section className="gallery-section" aria-labelledby="dates-heading">
      <h2 id="dates-heading">{t('gallery.formats.dates')}</h2>
      <dl className="gallery-terms" data-first-view="status">
        <dt>{t('gallery.formats.day')}</dt>
        <dd>
          <DateText value="2026-10-05" />
        </dd>
        <dt>{t('gallery.formats.instant')}</dt>
        <dd>
          <DateText value="2026-10-05T22:30:00Z" withTime />
        </dd>
        <dt>{t('gallery.formats.missing')}</dt>
        <dd>
          <DateText value={null} />
        </dd>
      </dl>
    </section>,
    <section className="gallery-section" aria-labelledby="references-heading">
      <h2 id="references-heading">{t('gallery.formats.references')}</h2>
      <dl className="gallery-terms">
        <dt>{t('gallery.formats.reader')}</dt>
        <dd>
          <ReferenceText value={READER.id} person={READER} />
        </dd>
        <dt>{t('gallery.formats.readable')}</dt>
        <dd>
          <ReferenceText value="ORD-2026-1042" />
        </dd>
        <dt>{t('gallery.formats.someone')}</dt>
        <dd>
          <ReferenceText value={OTHER} person={READER} />
        </dd>
        <dt>{t('gallery.formats.unknown')}</dt>
        <dd>
          <ReferenceText value={OTHER} />
        </dd>
        <dt>{t('gallery.formats.none')}</dt>
        <dd>
          <ReferenceText value={null} />
        </dd>
      </dl>
    </section>,
  );
}
