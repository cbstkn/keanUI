/**
 * A brand and the base tokens, resolved into one list of named values: the
 * TypeScript and JSON form of the tokens. The CSS (css.ts) and the native
 * export (native.ts) are written from the same list, so they cannot disagree.
 */
import { effectColour, GRADIENT_ACCENT_PERCENT, GRAIN, presets, styleMetrics, type EffectColour, type Effects, type ShadowLayer } from './styles.ts';
import { baseLook } from './base-look.ts';
import type { Brand } from './brand.ts';
import { COLOUR_ROLES, tokens, type FontSize, type ThemeName } from './tokens.ts';
import { sceneColour, titleGradientEnd } from './contrast.ts';

/** One token: its name without the `--keanu-` prefix, its value per theme, and its CSS value. */
export interface Token {
  readonly name: string;
  readonly light: string;
  readonly dark: string;
  /** What the custom property holds: `light-dark()` where the themes differ. */
  readonly css: string;
}

// The viewport widths between which a growing font size grows.
const NARROW = 320;
const WIDE = 1280;
const round = (value: number): number => Math.round(value * 10000) / 10000;

/** `clamp()` from `rem` at 320 px wide to `maxRem` at 1280 px wide. */
function fontSize({ rem, maxRem }: FontSize): string {
  if (maxRem === undefined) return `${rem}rem`;
  const slope = ((maxRem - rem) * 16) / (WIDE - NARROW);
  const intercept = rem - (slope * NARROW) / 16;
  return `clamp(${rem}rem, ${round(intercept)}rem + ${round(slope * 100)}vw, ${maxRem}rem)`;
}

const same = (name: string, value: string): Token => ({ name, light: value, dark: value, css: value });
const url = (address: string): string => `url("${address}")`;

// The compact input family has its own surface steps and original Quiet palette.
// Other styles and custom brands inherit the nearest equivalent brand roles.
const inputs = [
  ['background', '#f7f7f8', '#121214', 'background'],
  ['surface', '#ffffff', '#18181b', 'surface'],
  ['surface-subtle', '#f4f4f5', '#1e1e21', 'surface-subtle'],
  ['surface-raised', '#ffffff', '#222226', 'surface'],
  ['surface-accent', '#eef3ff', '#1b2236', 'surface-accent'],
  ['text', '#18181b', '#ededef', 'text'],
  ['text-secondary', '#52525b', '#a8a8b2', 'text-muted'],
  ['text-muted', '#6b6b74', '#8d8d97', 'text-muted'],
  ['border', '#18181b14', '#ffffff12', 'border'],
  ['border-strong', '#18181b24', '#ffffff1f', 'border'],
  ['border-control', '#8a8a93', '#6e6e78', 'border-control'],
  ['accent', '#2457d6', '#7ea4ff', 'accent'],
  ['accent-soft', '#2457d61f', '#7ea4ff24', 'surface-accent'],
  ['on-accent', '#ffffff', '#0b1633', 'on-accent'],
  ['focus', '#2457d6', '#7ea4ff', 'focus'],
  ['success', '#13753a', '#4cc38a', 'success'],
  ['warning', '#a65a06', '#e9b25a', 'warning'],
  ['danger', '#d22c2c', '#f07070', 'danger'],
] as const;

function inputTokens(brand: Brand): Token[] {
  if (brand.style !== 'quiet') return [];
  return inputs.map(([name, day, night, role]) => {
    const light = brand.id === 'default' ? day : brand.colours.light[role];
    const dark = brand.id === 'default' ? night : brand.colours.dark[role];
    return { name: 'input-color-' + name, light, dark, css: `light-dark(${light}, ${dark})` };
  });
}

