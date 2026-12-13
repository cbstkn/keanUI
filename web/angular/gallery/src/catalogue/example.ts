import { CARD_PADDINGS, CARD_SURFACES } from '@keanui/ui-core';

/** Shared by the two gallery builds. Only the playground receives the mapped component name. */
export function readExample(search: string) {
  const query = new URLSearchParams(search);
  const name = query.get('embed') ?? '';
  const density = (['compact', 'standard', 'comfortable'] as const).find((value) => value === query.get('density'));
  const layout = (['chat', 'inline', 'workbench', 'sidecar', 'floating'] as const).find((value) => value === query.get('layout')) ?? 'chat';
  const surface = CARD_SURFACES.find((value) => value === query.get('surface')) ?? 'panel';
  const padding = CARD_PADDINGS.find((value) => value === query.get('padding')) ?? 'standard';
  const disabled = query.get('disabled') === 'true';
  const component = name === 'sheet' || name === 'bottom-sheet' ? 'dialog' : name;
  query.set('component', component);
  return { name, density, layout, surface, padding, disabled, playground: query.toString() };
}

/** The two localized builds are siblings, including on hosts with a project path. */
export const languageHref = (language: { locale: string }): string => `../${language.locale}/${location.search}`;
