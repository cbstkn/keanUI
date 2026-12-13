/**
 * The vocabulary of the variants: the options a project chooses on the same
 * component, with the same names on every component that has them. Each is an input
 * with a default that keeps the component as it was; `provideKeanuUi()` sets the
 * defaults of a whole application. A proposal: the names and the values may change
 * before the first release.
 */
import { type EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { Density } from '@keanui/design';
import type { Icons, Width } from '@keanui/ui-core';

/**
 * The widths (how much room a container takes across) and the icons (where a component draws its icon: not at all,
 * before its words, or in place of them) are the shared vocabulary of `@keanui/ui-core`. A component that is words by
 * nature (a notice, an empty state) keeps them with `only` and draws its icon before them.
 */
export { chosenIcons, ICONS, type Icons, type Width, WIDTHS } from '@keanui/ui-core';

/** The defaults of every component of an application; a component's own input wins. */
export interface KeanuUiOptions {
  /** The density of the components (their spacing and the controls inside); the brand's without it. */
  readonly density?: Density;
  /** The icons of the components that have them; each component's own default without it. */
  readonly icons?: Icons;
  /** The width of dialogs, side sheets and the floating messages; `regular` without it. */
  readonly width?: Width;
}

export const KEANU_UI_OPTIONS = new InjectionToken<KeanuUiOptions>('KEANU_UI_OPTIONS', { factory: () => ({}) });

/** The defaults of the application: `bootstrapApplication(App, { providers: [provideKeanuUi({ density: 'compact' })] })`. */
export function provideKeanuUi(options: KeanuUiOptions): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: KEANU_UI_OPTIONS, useValue: options }]);
}

/**
 * A component that chooses the icons of the buttons inside it (`KeanuButton`): the page header for its actions. It
 * provides itself as this class; a button's own `icons` wins.
 */
export abstract class KeanuIconsAround {
  abstract readonly icons: () => Icons | undefined;
}
