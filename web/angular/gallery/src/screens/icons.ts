import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ICON_NAMES } from '@keanui/design';
import { KeanuIcon, KeanuPageHeader, KeanuTooltip } from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** Every icon of the set, each beside its name, and one icon that is the only label of its button. */
@Component({
  selector: 'gallery-icons',
  imports: [KeanuIcon, KeanuPageHeader, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div kPageHeader
      data-first-view="status"
      title="Icons"
      i18n-title="@@gallery.icons.heading"
      [context]="lookName"
      description="Inline, in the colour of the text around them; decoration unless they are the only label."
      i18n-description="@@gallery.icons.description"
    >
      <button type="button" class="keanu-icon-button" data-first-view="action" kTooltip="Search" i18n-kTooltip="@@gallery.icons.search">
        <span kIcon name="search" label="Search" i18n-label="@@gallery.icons.search"></span>
      </button>
    </div>
    <ul class="gallery-icons" translate="no">
      @for (name of names; track name) {
        <li><span kIcon [name]="name"></span><span>{{ name }}</span></li>
      }
    </ul>
  `,
})
export class IconsScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly names = ICON_NAMES;
}
