/**
 * The choices of the playground, shared by the controls and the preview. Each choice applies at once and replaces
 * the address, so the address always reproduces the view: in another language too, since the language links name
 * the same path and query.
 */
import { createStore, type Density, type Width } from '@keanui/ui-core';

import { applyLook, type BrandId, currentLook, type Look, type Theme } from '../look.ts';
import { LOCALE } from '../texts.ts';
import { type Choice, choiceQuery, type ComponentId, type OptionKey, readChoice, valueOf, withComponent } from './options.ts';

export const choice = createStore<Choice>(readChoice(location.search));

/**
 * The width and the density of the floating messages, when they are the component tried. The frame holds them,
 * outside the screen, where an application places them.
 */
export function messagesOf(chosen: Choice): { readonly width: Width | undefined; readonly density: Density | undefined } {
  if (chosen.component !== 'messages') return { width: undefined, density: undefined };
  const density = valueOf(chosen, 'density');
  return { width: valueOf(chosen, 'width') as Width, density: density === 'brand' ? undefined : (density as Density) };
}

/** The query of this view: the choice, then the look where it is not the default. */
function search(chosen: Choice, { brand, theme, style }: Look): string {
  const query = new URLSearchParams(choiceQuery(chosen));
  if (brand !== 'default') query.set('brand', brand);
  if (theme !== 'device') query.set('theme', theme);
  if (style !== 'classic') query.set('style', style);
  return `?${query.toString()}`;
}

function write(): void {
  history.replaceState(history.state, '', `${import.meta.env.BASE_URL}playground${search(choice.get(), currentLook.get())}`);
}

export function choose(component: ComponentId): void {
  choice.set(withComponent(choice.get(), component));
  write();
}

export function set(key: OptionKey, value: string): void {
  choice.set((current) => ({ ...current, values: { ...current.values, [key]: value } }));
  write();
}

export function setLook(brand: BrandId, theme: Theme): void {
  currentLook.set((look) => ({ ...look, brand, theme }));
  applyLook(document.documentElement, currentLook.get());
  write();
}

/** Pass both snapshots so the React Compiler refreshes the language links when either changes. */
export function address(locale: string, chosen: Choice, look: Look): string {
  return `/${locale}/playground${search(chosen, look)}`;
}

/** Whether the page is in this language. */
export function isCurrent(locale: string): boolean {
  return LOCALE === locale.split('-')[0];
}
