/**
 * The token export for native platforms: per theme, colours as `#rrggbb` and
 * every size as a plain number of points (one CSS pixel each), with no CSS
 * functions. Prepared for the shells of mobile/ and not read by anything yet;
 * its format is a proposal until that work starts (docs/domains/design.md).
 */
import { styleMetrics } from './styles.ts';
import type { Brand } from './brand.ts';
import { COLOUR_ROLES, THEMES, tokens, type ColourRole, type ThemeName } from './tokens.ts';

export interface NativeTheme {
  readonly color: Readonly<Record<ColourRole, string>>;
  readonly font: { readonly sans: string; readonly display: string; readonly mono: string };
  /** Sizes at a phone's width: a title that grows on the web stays at its smallest. */
  readonly fontSize: Readonly<Record<keyof typeof tokens.fontSize, number>>;
  readonly fontWeight: Readonly<Record<keyof typeof tokens.fontWeight | 'display', number>>;
  readonly lineHeight: Readonly<Record<keyof typeof tokens.lineHeight, number>>;
  readonly space: Readonly<Record<string, number>>;
  readonly radius: { readonly small: number; readonly medium: number; readonly large: number };
  /** The widest a page's content grows, at the root text size of 16 points. */
  readonly contentWidth: Readonly<Record<keyof typeof tokens.contentWidth, number>>;
  readonly targetSize: number;
  readonly density: { readonly controlPaddingBlock: number; readonly controlPaddingInline: number; readonly gap: number; readonly rowHeight: number };
  readonly elevation: Readonly<Record<string, { readonly y: number; readonly blur: number; readonly color: string }>>;
  /** Milliseconds. */
  readonly duration: Readonly<Record<keyof typeof tokens.motion.duration, number>>;
  readonly logo: string | null;
}

export interface NativeTokens {
  /** Changes when the shape changes, so a reader can refuse a file it does not know. */
  readonly format: 1;
  readonly brand: string;
  readonly themes: Readonly<Record<ThemeName, NativeTheme>>;
}

const map = <T extends object, V>(record: T, value: (entry: T[keyof T]) => V): Record<keyof T, V> =>
  Object.fromEntries(Object.entries(record).map(([key, entry]) => [key, value(entry as T[keyof T])])) as Record<keyof T, V>;

export function nativeTokens(brand: Brand): NativeTokens {
  const metrics = styleMetrics(brand.style);
  const theme = (name: ThemeName): NativeTheme => ({
    color: Object.fromEntries(COLOUR_ROLES.map((role) => [role, brand.colours[name][role]])) as Record<ColourRole, string>,
    font: { sans: brand.type.sans, display: brand.type.display, mono: brand.type.mono },
    fontSize: map(metrics.fontSize, (size) => size.rem * 16),
    fontWeight: { ...tokens.fontWeight, display: brand.type.displayWeight },
    lineHeight: { ...tokens.lineHeight },
    space: { ...tokens.space },
    radius: { ...brand.radius },
    contentWidth: map(tokens.contentWidth, (rem) => rem * 16),
    targetSize: tokens.targetSize,
    density: { ...tokens.density[brand.density] },
    elevation: map(metrics.elevation, ({ y, blur, light, dark }) => ({ y, blur, color: name === 'light' ? light : dark })),
    duration: { ...metrics.duration },
    logo: brand.logo === null ? null : brand.logo[name],
  });
  return { format: 1, brand: brand.id, themes: Object.fromEntries(THEMES.map((name) => [name, theme(name)])) as Record<ThemeName, NativeTheme> };
}
