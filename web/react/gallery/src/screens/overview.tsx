/** Where the gallery starts: the look to show it in, and every screen. */
import { Button, PageHeader } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { brandName, BRANDS, type Look, LOOK, lookName, screenHref, THEMES, themeName } from '../look.ts';
import { SCREENS } from '../screens.ts';
import { t } from '../texts.ts';

/** Every screen but this one and the playground, which the header offers on its own line. */
const LISTED = SCREENS.filter((screen) => screen.slug !== '' && screen.slug !== 'playground');

export function OverviewScreen(): ReactNode {
  const look = LOOK;
  const href = (other: Look): string => screenHref('', other);
  return element(
    'gallery-overview',
    null,
    <PageHeader data-first-view="status" title={t('gallery.overview.heading')} context={lookName(look)} description={t('gallery.overview.description')}>
      <Button render={<a href={screenHref('playground', look)} />} className="keanu-button-primary">
        {t('gallery.overview.playground')}
      </Button>
    </PageHeader>,
    <section className="gallery-section" aria-labelledby="brand-heading">
      <h2 id="brand-heading">{t('gallery.overview.brand')}</h2>
      <ul className="gallery-choices" data-first-view="action" data-gallery="brands">
        {BRANDS.map((brand) => (
          <li key={brand.id}>
            <a className="keanu-button keanu-chip" href={href({ brand: brand.id, theme: look.theme, style: look.style })} aria-current={brand.id === look.brand ? 'true' : undefined}>
              {brandName(brand.id)}
            </a>
          </li>
        ))}
      </ul>
    </section>,
    <section className="gallery-section" aria-labelledby="theme-heading">
      <h2 id="theme-heading">{t('gallery.overview.theme')}</h2>
      <ul className="gallery-choices keanu-segmented">
        {THEMES.map((theme) => (
          <li key={theme}>
            <a className="keanu-button keanu-chip" href={href({ brand: look.brand, theme, style: look.style })} aria-current={theme === look.theme ? 'true' : undefined}>
              {themeName(theme)}
            </a>
          </li>
        ))}
      </ul>
    </section>,
    <section className="gallery-section" aria-labelledby="screens-heading">
      <h2 id="screens-heading">{t('gallery.overview.screens')}</h2>
      <ul className="gallery-index">
        {LISTED.map((screen) => (
          <li key={screen.slug}>
            <a href={screenHref(screen.slug, look)}>{screen.name}</a>
            <span>{screen.summary}</span>
          </li>
        ))}
      </ul>
    </section>,
  );
}
