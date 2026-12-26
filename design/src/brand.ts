/**
 * A brand: the parameters that change how an application looks, never how its
 * components are built. Colours (per theme), type, radius, density and logo.
 *
 * A brand is plain data, so a project keeps it in a JSON file and the same file
 * feeds the CSS, the Sass partial, the native export and the contrast guard.
 * What a brand leaves out comes from the brand it extends (the default one).
 */
import { presets, STYLES, type Style } from './styles.ts';
import { HEX_COLOUR } from './colour.ts';
import { COLOUR_ROLES, DENSITIES, THEMES, type ColourRole, type Density, type Palette, type ThemeName } from './tokens.ts';

export interface BrandType {
  /** The font-family list of running text and controls. */
  readonly sans: string;
  /** The font-family list of page titles. */
  readonly display: string;
  /** The font-family list of code and figures that must line up. */
  readonly mono: string;
  /** The weight of page titles. */
  readonly displayWeight: number;
}

/** Corner radii in CSS pixels; fully round corners are not a brand choice. */
export interface Radius {
  readonly small: number;
  readonly medium: number;
  readonly large: number;
}

/** Addresses of the logo as the application serves them; `dark` is drawn in the dark theme. */
export interface Logo {
  readonly light: string;
  readonly dark: string;
}

/** What fills the main action of a page: the ink of the text, or the brand's accent. */
export const ACTIONS = ['text', 'accent'] as const;
export type Action = (typeof ACTIONS)[number];

export interface Brand {
  /** Lower-case letters, digits and hyphens: names the brand's files and selectors. */
  readonly id: string;
  /** Shown in a gallery, and the logo's text alternative when the application gives none. */
  readonly name: string;
  readonly colours: Readonly<Record<ThemeName, Palette>>;
  readonly type: BrandType;
  readonly radius: Radius;
  readonly density: Density;
  readonly logo: Logo | null;
  /** The fill of the main action in the base look; a style of its own always uses the accent. */
  readonly action: Action;
  /** The ground of a scene, dark enough for white words in both themes; without it, the accent of the light theme. */
  readonly scene?: string;
  readonly style?: Style;
}

/** What a brand file holds: everything but `id` and `name` may be left out. */
export interface BrandInput {
  readonly id: string;
  readonly name: string;
  readonly style?: Style;
  readonly colours?: Partial<Record<ThemeName, Partial<Record<ColourRole, string>>>>;
  readonly type?: Partial<BrandType>;
  readonly radius?: Partial<Radius>;
  readonly density?: Density;
  /** Left out, a brand that names its accent puts it on the main action. */
  readonly action?: Action;
  /** The ground of a scene (#rrggbb), under white words. Left out, it follows the accent. */
  readonly scene?: string;
  /** `dark` may be left out when one logo reads on both themes. */
  readonly logo?: { readonly light: string; readonly dark?: string } | null;
}

export class BrandError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`The brand is not valid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`);
    this.name = 'BrandError';
    this.problems = problems;
  }
}

/**
 * The neutral brand every other one starts from: warm greys, ink actions and one blue accent, in Geist where the
 * application loads it (`@keanui/design/css/fonts.css`). Each pair below passes the contrast guard (contrast.ts).
 */
export const defaultBrand: Brand = {
  id: 'default',
  name: 'Default',
  colours: {
    light: {
      background: '#f4f4f2',
      surface: '#ffffff',
      'surface-subtle': '#f5f5f3',
      'surface-accent': '#eef1ff',
      text: '#0d0d0d',
      'text-muted': '#62625f',
      border: '#e6e6e2',
      'border-control': '#868681',
      accent: '#2f4be0',
      'on-accent': '#ffffff',
      focus: '#2f4be0',
      info: '#2f4be0',
      'info-surface': '#eef1ff',
      success: '#13704f',
      'success-surface': '#ebf6f0',
      warning: '#874900',
      'warning-surface': '#fff1dc',
      danger: '#b32c0a',
      'danger-surface': '#fdf0eb',
      'on-danger': '#ffffff',
    },
    dark: {
      background: '#0c0c0c',
      surface: '#151515',
      'surface-subtle': '#212120',
      'surface-accent': '#1b2444',
      text: '#f3f3f1',
      'text-muted': '#a8a8a4',
      border: '#2c2c2a',
      'border-control': '#7a7a76',
      accent: '#94a8ff',
      'on-accent': '#0b1130',
      focus: '#94a8ff',
      info: '#94a8ff',
      'info-surface': '#1b2444',
      success: '#6fd3a6',
      'success-surface': '#14271f',
      warning: '#f2b45c',
      'warning-surface': '#33230d',
      danger: '#ff9a7d',
      'danger-surface': '#371a11',
      'on-danger': '#2c0d05',
    },
  },
  type: {
    sans: 'Geist, system-ui, sans-serif',
    display: 'Geist, system-ui, sans-serif',
    mono: '"Geist Mono", ui-monospace, Menlo, Consolas, monospace',
    displayWeight: 500,
  },
  radius: { small: 10, medium: 14, large: 18 },
  density: 'standard',
  logo: null,
  action: 'text',
  scene: '#1557e0',
};