/** Every token of a brand, in the order the CSS declares them. */
export function brandTokens(brand: Brand): readonly Token[] {
  const { light, dark } = brand.colours;
  const density = tokens.density[brand.density];
  const style = brand.style ?? 'classic';
  const metrics = styleMetrics(style);
  const preset = style === 'classic' ? undefined : presets[style];
  const base = [
    ...COLOUR_ROLES.map((role) => ({
      name: `color-${role}`,
      light: light[role],
      dark: dark[role],
      css: `light-dark(${light[role]}, ${dark[role]})`,
    })),
    ...inputTokens(brand),
    same('font-sans', brand.type.sans),
    same('font-display', brand.type.display),
    same('font-mono', brand.type.mono),
    ...Object.entries(metrics.fontSize).map(([name, size]) => same(`font-size-${name}`, fontSize(size))),
    ...Object.entries(tokens.fontWeight).map(([name, weight]) => same(`font-weight-${name}`, String(weight))),
    same('font-weight-display', String(brand.type.displayWeight)),
    ...Object.entries(tokens.lineHeight).map(([name, height]) => same(`line-height-${name}`, String(height))),
    ...Object.entries(tokens.space).map(([step, size]) => same(`space-${step}`, `${size}px`)),
    same('radius-small', `${brand.radius.small}px`),
    same('radius-medium', `${brand.radius.medium}px`),
    same('radius-large', `${brand.radius.large}px`),
    same('radius-full', '9999px'),
    ...Object.entries(tokens.contentWidth).map(([name, rem]) => same(`content-${name}`, `${rem}rem`)),
    same('target-size', `${tokens.targetSize}px`),
    same('control-padding-block', `${density.controlPaddingBlock}px`),
    same('control-padding-inline', `${density.controlPaddingInline}px`),
    same('gap', `${density.gap}px`),
    same('row-height', `${density.rowHeight}px`),
    ...Object.entries(metrics.elevation).map(([step, { y, blur, light: shade, dark: night }]) => ({
      name: `shadow-${step}`,
      light: `0 ${y}px ${blur}px ${shade}`,
      dark: `0 ${y}px ${blur}px ${night}`,
      css: `0 ${y}px ${blur}px light-dark(${shade}, ${night})`,
    })),
    // A scene is the same dark field in both themes: its words, its glass and the light that falls on it are too.
    same('scene-color', sceneColour(brand)),
    same('scene-ink', '#ffffff'),
    same('scene-action', '#ffffff'),
    same('scene-on-action', '#0d0d0d'),
    same('scene-glass', '#0000003d'),
    same('scene-glass-strong', '#0000005c'),
    same('scene-lit', '#ffffff4d'),
    same('scene-shade', '#0000003d'),
    // What floats over a scene or a page: a hairline and a deep soft shadow.
    same('shadow-floating', '0 0 0 1px color-mix(in srgb, var(--keanu-color-text) 8%, transparent), 0 2px 6px #0418401a, 0 30px 70px -30px #04184099'),
    ...Object.entries(metrics.duration).map(([name, ms]) => same(`duration-${name}`, `${ms}ms`)),
    ...Object.entries(metrics.easing).map(([name, curve]) => same(`easing-${name}`, curve)),
    ...(preset ? [
      same('tracking-display', preset.tracking),
      same('font-size-display-phone', `${preset.title.rem}rem`),
      ...effectTokens(brand, preset.effects),
      ...(style === 'quiet' ? [
        same('input-highlight', 'inset 0 1px 0 light-dark(#ffffff, #ffffff0f)'),
        same('input-shadow', '0 2px 4px light-dark(#18181b0f, #ffffff14), 0 24px 48px light-dark(#18181b24, #00000080)'),
      ] : []),
      ...(style === 'haze' ? [
        same('accent-gradient', `linear-gradient(115deg in srgb, var(--keanu-color-accent), color-mix(in srgb, var(--keanu-color-accent) ${GRADIENT_ACCENT_PERCENT}%, var(--keanu-color-text)))`),
      ] : []),
    ] : []),
    brand.logo === null
      ? same('logo', 'none')
      : { name: 'logo', light: url(brand.logo.light), dark: url(brand.logo.dark), css: url(brand.logo.light) },
  ];
  // Without a style the page takes the base look; one value may refine a shared token.
  const look = preset ? {} : baseLook(brand);
  return [
    ...base.map((token) => (token.name in look ? same(token.name, look[token.name] ?? '') : token)),
    ...Object.entries(look).filter(([name]) => !base.some((token) => token.name === name)).map(([name, value]) => same(name, value)),
  ];
}

