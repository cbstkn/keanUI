import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuLanguageMenu, KeanuPageHeader } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** The language menu in its two forms; each language links this same screen in its own build. */
@Component({
  selector: 'gallery-language',
  imports: [KeanuLanguageMenu, KeanuPageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Language menu"
      i18n-title="@@gallery.language.heading"
      [context]="lookName"
      description="Every language by its own name and flag; the page's language is checked and has no link."
      i18n-description="@@gallery.language.description"
    />
    <section class="gallery-section" aria-labelledby="compact-heading">
      <h2 id="compact-heading" i18n="@@gallery.language.compact">Compact</h2>
      <p class="gallery-note" i18n="@@gallery.language.compact.note">The icon and the code of the page's language, for a top bar on a phone.</p>
      <keanu-language-menu data-first-view="action" data-gallery="compact" />
    </section>
    <section class="gallery-section" aria-labelledby="labelled-heading">
      <h2 id="labelled-heading" i18n="@@gallery.language.labelled">With the name</h2>
      <p class="gallery-note" i18n="@@gallery.language.labelled.note">The name of the page's language, where there is room.</p>
      <keanu-language-menu labelled data-gallery="labelled" />
    </section>
  `,
})
export class LanguageScreen {
  protected readonly lookName = lookName(inject(LOOK));
}
