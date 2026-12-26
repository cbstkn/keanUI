/**
 * The contrast guard: WCAG 2.2 AA for every pair of colours a component draws,
 * in both themes. Text needs 4.5:1 (1.4.3); what shows where a control is, and
 * the focus ring, need 3:1 (1.4.11). The pairs follow the roles of tokens.ts.
 */
import type { Brand } from './brand.ts';
import { contrast, luminance, mixRgb } from './colour.ts';
import { effectColour, GRADIENT_ACCENT_PERCENT, GRAIN, presets, type Effects } from './styles.ts';
import { THEMES, type ColourRole, type Palette, type ThemeName } from './tokens.ts';

export interface ContrastRule {
  readonly foreground: ColourRole;
  readonly background: ColourRole;
  readonly kind: 'text' | 'ui';
  readonly minimum: number;
}

export interface ContrastFailure {
  readonly theme: ThemeName;
  readonly rule: ContrastRule;
  readonly ratio: number;
  /** One line, for a test or a command: `light: accent on surface is 2.13:1, needs 4.5:1`. */
  readonly message: string;
}

const text = (foreground: ColourRole, background: ColourRole): ContrastRule => ({ foreground, background, kind: 'text', minimum: 4.5 });
const ui = (foreground: ColourRole, background: ColourRole): ContrastRule => ({ foreground, background, kind: 'ui', minimum: 3 });

const SURFACES = ['background', 'surface', 'surface-subtle', 'surface-accent'] as const;
const TONES = ['info', 'success', 'warning', 'danger'] as const;

export const CONTRAST_RULES: readonly ContrastRule[] = [
  // Running text, secondary text, links and error text, on every surface.
  ...(['text', 'text-muted', 'accent', 'danger'] as const).flatMap((ink) => SURFACES.map((surface) => text(ink, surface))),
  // A status message on its own tint, and a status word on a plain surface.
  ...TONES.flatMap((tone) => [text(tone, `${tone}-surface`), text(tone, 'surface'), text(tone, 'background')]),
  // Labels of the main and the destructive button.
  text('on-accent', 'accent'),
  text('on-danger', 'danger'),
  // The edges of inputs and the focus ring, wherever a control can stand.
  ...(['background', 'surface', 'surface-subtle'] as const).flatMap((surface) => [ui('border-control', surface), ui('focus', surface)]),
];

/** The channel-wise darkest and lightest colours of a set: every sRGB blend of them lies between the two. */
function bounds(colours: readonly string[]): readonly [string, string] {
  const bound = (limit: typeof Math.min): string => '#' + [1, 3, 5].map((offset) =>
    limit(...colours.map((colour) => parseInt(colour.slice(offset, offset + 2), 16))).toString(16).padStart(2, '0')).join('');
  return [bound(Math.min), bound(Math.max)];
}

/**
 * The least contrast between a colour that can vary between two bounds and a surface that can vary between two
 * others: 1 where their luminances can meet. Luminance grows with every channel, so the bounds bound it.
 */
function rangeContrast(ink: readonly [string, string], surface: readonly [string, string]): number {
  const [inkLow, inkHigh] = [luminance(ink[0]), luminance(ink[1])];
  const [low, high] = [luminance(surface[0]), luminance(surface[1])];
  if (inkHigh >= low && inkLow <= high) return 1;
  return inkLow > high ? (inkLow + 0.05) / (high + 0.05) : (low + 0.05) / (inkHigh + 0.05);
}
const solid = (colour: string): readonly [string, string] => [colour, colour];

// Mixing over black and white bounds each channel, including where blur samples both.
const GLASS_RULES = CONTRAST_RULES.filter((rule) => rule.background === 'surface');
// What lies on the page canvas: whatever lies on the page background.
const CANVAS_RULES = CONTRAST_RULES.filter((rule) => rule.background === 'background');
const GRADIENT_RULE = text('on-accent', 'accent');
const TITLE_RULE = text('text', 'background');

/** The colours of a style's canvas in one theme of a palette. */
const canvasColours = (effects: Effects, palette: Palette, theme: ThemeName): string[] => [
  ...effects.canvas.map(({ colour }) => effectColour(colour, palette, theme)),
  ...(effects.grain ? [mixRgb(GRAIN.colour, palette.background, GRAIN.weight)] : []),
];

/**
 * The colour past the accent where a gradient title ends: the style's own, where the brand's text, accent and it keep
 * 4.5:1 on every colour of the canvas; otherwise the gradient ends at the accent.
 */
