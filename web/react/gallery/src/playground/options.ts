/**
 * What the playground offers: the components, the options of each with their values (the first is the default, which
 * keeps the component as it ships), their names in the language of the page, and the address that holds a choice.
 * The options and their values are those of the component manifest of @keanui/ui-core (density `brand` is its `''`,
 * none of its own; `details` is the page header's `phoneDetails`), in the order and with the defaults of the Angular
 * gallery's playground, so that an address names the same view in both galleries; `heading`, `action`, `label` and
 * `flags` are the gallery's own controls.
 */
import { isText, t } from '../texts.ts';

export const COMPONENTS = ['button', 'page-header', 'notice', 'empty-state', 'status-chip', 'pager', 'language-menu', 'messages', 'dialog', 'side-sheet'] as const;
export type ComponentId = (typeof COMPONENTS)[number];

/** The options, by the key they take in the address. */
export type OptionKey = 'width' | 'density' | 'layout' | 'icons' | 'surface' | 'heading' | 'action' | 'label' | 'flags' | 'details';

/** The values options share across components; density `brand` is the brand's own, no input. */
const OPTIONS = {
  width: ['regular', 'narrow', 'wide'],
  density: ['brand', 'compact', 'standard', 'comfortable'],
  surface: ['inline', 'banner', 'toast'],
  heading: ['off', 'on'],
  action: ['on', 'off'],
} as const;

/** The values of an option: never empty, the default first. */
type Values = readonly [string, ...string[]];

/** The options of each component, in the order of its controls, each with its values (the default first). */
export const CONTROLS: Readonly<Record<ComponentId, readonly (readonly [OptionKey, Values])[]>> = {
  button: [
    ['icons', ['leading', 'none', 'only']],
    ['density', OPTIONS.density],
  ],
  'page-header': [
    ['layout', ['inline', 'stacked']],
    ['icons', ['leading', 'none', 'only']],
    ['density', OPTIONS.density],
    ['details', ['off', 'on']],
  ],
  notice: [
    ['surface', OPTIONS.surface],
    ['heading', OPTIONS.heading],
    ['icons', ['leading', 'none']],
    ['density', OPTIONS.density],
  ],
  'empty-state': [
    ['icons', ['leading', 'none']],
    ['action', OPTIONS.action],
    ['density', OPTIONS.density],
  ],
  'status-chip': [
    ['icons', ['none', 'leading', 'only']],
    ['density', OPTIONS.density],
  ],
  'language-menu': [
    ['icons', ['leading', 'none', 'only']],
    ['label', ['code', 'name']],
    ['flags', ['on', 'off']],
  ],
  messages: [
    ['width', OPTIONS.width],
    ['density', OPTIONS.density],
  ],
  dialog: [
    ['width', OPTIONS.width],
    ['density', OPTIONS.density],
  ],
  'side-sheet': [
    ['width', OPTIONS.width],
    ['density', OPTIONS.density],
  ],
  pager: [
    ['layout', ['full', 'minimal']],
    ['icons', ['only', 'leading', 'none']],
    ['density', OPTIONS.density],
  ],
};

/** A choice: the component and the value of each of its options. */
export interface Choice {
  readonly component: ComponentId;
  readonly values: Readonly<Partial<Record<OptionKey, string>>>;
}

/** The choice an address holds; a component or a value it does not know is the default. */
export function readChoice(search: string): Choice {
  const query = new URLSearchParams(search);
  const component = COMPONENTS.find((id) => id === query.get('component')) ?? 'button';
  const values: Partial<Record<OptionKey, string>> = {};
  for (const [key, allowed] of CONTROLS[component]) {
    const value = query.get(key);
    values[key] = value !== null && allowed.includes(value) ? value : allowed[0];
  }
  return { component, values };
}

/** The value of an option in a choice, its default when the component has no such option. */
export function valueOf(choice: Choice, key: OptionKey): string {
  return choice.values[key] ?? CONTROLS[choice.component].find(([option]) => option === key)?.[1][0] ?? '';
}

/** The options of a choice that differ from their default: those the address and the code name. */
export function changed(choice: Choice): [OptionKey, string][] {
  return CONTROLS[choice.component]
    .filter(([key, allowed]) => (choice.values[key] ?? allowed[0]) !== allowed[0])
    .map(([key, allowed]) => [key, choice.values[key] ?? allowed[0]]);
}

/**
 * Another component, keeping the density and the width chosen (they mean the same on every component); the icons
 * and the layout start from the new component's defaults, which differ from one component to the next.
 */
export function withComponent(choice: Choice, component: ComponentId): Choice {
  const values: Partial<Record<OptionKey, string>> = {};
  for (const [key, allowed] of CONTROLS[component]) {
    const kept = key === 'density' || key === 'width' ? choice.values[key] : undefined;
    values[key] = kept !== undefined && allowed.includes(kept) ? kept : allowed[0];
  }
  return { component, values };
}

/** The query of an address that holds a choice: the component, then each option that is not its default. */
export function choiceQuery(choice: Choice): [string, string][] {
  return [['component', choice.component], ...changed(choice)];
}

/** The names of the components, in the language of the page. */
export function componentName(id: ComponentId): string {
  switch (id) {
    case 'button':
      return t('gallery.playground.component.button');
    case 'page-header':
      return t('gallery.playground.component.pageHeader');
    case 'notice':
      return t('gallery.playground.component.notice');
    case 'empty-state':
      return t('gallery.playground.component.emptyState');
    case 'status-chip':
      return t('gallery.playground.component.statusChip');
    case 'language-menu':
      return t('gallery.playground.component.languageMenu');
    case 'pager':
      return t('gallery.playground.component.pager');
    case 'messages':
      return t('gallery.playground.component.messages');
    case 'dialog':
      return t('gallery.playground.component.dialog');
    case 'side-sheet':
      return t('gallery.playground.component.sideSheet');
  }
}

/** The names of the options. */
export function optionName(key: OptionKey): string {
  switch (key) {
    case 'width':
      return t('gallery.playground.option.width');
    case 'density':
      return t('gallery.playground.option.density');
    case 'layout':
      return t('gallery.playground.option.layout');
    case 'icons':
      return t('gallery.playground.option.icons');
    case 'surface':
      return t('gallery.playground.option.surface');
    case 'heading':
      return t('gallery.playground.option.heading');
    case 'action':
      return t('gallery.playground.option.action');
    case 'label':
      return t('gallery.playground.option.label');
    case 'flags':
      return t('gallery.playground.option.flags');
    case 'details':
      return t('gallery.playground.option.details');
  }
}

/** The names of the values, by option, since one word means another thing in another option. */
export function valueName(key: OptionKey, value: string): string {
  const id = `gallery.playground.${key}.${value}`;
  return isText(id) ? t(id) : value;
}
