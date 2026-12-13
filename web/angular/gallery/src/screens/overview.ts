import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuButton, KeanuPageHeader } from '@keanui/ui';

import { brandName, BRANDS, LOOK, lookName, screenHref, THEMES, themeName } from '../look';
import { SCREENS } from '../screens';

/** Where the gallery starts: the look to show it in, and every screen. */
@Component({
  selector: 'gallery-overview',
  imports: [KeanuButton, KeanuPageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Component gallery"
      i18n-title="@@gallery.overview.heading"
      [context]="lookName"
      description="Every component of the set, in every state, with synthetic texts."
      i18n-description="@@gallery.overview.description"
    >
      <a keanuButton class="keanu-button-primary" [href]="screenHref('playground', look)" i18n="@@gallery.overview.playground">Try the options</a>
    </keanu-page-header>
    <section class="gallery-section" aria-labelledby="brand-heading">
      <h2 id="brand-heading" i18n="@@gallery.overview.brand">Brand</h2>
      <ul class="gallery-choices" data-first-view="action" data-gallery="brands">
        @for (brand of brands; track brand.id) {
          <li>
            <a
              class="keanu-button keanu-chip"
              [href]="href({ brand: brand.id, theme: look.theme, style: look.style })"
              [attr.aria-current]="brand.id === look.brand ? 'true' : null"
              >{{ brandName(brand.id) }}</a
            >
          </li>
        }
      </ul>
    </section>
    <section class="gallery-section" aria-labelledby="theme-heading">
      <h2 id="theme-heading" i18n="@@gallery.overview.theme">Appearance</h2>
      <ul class="gallery-choices keanu-segmented">
        @for (theme of themes; track theme) {
          <li>
            <a
              class="keanu-button keanu-chip"
              [href]="href({ brand: look.brand, theme, style: look.style })"
              [attr.aria-current]="theme === look.theme ? 'true' : null"
              >{{ themeName(theme) }}</a
            >
          </li>
        }
      </ul>
    </section>
    <section class="gallery-section" aria-labelledby="screens-heading">
      <h2 id="screens-heading" i18n="@@gallery.overview.screens">Screens</h2>
      <ul class="gallery-index">
        @for (screen of screens; track screen.slug) {
          <li>
            <a [href]="screenHref(screen.slug, look)">{{ screen.name }}</a>
            <span>{{ screen.summary }}</span>
          </li>
        }
      </ul>
    </section>
  `,
})
export class OverviewScreen {
  protected readonly look = inject(LOOK);
  protected readonly lookName = lookName(this.look);
  protected readonly brands = BRANDS;
  protected readonly themes = THEMES;
  /** Every screen but this one and the playground, which the header offers on its own line. */
  protected readonly screens = SCREENS.filter((screen) => screen.slug !== '' && screen.slug !== 'playground');
  protected readonly themeName = themeName;
  protected readonly brandName = brandName;
  protected readonly screenHref = screenHref;

  protected href(look: Parameters<typeof screenHref>[1]): string {
    return screenHref('', look);
  }
}