export function titleGradientEnd(brand: Brand, theme: ThemeName): string | undefined {
  const effects = brand.style && brand.style !== 'classic' ? presets[brand.style].effects : undefined;
  if (!effects?.titleTo) return undefined;
  const palette = brand.colours[theme];
  const end = effectColour(effects.titleTo, palette, theme);
  const ratio = rangeContrast(bounds([palette.text, palette.accent, end]), bounds([palette.background, ...canvasColours(effects, palette, theme)]));
  return ratio >= TITLE_RULE.minimum ? end : undefined;
}

/** White words on the ground of a scene. */
const SCENE_MINIMUM = 4.5;

/** The ground of a scene: the one the brand names, or the accent of its light theme, darkened until white words read. */
export function sceneColour(brand: Brand): string {
  if (brand.scene) return brand.scene;
  const { accent } = brand.colours.light;
  for (let ink = 0; ink < 1; ink += 0.05) {
    const ground = mixRgb('#000000', accent, ink);
    if (contrast('#ffffff', ground) >= SCENE_MINIMUM) return ground;
  }
  return '#000000';
}

/** Every rule a brand breaks, in either theme; an empty list means it may ship. */
export function contrastFailures(brand: Brand): readonly ContrastFailure[] {
  const effects = brand.style && brand.style !== 'classic' ? presets[brand.style].effects : undefined;
  return THEMES.flatMap((theme) => {
    const palette = brand.colours[theme];
    const failures: ContrastFailure[] = [];
    const check = (rule: ContrastRule, ratio: number, background: string = rule.background, foreground: string = rule.foreground): void => {
      if (ratio >= rule.minimum) return;
      const message = `${theme}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs ${rule.minimum}:1`;
      failures.push({ theme, rule, ratio, message });
    };
    for (const rule of CONTRAST_RULES) check(rule, contrast(palette[rule.foreground], palette[rule.background]));
    check(text('on-accent', 'accent'), contrast('#ffffff', sceneColour(brand)), 'scene', 'white');
    if (!effects) return failures;
    if (effects.details?.['choice-fill']) {
      check(ui('focus', 'surface-accent'), contrast(palette.focus, palette['surface-accent']));
    }
    if (effects.glass) {
      const opacity = effects.glass / 100;
      const overGlass = (fill: string): readonly [string, string] =>
        [mixRgb(fill, '#000000', opacity), mixRgb(fill, '#ffffff', opacity)];
      const glass = overGlass(palette.surface);
      for (const rule of GLASS_RULES) check(rule, rangeContrast(solid(palette[rule.foreground]), glass), 'glass');
      if (effects.unified) {
        const rail = overGlass(palette['surface-subtle']);
        for (const rule of [text('text', 'surface-subtle'), text('text-muted', 'surface-subtle'),
          ui('accent', 'surface-subtle'), ui('focus', 'surface-subtle')]) {
          check(rule, rangeContrast(solid(palette[rule.foreground]), rail), 'sidebar glass');
        }
      }
    }
    // Each light of the canvas fades from its colour at its centre to the background at its edge.
    const lights = canvasColours(effects, palette, theme);
    for (const rule of CANVAS_RULES) {
      for (const colour of lights) check(rule, rangeContrast(solid(palette[rule.foreground]), bounds([palette.background, colour])), 'canvas');
    }
    // The look of the page on its pill, and the person's own words in their bubble.
    const eyebrow = effects.eyebrow ?? effects.bubble;
    check(text('text-muted', eyebrow), contrast(palette['text-muted'], palette[eyebrow]), `${eyebrow} (eyebrow)`);
    const ink = effects.bubbleInk ?? 'text';
    check(text(ink, effects.bubble), contrast(palette[ink], palette[effects.bubble]), `${effects.bubble} (bubble)`);
    // A row tinted with the surface of its status tone holds the text, the muted text and the links of any row.
    if (effects.rowTint) {
      for (const tone of TONES) {
        for (const ink of ['text', 'text-muted', 'accent'] as const) {
          check(text(ink, `${tone}-surface`), contrast(palette[ink], palette[`${tone}-surface`]), `${tone} row`);
        }
      }
    }
    if (effects.title === 'gradient') {
      const titleEnd = titleGradientEnd(brand, theme);
      const end = titleEnd ? [titleEnd] : [];
      check(TITLE_RULE, rangeContrast(bounds([palette.text, palette.accent, ...end]), bounds([palette.background, ...lights])), 'canvas', 'title gradient');
    }
    if (brand.style === 'haze') {
      const end = mixRgb(palette.accent, palette.text, GRADIENT_ACCENT_PERCENT / 100);
      // Bound the whole gradient even when the channels change in different directions.
      check(GRADIENT_RULE, rangeContrast(solid(palette['on-accent']), bounds([palette.accent, end])), 'accent gradient');
    }
    return failures;
  });
}
