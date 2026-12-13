/**
 * The base tokens: everything a component is built from that no brand changes.
 * Sizes are CSS pixels (or rem where the reader's font size must win); a brand
 * adds its colours, type, radius, density and logo on top (brand.ts).
 */

export const THEMES = ['light', 'dark'] as const;
export type ThemeName = (typeof THEMES)[number];

/**
 * The colour roles, by what they colour rather than by hue, so that a brand can
 * change every hue and a component never has to know.
 */
export const COLOUR_ROLES = [
  /** The page behind everything. */
  'background',
  /** Cards, panels, sheets, menus. */
  'surface',
  /** Quiet fills: a hovered row, a code block, a skeleton. */
  'surface-subtle',
  /** A selected item, an accent-tinted area. */
  'surface-accent',
  'text',
  /** Secondary text; still 4.5:1 on every surface. */
  'text-muted',
  /** Dividers and card edges: decoration, so no contrast minimum. */
  'border',
  /** The edge of an input or a checkbox: 3:1, because it shows where the control is. */
  'border-control',
  /** Links, the main button, the active item. */
  'accent',
  /** Text and icons on an accent fill. */
  'on-accent',
  /** The keyboard focus ring. */
  'focus',
  'info',
  'info-surface',
  'success',
  'success-surface',
  'warning',
  'warning-surface',
  'danger',
  'danger-surface',
  /** Text on a danger fill: a destructive button. */
  'on-danger',
] as const;
export type ColourRole = (typeof COLOUR_ROLES)[number];
export type Palette = Readonly<Record<ColourRole, string>>;

/**
 * How much room controls and rows take. A brand picks one; no density makes a
 * target smaller than `targetSize` (WCAG 2.5.8, and our 44 px rule).
 */
export const DENSITIES = ['compact', 'standard', 'comfortable'] as const;
export type Density = (typeof DENSITIES)[number];

export interface DensityTokens {
  /** Inside a button or an input, above and below the text. */
  readonly controlPaddingBlock: number;
  readonly controlPaddingInline: number;
  /** Between the items of a stack or a toolbar. */
  readonly gap: number;
  /** The least height of a list row. */
  readonly rowHeight: number;
}

/** A font size in rem; with `maxRem` it grows with the viewport from 320 px to 1280 px wide. */
export interface FontSize {
  readonly rem: number;
  readonly maxRem?: number;
}

/** One shadow step: offset, blur and a colour per theme (#rrggbbaa). */
export interface Elevation {
  readonly y: number;
  readonly blur: number;
  readonly light: string;
  readonly dark: string;
}

export const tokens = {
  /** Spacing on a 4 px grid; the key is the step. */
  space: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 12: 48, 16: 64 },
  fontSize: {
    small: { rem: 0.8125 },
    body: { rem: 0.9375 },
    large: { rem: 1.125 },
    section: { rem: 1.375 },
    title: { rem: 1.75, maxRem: 2.75 },
  } satisfies Record<string, FontSize>,
  fontWeight: { regular: 400, medium: 500, strong: 600, bold: 700 },
  lineHeight: { tight: 1.2, body: 1.5 },
  /**
   * The widest a page's content grows, in rem: a reader who enlarges the text keeps as many words on a line.
   * `narrow` for a form or a text to read, `regular` for most screens, `wide` for tables and dashboards.
   */
  contentWidth: { narrow: 40, regular: 64, wide: 80 },
  /** The least width and height of anything that can be tapped. */
  targetSize: 44,
  density: {
    compact: { controlPaddingBlock: 6, controlPaddingInline: 12, gap: 8, rowHeight: 44 },
    standard: { controlPaddingBlock: 8, controlPaddingInline: 16, gap: 12, rowHeight: 48 },
    comfortable: { controlPaddingBlock: 12, controlPaddingInline: 20, gap: 16, rowHeight: 56 },
  } satisfies Record<Density, DensityTokens>,
  elevation: {
    1: { y: 1, blur: 3, light: '#1c222b1f', dark: '#00000066' },
    2: { y: 3, blur: 12, light: '#1c222b24', dark: '#00000080' },
    3: { y: 8, blur: 28, light: '#1c222b2e', dark: '#00000099' },
  } satisfies Record<number, Elevation>,
  motion: {
    duration: { short: 120, medium: 200, long: 320 },
    easing: {
      standard: 'cubic-bezier(0.2, 0, 0, 1)',
      enter: 'cubic-bezier(0, 0, 0, 1)',
      exit: 'cubic-bezier(0.3, 0, 1, 1)',
    },
  },
} as const;
