/** A gallery address carries its brand, appearance and visual style. */
import { inject, InjectionToken, signal, type WritableSignal } from '@angular/core';
import { defaultBrand, harborBrand, meadowBrand, STYLES, type Style } from '@keanui/design';

/** The brands the gallery shows: the neutral default and the two synthetic ones. */
export const BRANDS = [defaultBrand, harborBrand, meadowBrand] as const;
export type BrandId = (typeof BRANDS)[number]['id'];

/** `device` follows the colour scheme of the device; the others set `data-keanu-theme`. */
export const THEMES = ['device', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export interface Look {
  readonly brand: BrandId;
  readonly theme: Theme;
  readonly style: Style;
}

export function readLook(search: string): Look {
  const query = new URLSearchParams(search);
  const brand = BRANDS.find((item) => item.id === query.get('brand'))?.id ?? defaultBrand.id;
  const theme = THEMES.find((item) => item === query.get('theme')) ?? 'device';
  const style = STYLES.find((item) => item === query.get('style')) ?? 'classic';
  return { brand, theme, style };
}

/**
 * Puts the look on the root element, where the brand's tokens and the overlays of
 * the CDK (dialogs and menus, outside the application's element) both find it.
 */
export function applyLook(root: HTMLElement, look: Look): void {
  if (look.style === 'classic') delete root.dataset['keanuStyle'];
  else root.dataset['keanuStyle'] = look.style;
  if (look.brand === defaultBrand.id) delete root.dataset['keanuBrand'];
  else root.dataset['keanuBrand'] = look.brand;
  if (look.theme === 'device') delete root.dataset['keanuTheme'];
  else root.dataset['keanuTheme'] = look.theme;
}

/** The address of a screen in this look, relative to the base of the build (its language). */
export function screenHref(slug: string, look: Look, extra: Record<string, string> = {}): string {
  const query = new URLSearchParams();
  if (look.brand !== defaultBrand.id) query.set('brand', look.brand);
  if (look.theme !== 'device') query.set('theme', look.theme);
  if (look.style !== 'classic') query.set('style', look.style);
  for (const [key, value] of Object.entries(extra)) query.set(key, value);
  const search = query.toString();
  return (slug || './') + (search ? `?${search}` : '');
}

/** The look of the page, read once: every change of look is a new page load, but on the playground. */
export const LOOK = new InjectionToken<Look>('LOOK', { factory: () => readLook(location.search) });

/** The look as it is now: the playground changes it in place, and the links of the frame follow. */
export const CURRENT_LOOK = new InjectionToken<WritableSignal<Look>>('CURRENT_LOOK', { factory: () => signal(inject(LOOK)) });

/** The names of the appearances, in the language of the page. */
export function themeName(theme: Theme): string {
  switch (theme) {
    case 'light':
      return $localize`:@@gallery.theme.light:Light`;
    case 'dark':
      return $localize`:@@gallery.theme.dark:Dark`;
    default:
      return $localize`:@@gallery.theme.device:As the device`;
  }
}

/**
 * The name of a brand in the language of the page: the default brand is a word, translated; the others are names,
 * the same in every language.
 */
export function brandName(id: BrandId): string {
  if (id === defaultBrand.id) return $localize`:@@gallery.brand.default:Default`;
  return (BRANDS.find((item) => item.id === id) ?? defaultBrand).name;
}

/** The look in words, for the line above the title of every screen: `Harbor · Dark`. */
export function lookName(look: Look): string {
  return `${brandName(look.brand)} · ${themeName(look.theme)}`;
}
