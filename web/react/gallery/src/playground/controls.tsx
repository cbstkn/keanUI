/**
 * The controls of the playground: the component, each of its options, then the brand, the appearance and the
 * language. A list for each, which changes the preview as soon as a value is chosen; the language is a link, since
 * each language is its own build.
 */
import { KEANU_LANGUAGES, useStore } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { brandName, BRANDS, type BrandId, currentLook, type Theme, THEMES, themeName } from '../look.ts';
import { t } from '../texts.ts';
import { COMPONENTS, type ComponentId, componentName, CONTROLS, optionName, valueName, valueOf } from './options.ts';
import { address, choice, choose, isCurrent, set, setLook } from './state.ts';

export function PlaygroundControls(): ReactNode {
  const chosen = useStore(choice);
  const look = useStore(currentLook);
  return element(
    'gallery-controls',
    null,
    <div className="gallery-controls" data-gallery="controls">
      <label className="keanu-field gallery-control-wide">
        <span className="keanu-field-label">{t('gallery.playground.component')}</span>
        <select className="keanu-select" data-control="component" value={chosen.component} onChange={(event) => choose(event.target.value as ComponentId)}>
          {COMPONENTS.map((id) => (
            <option key={id} value={id}>
              {componentName(id)}
            </option>
          ))}
        </select>
      </label>
      {CONTROLS[chosen.component].map(([key, values]) => (
        <label key={key} className="keanu-field">
          <span className="keanu-field-label">{optionName(key)}</span>
          <select className="keanu-select" data-control={key} value={valueOf(chosen, key)} onChange={(event) => set(key, event.target.value)}>
            {values.map((value) => (
              <option key={value} value={value}>
                {valueName(key, value)}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.overview.brand')}</span>
        <select className="keanu-select" data-control="brand" value={look.brand} onChange={(event) => setLook(event.target.value as BrandId, look.theme)}>
          {BRANDS.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brandName(brand.id)}
            </option>
          ))}
        </select>
      </label>
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.overview.theme')}</span>
        <select className="keanu-select" data-control="theme" value={look.theme} onChange={(event) => setLook(look.brand, event.target.value as Theme)}>
          {THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {themeName(theme)}
            </option>
          ))}
        </select>
      </label>
      <div className="keanu-field gallery-control-wide" role="group" aria-labelledby="playground-language" data-gallery="languages">
        <span id="playground-language" className="keanu-field-label">
          {t('gallery.playground.language')}
        </span>
        <ul className="gallery-choices">
          {KEANU_LANGUAGES.map((language) => (
            <li key={language.locale}>
              <a
                className="keanu-button keanu-chip"
                href={address(language.locale, chosen, look)}
                hrefLang={language.locale}
                lang={language.locale}
                aria-current={isCurrent(language.locale) ? 'true' : undefined}
                translate="no"
              >
                {language.nativeName}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>,
  );
}
