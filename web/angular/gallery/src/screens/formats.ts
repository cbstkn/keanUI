import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuDatePipe, KeanuPageHeader, KeanuReferencePipe, type KnownPerson } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** The reader of the page, known by an internal id. */
const READER: KnownPerson = { id: '6f1c2a90-4b7d-4e15-9a3c-0d8e5b7f2a41', name: 'Alex Sample' };
/** Someone else, known to the page only by an internal id. */
const OTHER = 'c3d9e2b1-7a64-4f08-b5e1-92a07c4d6f3e';

/** Dates and references as a reader takes them, in the language of the page. */
@Component({
  selector: 'gallery-formats',
  imports: [KeanuDatePipe, KeanuPageHeader, KeanuReferencePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Formats"
      i18n-title="@@gallery.formats.heading"
      [context]="lookName"
      description="Dates in the language of the page, and references without internal identifiers."
      i18n-description="@@gallery.formats.description"
    />
    <section class="gallery-section" aria-labelledby="dates-heading">
      <h2 id="dates-heading" i18n="@@gallery.formats.dates">Dates</h2>
      <dl class="gallery-terms" data-first-view="status">
        <dt i18n="@@gallery.formats.day">A day</dt>
        <dd>{{ '2026-10-05' | keanuDate }}</dd>
        <dt i18n="@@gallery.formats.instant">An instant, with its time</dt>
        <dd>{{ '2026-10-05T22:30:00Z' | keanuDate: true }}</dd>
        <dt i18n="@@gallery.formats.missing">A missing date</dt>
        <dd>{{ null | keanuDate }}</dd>
      </dl>
    </section>
    <section class="gallery-section" aria-labelledby="references-heading">
      <h2 id="references-heading" i18n="@@gallery.formats.references">References</h2>
      <dl class="gallery-terms">
        <dt i18n="@@gallery.formats.reader">The reader</dt>
        <dd>{{ reader.id | keanuReference: reader }}</dd>
        <dt i18n="@@gallery.formats.readable">A readable reference</dt>
        <dd>{{ 'ORD-2026-1042' | keanuReference }}</dd>
        <dt i18n="@@gallery.formats.someone">Someone else</dt>
        <dd>{{ other | keanuReference: reader }}</dd>
        <dt i18n="@@gallery.formats.unknown">An identifier with no name</dt>
        <dd>{{ other | keanuReference }}</dd>
        <dt i18n="@@gallery.formats.none">No reference</dt>
        <dd>{{ null | keanuReference }}</dd>
      </dl>
    </section>
  `,
})
export class FormatsScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly reader = READER;
  protected readonly other = OTHER;
}
