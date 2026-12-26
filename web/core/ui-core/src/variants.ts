/**
 * The vocabulary of the variants: the options a project chooses on the same component, with the same names on every
 * component that has them, and the order in which they are resolved: a component's own choice, then the region's
 * around it, then the application's, then the component's default. A proposal: the names and the values may change
 * before the first release.
 */

/** How much room a container takes across: a dialog, a side sheet, the column of the floating messages. */
export const WIDTHS = ['narrow', 'regular', 'wide'] as const;
export type Width = (typeof WIDTHS)[number];

/**
 * Where a component draws its icon: not at all, before its words, or in place of them (`only`). With `only` the
 * words stay the name of the control for assistive technology and show in a tooltip on hover and focus.
 */
export const ICONS = ['none', 'leading', 'only'] as const;
export type Icons = (typeof ICONS)[number];

/** The densities of the design tokens; without one a component takes the brand's. */
export const DENSITIES = ['compact', 'standard', 'comfortable'] as const;
export type Density = (typeof DENSITIES)[number];

/** The defaults of every component of an application; a component's own option wins. */
export interface UiOptions {
  /** The density of the components (their spacing and the controls inside); the brand's without it. */
  readonly density?: Density;
  /** The icons of the components that have them; each component's own default without it. */
  readonly icons?: Icons;
  /** The width of dialogs, side sheets and the floating messages; `regular` without it. */
  readonly width?: Width;
}

/** The icons a component draws: its own choice, then the one around it, then the application's, then its default. */
export function chosenIcons(own: Icons | undefined, app: UiOptions, fallback: Icons, around?: Icons): Icons {
  return own ?? around ?? app.icons ?? fallback;
}

/**
 * The density in use: the component's own, the region's around it, the application's; none (the brand's) without
 * any. An empty string is no choice, as an attribute written without a value is.
 */
export function chosenDensity(
  own: Density | '' | undefined,
  around: Density | undefined,
  app: UiOptions,
): Density | undefined {
  return own || around || app.density;
}

/** Surface and spacing of a card on its application's host element. */
export const CARD_SURFACES = ['panel', 'raised', 'glass', 'floating'] as const;
export type CardSurface = (typeof CARD_SURFACES)[number];
/**
 * How a scene sits in its page: a rounded well inside a section, the opening or the closing of a page from edge to
 * edge, or the ground of a whole screen, with the workspace floating over it.
 */
export const SCENE_LAYOUTS = ['well', 'opening', 'closing', 'screen'] as const;
export type SceneLayout = (typeof SCENE_LAYOUTS)[number];

/** The size of a headline: of a page, or of one of its sections. */
export const HEADLINE_SIZES = ['section', 'display'] as const;
export type HeadlineSize = (typeof HEADLINE_SIZES)[number];
export const HEADLINE_ALIGNS = ['start', 'center'] as const;
export type HeadlineAlign = (typeof HEADLINE_ALIGNS)[number];
export const HEADLINE_LEVELS = [1, 2, 3] as const;
export type HeadlineLevel = (typeof HEADLINE_LEVELS)[number];
export const CARD_PADDINGS = ['none', 'standard'] as const;
export type CardPadding = (typeof CARD_PADDINGS)[number];