/** The neutral values every style of `styles.ts` was drawn on: what a preset leaves out comes from here. */
const presetBase: Brand = {
  id: 'default',
  name: 'Default',
  colours: {
    light: {
      background: '#f6f7f9',
      surface: '#ffffff',
      'surface-subtle': '#eef0f3',
      'surface-accent': '#e4ebf5',
      text: '#1c222b',
      'text-muted': '#535d6b',
      border: '#d8dce2',
      'border-control': '#78818f',
      accent: '#2c5a94',
      'on-accent': '#ffffff',
      focus: '#2c5a94',
      info: '#28567a',
      'info-surface': '#ebf2fa',
      success: '#24653e',
      'success-surface': '#eaf3eb',
      warning: '#794e10',
      'warning-surface': '#fbf3e1',
      danger: '#9a2f36',
      'danger-surface': '#fbefef',
      'on-danger': '#ffffff',
    },
    dark: {
      background: '#15181d',
      surface: '#1f232a',
      'surface-subtle': '#292e36',
      'surface-accent': '#2a3646',
      text: '#eef1f5',
      'text-muted': '#b3bbc6',
      border: '#414854',
      'border-control': '#7d8796',
      accent: '#a8c6ee',
      'on-accent': '#10233d',
      focus: '#a8c6ee',
      info: '#b5daf6',
      'info-surface': '#21303c',
      success: '#a8dfba',
      'success-surface': '#22382b',
      warning: '#f3cb8d',
      'warning-surface': '#393121',
      danger: '#ffb5b7',
      'danger-surface': '#41292b',
      'on-danger': '#441319',
    },
  },
  type: {
    sans: 'system-ui, sans-serif',
    display: 'system-ui, sans-serif',
    mono: 'ui-monospace, Menlo, Consolas, monospace',
    displayWeight: 600,
  },
  radius: { small: 4, medium: 8, large: 12 },
  density: 'standard',
  logo: null,
  action: 'accent',
};