/** A value whose colours differ per theme: each colour a `light-dark()` pair in the CSS. */
function themed(name: string, write: (colour: (value: EffectColour) => string) => string, brand: Brand): Token {
  const { light, dark } = brand.colours;
  return {
    name,
    light: write((value) => effectColour(value, light, 'light')),
    dark: write((value) => effectColour(value, dark, 'dark')),
    css: write((value) => {
      const [one, other] = [effectColour(value, light, 'light'), effectColour(value, dark, 'dark')];
      return one === other ? one : `light-dark(${one}, ${other})`;
    }),
  };
}

const shadow = (layers: readonly ShadowLayer[]) => (colour: (value: EffectColour) => string): string =>
  layers.map(({ x, y, blur, spread = 0, inset, colour: value }) => `${inset ? 'inset ' : ''}${x ? px(x) : '0'} ${y}px ${blur}px ${spread}px ${colour(value)}`).join(', ');
const roleVar = (name: string): string => (name === 'transparent' ? name : `var(--keanu-color-${name})`);
const px = (value: number): string => `${value}px`;

/** The grain of a paper canvas: fractal noise in a mid grey, at most GRAIN.weight opaque; tiled, so it is drawn once. */
const GRAIN_IMAGE = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 ${GRAIN.weight * 2} -${GRAIN.weight}'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`,
).replace(/'/g, '%27')}")`;

/** The gradient of a page title: from the text colour through the accent, to the style's end colour where it reads. */
function titleFill(brand: Brand): Token {
  const gradient = (theme: ThemeName): string => {
    const end = titleGradientEnd(brand, theme);
    return end ? `var(--keanu-color-accent) 48%, ${end}` : 'var(--keanu-color-accent)';
  };
  const [light, dark] = [gradient('light'), gradient('dark')];
  const write = (stops: string): string => `linear-gradient(100deg in srgb, var(--keanu-color-text) 8%, ${stops})`;
  // light-dark() takes colours, not gradients: where the themes differ, the light end stays the accent's.
  return { name: 'title-fill', light: write(light), dark: write(dark), css: write(light === dark ? light : `var(--keanu-color-accent) 48%, ${themedEnd(brand)}`) };
}
const themedEnd = (brand: Brand): string => {
  const [light, dark] = [titleGradientEnd(brand, 'light'), titleGradientEnd(brand, 'dark')];
  return `light-dark(${light ?? brand.colours.light.accent}, ${dark ?? brand.colours.dark.accent})`;
};

/**
 * The effects of a modern style, read by the shared component CSS (every one with the classic value as its fallback
 * there): the canvas, frosted and raised surfaces, the shape and feedback of controls, tabs, titles and the agent thread.
 */
function effectTokens(brand: Brand, effects: Effects): readonly Token[] {
  const canvas = themed('canvas', (colour) => [
    ...(effects.grain ? ['var(--keanu-paper-grain)'] : []),
    ...effects.canvas.map(({ at, size, colour: value }) => `radial-gradient(${size} at ${at}, ${colour(value)}, transparent 70%)`),
  ].join(', ') || 'none', brand);
  const glow = effects.titleGlow;
  const focus = effects.focusGlow;
  const defaults = [
    ...(effects.grain ? [same('paper-grain', GRAIN_IMAGE)] : []),
    canvas,
    same('surface-glass', effects.glass ? `color-mix(in srgb, var(--keanu-color-surface) ${effects.glass}%, transparent)` : 'var(--keanu-color-surface)'),
    same('blur-glass', effects.blur ?? 'none'),
    themed('edge', (colour) => colour(effects.edge), brand),
    themed('shadow-card', shadow(effects.card), brand),
    themed('shadow-card-hover', shadow(effects.cardHover), brand),
    themed('shadow-raised', shadow(effects.raised), brand),
    themed('shadow-button', shadow(effects.button), brand),
    themed('shadow-button-hover', shadow(effects.buttonHover), brand),
    focus ? themed('focus-glow', (colour) => `0 0 0 4px ${colour(focus)}`, brand) : same('focus-glow', 'none'),
    same('shadow-panel', 'var(--keanu-shadow-card)'),
    same('surface-panel', 'var(--keanu-color-surface)'),
    same('list-row-height', 'var(--keanu-row-height)'),
    same('radius-control', px(effects.radius.control)),
    same('radius-field', px(effects.radius.field)),
    same('radius-chip', px(effects.radius.chip)),
    same('control-height', px(Math.max(effects.controlHeight, tokens.targetSize))),
    same('field-background', 'var(--keanu-color-surface-subtle)'),
    same('field-focus-background', 'var(--keanu-color-surface)'),
    same('button-secondary-background', roleVar(effects.secondary)),
    same('button-secondary-border', roleVar(effects.secondaryBorder)),
    same('hover-lift', effects.lift),
    same('press-scale', String(effects.press)),
    same('tab-current-background', roleVar(effects.tab.background)),
    same('tab-current-color', roleVar(effects.tab.colour)),
    same('tab-current-shadow', { raised: 'var(--keanu-shadow-raised)', underline: 'inset 0 -2px 0 var(--keanu-color-accent)', none: 'none' }[effects.tab.shadow]),
    same('tab-radius', px(effects.radius.tab)),
    same('chip-dot', '""'),
    same('scrim-filter', effects.scrim),
    effects.title === 'gradient'
      ? titleFill(brand)
      : same('title-fill', 'none'),
    same('title-ink', effects.title === 'gradient' ? 'transparent' : 'currentColor'),
    glow ? themed('title-glow', (colour) => `0 0 48px ${colour(glow)}`, brand) : same('title-glow', 'none'),
    same('eyebrow-background', effects.grouped || effects.records === 'ruled' ? 'transparent' : roleVar(effects.eyebrow ?? effects.bubble)),
    same('banner-stripe', '1px'),
    same('toast-radius', px(effects.radius.toast)),
    same('bubble-background', roleVar(effects.bubble)),
    same('caret', focus ? 'linear-gradient(180deg in srgb, var(--keanu-color-accent), var(--keanu-color-focus))' : 'var(--keanu-color-accent)'),
    same('caret-opacity', '1'),
    same('skeleton-fill', 'color-mix(in srgb, var(--keanu-color-text) 9%, transparent)'),
    same('caret-radius', '2px'),
    same('caret-glow', focus ? '0 0 12px color-mix(in srgb, var(--keanu-color-accent) 55%, transparent)' : 'none'),
    same('composer-edge', '1px solid var(--keanu-edge)'),
    same('composer-send-radius', 'var(--keanu-radius-control)'),
    same('button-secondary-hover', `color-mix(in srgb, var(--keanu-color-text) 6%, ${roleVar(effects.secondary)})`),
    same('tab-hover-background', 'color-mix(in srgb, var(--keanu-color-text) 6%, transparent)'),
    same('tab-hover-color', 'var(--keanu-color-text)'),
    same('tabs-inset', 'var(--keanu-space-2)'),
    same('tab-transition', 'keanu-tab-current'),
    same('eyebrow-padding', effects.grouped || effects.records === 'ruled' ? '0' : '0.125rem 0.625rem'),
    same('chip-ring', effects.records === 'ruled' ? 'none' : 'inset 0 0 0 1px color-mix(in srgb, currentColor 28%, transparent)'),
    same('chip-dot-inset', 'var(--keanu-space-2)'),
    same('notice-well', '0.375rem'),
    same('notice-well-colour', 'color-mix(in srgb, currentColor 14%, transparent)'),
    same('notice-edge', '24%'),
    same('eyebrow-weight', 'var(--keanu-font-weight-medium)'),
    same('icon-well-ink', 'var(--keanu-color-accent)'),
    same('menu-inset', 'var(--keanu-space-1)'),
    same('menu-item-radius', 'var(--keanu-radius-small)'),
    same('menu-shadow', 'var(--keanu-shadow-3)'),
    same('toast-shadow', 'var(--keanu-shadow-3)'),
    same('toast-solid', 'var(--keanu-color-surface)'),
    same('chip-selected-color', 'var(--keanu-color-accent)'),
    same('chip-height', effects.radius.chip === 9999 ? '1.875rem' : '1.625rem'),
    ...(effects.radius.chip === 9999 ? [] : [same('chip-fill', 'transparent')]),
    same('list-inset', 'var(--keanu-space-4)'),
    same('row-hover', 'color-mix(in srgb, var(--keanu-color-text) 4%, transparent)'),
    same('card-radius', 'var(--keanu-radius-large)'),
    same('entry-width', brand.style === 'ink' || brand.style === 'quiet' ? '49%' : brand.style === 'orchard' || brand.style === 'print' ? '40%' : '45%'),
    same('icon-well', 'var(--keanu-color-surface-accent)'),
    same('icon-well-pad', '0.5rem'),
    same('dialog-divider', 'transparent'),
    same('dialog-from-scale', '0.92'),
    same('dialog-from-y', '1rem'),
    same('bubble-tail', 'var(--keanu-radius-small)'),
    same('composer-radius', `${Math.min(effects.radius.toast, 28)}px`),
    same('control-accent', 'var(--keanu-color-accent)'),
    same('toast-background', 'var(--keanu-surface-glass)'),
    same('bubble-ink', roleVar(effects.bubbleInk ?? 'text')),
    ...(effects.numberedTabs ? [
      // The number is decoration (`/ ""`): the tab's name stays its name for assistive technology.
      same('tab-number', 'counter(keanu-tab, decimal-leading-zero) / ""'),
      same('tab-rest-shadow', 'inset 0 -1px 0 var(--keanu-color-border)'),
    ] : []),
    ...(effects.rowTint ? [same('row-tint', '100%'), same('row-divider', '1px solid var(--keanu-color-background)')] : []),
    ...(effects.grouped ? [
      same('row-divider', '1px solid var(--keanu-color-border)'),
      same('segment-shadow', 'var(--keanu-shadow-raised)'),
      same('sidebar-selection', 'inset 0 0 0 1px var(--keanu-color-accent)'),
      same('sidebar-solid', roleVar(effects.glass ? 'surface' : 'surface-subtle')),
      ...(effects.glass ? [
        same('sidebar-glass', 'var(--keanu-surface-glass)'),
        same('sidebar-blur', 'var(--keanu-blur-glass)'),
      ] : []),
    ] : []),
    ...(effects.records === 'inset' ? [
      same('record-ratio', '1'),
      same('record-name', '1rem'),
      same('record-tracking', '-0.015em'),
      same('record-radius', 'var(--keanu-radius-medium)'),
      same('record-size', '3rem'),
      same('record-frame', 'none'),
      same('sidebar-current-fill', 'var(--keanu-color-accent)'),
      same('sidebar-current-ink', 'var(--keanu-color-on-accent)'),
      same('sidebar-icon', 'var(--keanu-color-accent)'),
      same('workspace-gap', 'var(--keanu-space-6)'),
      same('workspace-rail', 'var(--keanu-color-surface)'),
      same('conversation-radius', '1.5rem'),
      same('composer-shadow', 'var(--keanu-shadow-raised), var(--keanu-shadow-2)'),
    ] : []),
    ...(effects.records === 'ruled' ? [
      same('record-ratio', '3 / 2'),
      same('record-name', '1.0625rem'),
      same('record-tracking', '-0.02em'),
      same('record-curve', '0px'),
      same('record-radius', 'var(--keanu-radius-small)'),
      same('record-size', '4.875rem'),
      same('record-frame', 'none'),
      same('record-surface', 'transparent'),
      same('record-shadow', 'none'),
      same('record-inset', '0px'),
      same('record-rule', '2px solid var(--keanu-color-text)'),
      same('record-index', 'counter(record, decimal-leading-zero)'),
      same('workspace-rail-shadow', 'none'),
      same('workspace-rail-radius', '0px'),
      same('workspace-gap', 'var(--keanu-space-8)'),
      same('sidebar-current-fill', 'var(--keanu-color-text)'),
      same('sidebar-current-ink', 'var(--keanu-color-background)'),
      same('sidebar-selection', 'none'),
      same('sidebar-icon', 'var(--keanu-color-text)'),
      same('conversation-radius', 'var(--keanu-radius-small)'),
      same('conversation-shadow', 'none'),
      same('composer-shadow', 'none'),
    ] : []),
    ...(effects.unified ? [
      same('sidebar-current-fill', 'var(--keanu-color-accent)'),
      same('sidebar-current-ink', 'var(--keanu-color-on-accent)'),
      same('sidebar-icon', 'var(--keanu-color-accent)'),
      same('workspace-gap', '0px'),
      same('workspace-edge', '1px solid var(--keanu-edge)'),
      same('workspace-shadow', 'var(--keanu-shadow-3), var(--keanu-shadow-raised)'),
      same('workspace-radius', 'var(--keanu-radius-large)'),
      same('workspace-rail', 'var(--keanu-color-surface-subtle)'),
      same('workspace-rail-radius', '0px'),
      same('workspace-rail-shadow', 'none'),
      same('workspace-overflow', 'clip'),
      same('workspace-glass', `color-mix(in srgb, var(--keanu-workspace-rail) ${effects.glass ?? 100}%, transparent)`),
      same('workspace-pane', 'var(--keanu-color-surface)'),
      same('workspace-inset', 'var(--keanu-space-4)'),
      same('toolbar-edge', '1px solid var(--keanu-edge)'),
      same('toolbar-inset', 'var(--keanu-space-3)'),
      same('composer-shadow', 'var(--keanu-shadow-raised), var(--keanu-shadow-2)'),
      same('conversation-shadow', 'var(--keanu-shadow-3)'),
      same('conversation-radius', '1.125rem'),
    ] : []),
    ...(effects.segmented ? [
      same('segmented-track', 'var(--keanu-color-surface-subtle)'),
      same('segmented-thumb', 'light-dark(var(--keanu-color-surface), var(--keanu-color-surface-accent))'),
      same('segmented-pad', '3px'),
      same('segmented-gap', '2px'),
      same('segmented-item', 'transparent'),
      same('segmented-item-shadow', 'none'),
      same('segmented-thumb-edge', effects.grouped ? 'var(--keanu-color-border-control)' : 'transparent'),
      same('segmented-thumb-shadow', 'var(--keanu-shadow-raised)'),
      same('segmented-thumb-ink', 'var(--keanu-color-text)'),
      same('segmented-check', 'none'),
    ] : []),
  ];
  if (!effects.details) return defaults;
  // A property occurs once even when both a material and the collection define it.
  const resolved = new Map(defaults.map(token => [token.name, token]));
  for (const [name, value] of Object.entries(effects.details)) resolved.set(name, same(name, value));
  return [...resolved.values()];
}

/** The value of every token in one theme, by name without the `--keanu-` prefix. */
export function resolveTheme(brand: Brand, theme: ThemeName): Readonly<Record<string, string>> {
  return Object.fromEntries(brandTokens(brand).map((token) => [token.name, token[theme]]));
}
