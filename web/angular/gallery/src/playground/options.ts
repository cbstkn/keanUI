/**
 * What the playground offers: the components, the options of each with their values
 * (the first is the default, which keeps the component as it ships), their names in
 * the language of the page, and the address that holds a choice. The values are those
 * of @keanui/ui; the address uses them as they are, so a link names the same inputs as
 * the code.
 */
export const COMPONENTS = [
  'button',
  'page-header',
  'notice',
  'empty-state',
  'status-chip',
  'pager',
  'language-menu',
  'messages',
  'dialog',
  'side-sheet',
] as const;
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
  label: ['code', 'name'],
} as const;

/** The options of each component, in the order of its controls, each with its values (the default first). */
/** The values of an option: never empty, the default first. */
type Values = readonly [string, ...string[]];

export const CONTROLS: Record<ComponentId, readonly (readonly [OptionKey, Values])[]> = {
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
  pager: [
    ['layout', ['full', 'minimal']],
    ['icons', ['only', 'leading', 'none']],
    ['density', OPTIONS.density],
  ],
  'language-menu': [
    ['icons', ['leading', 'none', 'only']],
    ['label', OPTIONS.label],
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
      return $localize`:@@gallery.playground.component.button:Button`;
    case 'page-header':
      return $localize`:@@gallery.playground.component.pageHeader:Page header`;
    case 'notice':
      return $localize`:@@gallery.playground.component.notice:Notice`;
    case 'empty-state':
      return $localize`:@@gallery.playground.component.emptyState:Empty state`;
    case 'status-chip':
      return $localize`:@@gallery.playground.component.statusChip:Status chip`;
    case 'pager':
      return $localize`:@@gallery.playground.component.pager:Pager`;
    case 'language-menu':
      return $localize`:@@gallery.playground.component.languageMenu:Language menu`;
    case 'messages':
      return $localize`:@@gallery.playground.component.messages:Floating messages`;
    case 'dialog':
      return $localize`:@@gallery.playground.component.dialog:Dialog`;
    case 'side-sheet':
      return $localize`:@@gallery.playground.component.sideSheet:Side sheet`;
  }
}

/** The names of the options. */
export function optionName(key: OptionKey): string {
  switch (key) {
    case 'width':
      return $localize`:@@gallery.playground.option.width:Width`;
    case 'density':
      return $localize`:@@gallery.playground.option.density:Density`;
    case 'layout':
      return $localize`:@@gallery.playground.option.layout:Layout`;
    case 'icons':
      return $localize`:@@gallery.playground.option.icons:Icons`;
    case 'surface':
      return $localize`:@@gallery.playground.option.surface:Surface`;
    case 'heading':
      return $localize`:@@gallery.playground.option.heading:Title`;
    case 'action':
      return $localize`:@@gallery.playground.option.action:Action`;
    case 'label':
      return $localize`:@@gallery.playground.option.label:Language shown as`;
    case 'flags':
      return $localize`:@@gallery.playground.option.flags:Flags`;
    case 'details':
      return $localize`:@@gallery.playground.option.details:Context on a phone`;
  }
}

/** The names of the values, by option, since one word means another thing in another option. */
export function valueName(key: OptionKey, value: string): string {
  const names: Record<string, string> = {
    'width.regular': $localize`:@@gallery.playground.width.regular:Regular`,
    'width.narrow': $localize`:@@gallery.playground.width.narrow:Narrow`,
    'width.wide': $localize`:@@gallery.playground.width.wide:Wide`,
    'density.brand': $localize`:@@gallery.playground.density.brand:The brand's`,
    'density.compact': $localize`:@@gallery.playground.density.compact:Compact`,
    'density.standard': $localize`:@@gallery.playground.density.standard:Standard`,
    'density.comfortable': $localize`:@@gallery.playground.density.comfortable:Comfortable`,
    'layout.inline': $localize`:@@gallery.playground.layout.inline:Actions beside the title`,
    'layout.stacked': $localize`:@@gallery.playground.layout.stacked:Actions under the title`,
    'layout.full': $localize`:@@gallery.playground.layout.full:Every control`,
    'layout.minimal': $localize`:@@gallery.playground.layout.minimal:Previous and next`,
    'icons.none': $localize`:@@gallery.playground.icons.none:No icon`,
    'icons.leading': $localize`:@@gallery.playground.icons.leading:Icon and words`,
    'icons.only': $localize`:@@gallery.playground.icons.only:Icon only`,
    'surface.inline': $localize`:@@gallery.playground.surface.inline:In the page`,
    'surface.banner': $localize`:@@gallery.playground.surface.banner:Banner`,
    'surface.toast': $localize`:@@gallery.playground.surface.toast:Floating`,
    'heading.off': $localize`:@@gallery.playground.heading.off:Without a title`,
    'heading.on': $localize`:@@gallery.playground.heading.on:With a title`,
    'action.on': $localize`:@@gallery.playground.action.on:With an action`,
    'action.off': $localize`:@@gallery.playground.action.off:Without an action`,
    'label.code': $localize`:@@gallery.playground.label.code:Code`,
    'label.name': $localize`:@@gallery.playground.label.name:Name`,
    'flags.on': $localize`:@@gallery.playground.flags.on:With flags`,
    'flags.off': $localize`:@@gallery.playground.flags.off:Without flags`,
    'details.off': $localize`:@@gallery.playground.details.off:Hidden`,
    'details.on': $localize`:@@gallery.playground.details.on:Shown`,
  };
  return names[`${key}.${value}`] ?? value;
}