const ID = /^[a-z][a-z0-9-]*$/;
const FONT_LIST = /^[^;{}\n\r]+$/;
const ADDRESS = /^[^"\\\n\r]+$/;
const TYPE_FONTS = ['sans', 'display', 'mono'] as const;
const RADII = ['small', 'medium', 'large'] as const;
const PARAMETERS = ['id', 'name', 'colours', 'type', 'radius', 'density', 'logo', 'action', 'scene', 'style'];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const has = (list: readonly string[], value: string): boolean => list.includes(value);

// Remember which values were explicit, so changing an inherited preset keeps
// the overrides even when a value happened to equal the old preset default.
const definitions = new WeakMap<Brand, { input: BrandInput; base: Brand }>();

function baseForStyle(base: Brand, style: Style): Brand {
  if ((base.style ?? 'classic') === style) return base;
  if (base === defaultBrand && style !== 'classic') {
    return mergeBrand({ ...presets[style].brand, id: base.id, name: base.name }, presetBase, style, []);
  }
  const definition = definitions.get(base);
  if (!definition) return base;
  return mergeBrand(definition.input, baseForStyle(definition.base, style), style, []);
}

/** Checks the brand file and applies its explicit values over the selected preset. */
export function defineBrand(input: BrandInput, base: Brand = defaultBrand): Brand {
  if (!isRecord(input)) throw new BrandError(['a brand must be an object']);
  const problems: string[] = [];
  let style = base.style ?? 'classic';
  if (input.style !== undefined) {
    if (!has(STYLES, input.style)) problems.push(`style must be one of ${STYLES.join(', ')}`);
    else style = input.style;
  }
  const brand = mergeBrand(input, baseForStyle(base, style), style, problems);
  definitions.set(brand, { input: structuredClone(input), base });
  return brand;
}

function mergeBrand(input: BrandInput, base: Brand, style: Style, problems: string[]): Brand {
  const raw: Record<string, unknown> = { ...input };
  for (const key of Object.keys(raw)) if (!has(PARAMETERS, key)) problems.push(`${key} is not a brand parameter`);
  if (typeof raw.id !== 'string' || !ID.test(raw.id)) {
    problems.push('id must be lower-case letters, digits and hyphens, starting with a letter');
  }
  if (typeof raw.name !== 'string' || raw.name.trim() === '') problems.push('name must not be empty');

  const colours = { light: { ...base.colours.light }, dark: { ...base.colours.dark } };
  if (raw.colours !== undefined) {
    if (!isRecord(raw.colours)) problems.push('colours must be an object with light and dark');
    else {
      for (const [theme, palette] of Object.entries(raw.colours)) {
        if (!has(THEMES, theme)) problems.push(`colours.${theme} is not a theme`);
        else if (!isRecord(palette)) problems.push(`colours.${theme} must be an object of colour roles`);
        else {
          for (const [role, value] of Object.entries(palette)) {
            const colour = typeof value === 'string' ? value.toLowerCase() : '';
            if (!has(COLOUR_ROLES, role)) problems.push(`colours.${theme}.${role} is not a colour role`);
            else if (!HEX_COLOUR.test(colour)) problems.push(`colours.${theme}.${role} must be a colour written #rrggbb`);
            else colours[theme as ThemeName][role as ColourRole] = colour;
          }
        }
      }
    }
  }

  const type = { ...base.type };
  if (raw.type !== undefined) {
    if (!isRecord(raw.type)) problems.push('type must be an object');
    else {
      for (const [key, value] of Object.entries(raw.type)) {
        if (has(TYPE_FONTS, key)) {
          if (typeof value !== 'string' || !FONT_LIST.test(value) || value.trim() === '') {
            problems.push(`type.${key} must be a font-family list without ; { } or newlines`);
          } else type[key as (typeof TYPE_FONTS)[number]] = value;
        } else if (key === 'displayWeight') {
          if (typeof value !== 'number' || !Number.isInteger(value / 100) || value < 100 || value > 900) {
            problems.push('type.displayWeight must be a font weight from 100 to 900, in hundreds');
          } else type.displayWeight = value;
        } else problems.push(`type.${key} is not a type parameter`);
      }
    }
  }

  const radius = { ...base.radius };
  if (raw.radius !== undefined) {
    if (!isRecord(raw.radius)) problems.push('radius must be an object');
    else {
      for (const [key, value] of Object.entries(raw.radius)) {
        if (!has(RADII, key)) problems.push(`radius.${key} is not a radius`);
        else if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 64) {
          problems.push(`radius.${key} must be a number of pixels from 0 to 64`);
        } else radius[key as (typeof RADII)[number]] = value;
      }
    }
  }

  let density = base.density;
  if (raw.density !== undefined) {
    if (typeof raw.density !== 'string' || !has(DENSITIES, raw.density)) {
      problems.push(`density must be one of ${DENSITIES.join(', ')}`);
    } else density = raw.density as Density;
  }

  let logo = base.logo;
  if (raw.logo !== undefined) {
    const address = (value: unknown): value is string => typeof value === 'string' && ADDRESS.test(value);
    if (raw.logo === null) logo = null;
    else if (!isRecord(raw.logo)) problems.push('logo must be an object with light and, if it differs, dark');
    else {
      const { light, dark } = raw.logo;
      if (!address(light)) problems.push('logo.light must be an address without quotes, backslashes or newlines');
      if (dark !== undefined && !address(dark)) problems.push('logo.dark must be an address without quotes, backslashes or newlines');
      if (address(light) && (dark === undefined || address(dark))) logo = { light, dark: dark ?? light };
    }
  }

  const { light, dark } = input.colours ?? {};
  let action: Action = light?.accent !== undefined || dark?.accent !== undefined ? 'accent' : base.action;
  if (raw.action !== undefined) {
    if (typeof raw.action !== 'string' || !has(ACTIONS, raw.action)) problems.push(`action must be one of ${ACTIONS.join(', ')}`);
    else action = raw.action as Action;
  }

  let scene = light?.accent === undefined ? base.scene : undefined;
  if (raw.scene !== undefined) {
    if (typeof raw.scene !== 'string' || !HEX_COLOUR.test(raw.scene)) problems.push('scene must be a colour written #rrggbb');
    else scene = raw.scene;
  }

  if (problems.length > 0) throw new BrandError(problems);
  return { id: input.id, name: input.name, colours, type, radius, density, logo, action, ...(scene ? { scene } : {}), ...(style === 'classic' ? {} : { style }) };
}
