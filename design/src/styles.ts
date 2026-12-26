import type { BrandInput } from './brand.ts';
import { directions } from './directions.ts';
import { accent, contact, deviceSans, hairline, highlight, outline, quietSans, shade, sheen, tint, white } from './materials.ts';
import { mixRgb } from './colour.ts';
import { tokens, type ColourRole, type Elevation, type FontSize, type Palette, type ThemeName } from './tokens.ts';

export const STYLES = ['classic', 'haze', 'ink', 'form', 'paper', 'quiet', 'lucid', 'print', 'orchard', 'mac', 'tide', 'studio',
  'expressive', 'fluent', 'linear', 'spatial', 'editorial', 'ai-native'] as const;
export type Style = (typeof STYLES)[number];
export type ModernStyle = Exclude<Style, 'classic'>;

/**
 * A colour of an effect, per theme: written out (`#rrggbb` or `#rrggbbaa`), a role of the brand's palette with an
 * alpha, or a role mixed into another (opaque, so the contrast guard can measure what lies on it).
 */
export type EffectColour =
  | { readonly light: string; readonly dark: string }
  | { readonly role: ColourRole; readonly alpha: string }
  | { readonly role: ColourRole; readonly into: ColourRole; readonly weight: { readonly light: number; readonly dark: number } };

/** One layer of a shadow. */
export interface ShadowLayer {
  readonly x?: number;
  readonly y: number;
  readonly blur: number;
  readonly spread?: number;
  readonly inset?: boolean;
  readonly colour: EffectColour;
}

/** A soft radial light on the page canvas: where it sits, how far it reaches, and its colour at its centre. */
export interface CanvasLight {
  readonly at: string;
  readonly size: string;
  readonly colour: Extract<EffectColour, { into: ColourRole }>;
}

/**
 * What a style changes in the components beyond the brand parameters: depth, surfaces, shape and feedback. Every
 * value becomes a custom property the shared CSS of @keanui/ui-css and @keanui/agent-css reads, with the classic value as
 * its fallback; classic declares none of them.
 */
export interface Effects {
  /** Optional refinements to the shared CSS contract, applied after the common effect defaults. */
  readonly details?: Partial<Record<
    | 'record-size' | 'record-ratio' | 'record-radius' | 'record-curve' | 'record-index' | 'record-pad' | 'record-inset'
    | 'record-gap' | 'record-fill' | 'record-font' | 'record-name' | 'record-tracking' | 'record-reference'
    | 'record-surface' | 'record-glass' | 'record-blur' | 'record-weight' | 'record-rule' | 'record-divider' | 'record-shadow' | 'record-frame'
    | 'workspace-gap' | 'workspace-rail' | 'workspace-rail-shadow' | 'workspace-rail-radius'
    | 'sidebar-selection' | 'sidebar-current-fill' | 'sidebar-current-ink' | 'sidebar-icon'
    | 'selection-shadow' | 'selection-ink' | 'segment-padding' | 'choice-width' | 'choice-inset' | 'choice-height' | 'choice-divider' | 'choice-fill'
    | 'banner-stripe' | 'notice-well' | 'notice-well-colour' | 'dialog-divider' | 'field-background' | 'sidebar-solid'
    | 'context-tracking' | 'context-case' | 'eyebrow-background' | 'eyebrow-padding'
    | 'card-radius' | 'press-radius' | 'primary-radius' | 'chip-ring' | 'chip-fill' | 'chip-height'
    | 'composer-shadow' | 'composer-radius' | 'conversation-shadow' | 'conversation-radius' | 'bubble-tail'
    | 'assistant-marker' | 'assistant-marker-ink' | 'assistant-marker-radius' | 'field-height' | 'field-corner' | 'field-text',
    string
  >>;
  /** Lights on the page canvas, over the background colour. */
  readonly canvas: readonly CanvasLight[];
  /** Percent of the surface colour in a frosted surface; without it the style keeps its surfaces opaque. */
  readonly glass?: number;
  readonly blur?: string;
  /** The edge of cards and panels: decoration. */
  readonly edge: EffectColour;
  readonly card: readonly ShadowLayer[];
  readonly cardHover: readonly ShadowLayer[];
  /** A secondary button and a selected segment: raised off its surface. */
  readonly raised: readonly ShadowLayer[];
  readonly button: readonly ShadowLayer[];
  readonly buttonHover: readonly ShadowLayer[];
  /** Omit for a plain keyboard outline and caret. */
  readonly focusGlow?: EffectColour;
  /** Corner radii of buttons, fields, chips, tabs and floating messages, in px (9999: a pill). */
  readonly radius: { readonly control: number; readonly field: number; readonly chip: number; readonly tab: number; readonly toast: number };
  /** The least height of a button or a field, in px: never under the 44 px target. */
  readonly controlHeight: number;
  /** The fill of a secondary button. */
  readonly secondary: ColourRole;
  /** A secondary action needs a visible edge, including on glass where the fill can disappear. */
  readonly secondaryBorder: 'border-control' | 'text';
  /** How far a button rises under a pointer, and how much it shrinks while pressed. */
  readonly lift: string;
  readonly press: number;
  /** The current tab: its fill, its words, and a raised shadow or an accent underline. */
  readonly tab: { readonly background: ColourRole | 'transparent'; readonly colour: ColourRole; readonly shadow: 'raised' | 'underline' | 'none' };
  /** Number the tabs of a row (`01`, `02`), a hairline under every tab and the accent bar under the current one. */
  readonly numberedTabs?: boolean;
  /** Tint a row of a list panel with the surface of its status tone (pale green, pale red...). */
  readonly rowTint?: boolean;
  /** A row of choices (`keanu-segmented`) on a track, the selected one a raised white thumb, as a phone draws it. */
  readonly segmented?: boolean;
  /** Groups of inset rows, a framed sidebar selection and a raised thumb for native radio groups. */
  readonly grouped?: boolean;
  /** Join the sidebar, toolbar and page in one application window. */
  readonly unified?: boolean;
  /** A grouped inset collection or a numbered sequence divided by rules. */
  readonly records?: 'inset' | 'ruled';
  /** A fine grain over the canvas, drawn by an SVG filter: paper. */
  readonly grain?: boolean;
  /** The words of the person's own bubble, where its fill is not a surface. */
  readonly bubbleInk?: ColourRole;
  /** The pill behind the look of the page above its title, when it is not the bubble's fill. */
  readonly eyebrow?: ColourRole;
  /** The filter of the backdrop behind a dialog or a sheet. */
  readonly scrim: string;
  /** Page titles: a gradient from the text colour to the accent, plain text with an accent glow, or plain text. */
  readonly title: 'gradient' | 'glow' | 'plain';
  readonly titleGlow?: EffectColour;
  /** Where the gradient of a title ends, past the accent. */
  readonly titleTo?: EffectColour;
  /** The bubble of the person's own message in the agent thread. */
  readonly bubble: ColourRole;
}

export interface Preset {
  readonly brand: Omit<BrandInput, 'id' | 'name' | 'style'>;
  readonly title: FontSize;
  readonly tracking: string;
  readonly elevation: Readonly<Record<1 | 2 | 3, Elevation>>;
  readonly duration?: Readonly<Record<keyof typeof tokens.motion.duration, number>>;
  /** Apply the enter curve to all motion, including exit. */
  readonly singleCurve?: boolean;
  readonly enter: string;
  readonly effects: Effects;
}

/** The second colour of the primary button's gradient: the accent with this percent of it kept, the rest the text. */
export const GRADIENT_ACCENT_PERCENT = 94;

const ink: EffectColour = { role: 'text', alpha: 'ff' };
const stamp = (offset: number): ShadowLayer => ({ x: offset, y: offset, blur: 0, colour: ink });

export const presets: Readonly<Record<ModernStyle, Preset>> = {
  ...directions,
  // Luminous: cool violet light on the canvas, frosted chrome, pill controls lifted on soft coloured shadows.
  haze: {
    brand: {
      colours: {
        light: {
          background: '#eef0ff', surface: '#fcfcff', 'surface-subtle': '#eeeefc', 'surface-accent': '#e6e2ff',
          text: '#191633', 'text-muted': '#4e4766', border: '#d9daf2', 'border-control': '#756c91',
          accent: '#4d2eb3', focus: '#4d2eb3',
        },
        dark: {
          background: '#110f24', surface: '#1d1a36', 'surface-subtle': '#29254a', 'surface-accent': '#352f5e',
          text: '#f6f2ff', 'text-muted': '#cdc6e3', border: '#3a3560', 'border-control': '#9186ab',
          accent: '#c9baff', 'on-accent': '#24134e', focus: '#c9baff',
        },
      },
      radius: { small: 10, medium: 16, large: 24 },
      type: { displayWeight: 700 },
    },
    title: { rem: 2.25, maxRem: 4 },
    tracking: '-0.03em',
    elevation: {
      1: { y: 2, blur: 10, light: '#3c279518', dark: '#07051d70' },
      2: { y: 10, blur: 32, light: '#3c27952b', dark: '#07051d99' },
      3: { y: 24, blur: 64, light: '#3c279540', dark: '#000000c0' },
    },
    enter: 'cubic-bezier(0.2, 0.9, 0.25, 1.12)',
    effects: {
      canvas: [
        { at: '0% 0%', size: '70rem 46rem', colour: tint('accent', 0.11, 0.16) },
        { at: '100% 10%', size: '60rem 40rem', colour: tint('info', 0.1, 0.1) },
        { at: '60% 110%', size: '70rem 40rem', colour: tint('accent', 0.07, 0.08) },
      ],
      glass: 91,
      blur: 'blur(24px) saturate(1.8)',
      edge: shade('#ffffffcc', '#ffffff1f'),
      card: [
        { y: 1, blur: 2, colour: shade('#3c279512', '#00000040') },
        { y: 12, blur: 32, spread: -8, colour: shade('#3c279529', '#00000080') },
        { y: 1, blur: 0, inset: true, colour: white('b3') },
      ],
      cardHover: [
        { y: 2, blur: 4, colour: shade('#3c279517', '#00000050') },
        { y: 20, blur: 44, spread: -10, colour: shade('#3c279538', '#00000099') },
        { y: 1, blur: 0, inset: true, colour: white('b3') },
      ],
      raised: [
        { y: 1, blur: 2, colour: shade('#3c27951f', '#00000066') },
        { y: 4, blur: 12, spread: -4, colour: shade('#3c279526', '#00000066') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffe6', '#ffffff1f') },
      ],
      button: [
        { y: 1, blur: 2, colour: shade('#2a137a40', '#00000066') },
        { y: 8, blur: 20, spread: -6, colour: accent('8c') },
        { y: 1, blur: 0, inset: true, colour: white('40') },
      ],
      buttonHover: [
        { y: 2, blur: 4, colour: shade('#2a137a40', '#00000066') },
        { y: 14, blur: 28, spread: -8, colour: accent('a6') },
        { y: 1, blur: 0, inset: true, colour: white('40') },
      ],
      focusGlow: accent('40'),
      radius: { control: 9999, field: 14, chip: 9999, tab: 9999, toast: 28 },
      controlHeight: 44,
      secondary: 'surface',
      secondaryBorder: 'border-control',
      lift: '0 -1px',
      press: 0.97,
      tab: { background: 'surface', colour: 'accent', shadow: 'raised' },
      scrim: 'blur(8px) brightness(0.72) saturate(1.2)',
      title: 'gradient',
      titleTo: shade('#8c1f86', '#ffa3dc'),
      bubble: 'surface-accent',
    },
  },
  // Dark-led precision: near-black layers told apart by hairline edges, one glowing teal accent, compact work surfaces.
  ink: {
    brand: {
      colours: {
        light: {
          background: '#f1f2f4', surface: '#ffffff', 'surface-subtle': '#e9ebee', 'surface-accent': '#dcf1ec',
          text: '#0a1517', 'text-muted': '#46565a', border: '#dde1e4', 'border-control': '#66767a',
          accent: '#006052', focus: '#006052',
        },
        dark: {
          background: '#08090b', surface: '#121619', 'surface-subtle': '#1b2125', 'surface-accent': '#163029',
          text: '#f2f6f7', 'text-muted': '#b7c3c8', border: '#262e33', 'border-control': '#86999c',
          accent: '#5ef0cc', 'on-accent': '#04211b', focus: '#5ef0cc',
        },
      },
      radius: { small: 6, medium: 10, large: 14 },
      type: { displayWeight: 800 },
      density: 'compact',
    },
    title: { rem: 2.25, maxRem: 4.25 },
    tracking: '-0.032em',
    elevation: {
      1: { y: 1, blur: 2, light: '#0b0e1029', dark: '#00000088' },
      2: { y: 6, blur: 18, light: '#0b0e1029', dark: '#000000a0' },
      3: { y: 24, blur: 60, light: '#0b0e1040', dark: '#000000e0' },
    },
    enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
    effects: {
      canvas: [
        { at: '50% -12rem', size: '80rem 36rem', colour: tint('accent', 0.08, 0.14) },
        { at: '100% 100%', size: '50rem 30rem', colour: tint('info', 0.05, 0.06) },
      ],
      glass: 90,
      blur: 'blur(18px) saturate(1.4)',
      edge: shade('#0a15171a', '#ffffff14'),
      card: [
        { y: 0, blur: 0, spread: 1, colour: shade('#0a151714', '#ffffff0f') },
        { y: 2, blur: 6, colour: shade('#0a151712', '#00000099') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffff', '#ffffff12') },
      ],
      cardHover: [
        { y: 0, blur: 0, spread: 1, colour: accent('59') },
        { y: 8, blur: 24, colour: shade('#0a15171f', '#000000b3') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffff', '#ffffff1a') },
      ],
      raised: [
        { y: 0, blur: 0, spread: 1, colour: shade('#0a15171f', '#ffffff1a') },
        { y: 1, blur: 2, colour: shade('#0a15171a', '#00000080') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffff', '#ffffff14') },
      ],
      button: [
        { y: 0, blur: 0, spread: 1, colour: accent('ff') },
        { y: 0, blur: 18, colour: shade('#00605200', '#5ef0cc59') },
        { y: 1, blur: 0, inset: true, colour: white('33') },
      ],
      buttonHover: [
        { y: 0, blur: 0, spread: 1, colour: accent('ff') },
        { y: 0, blur: 26, spread: 2, colour: shade('#00605240', '#5ef0cc8c') },
        { y: 1, blur: 0, inset: true, colour: white('33') },
      ],
      focusGlow: accent('4d'),
      radius: { control: 8, field: 8, chip: 6, tab: 8, toast: 12 },
      controlHeight: 44,
      secondary: 'surface-subtle',
      secondaryBorder: 'border-control',
      lift: '0 -1px',
      press: 0.98,
      tab: { background: 'surface-subtle', colour: 'text', shadow: 'underline' },
      scrim: 'blur(4px) brightness(0.45)',
      title: 'glow',
      titleGlow: shade('#00605200', '#5ef0cc4d'),
      bubble: 'surface-subtle',
    },
  },
  // Warm and tactile: clay and cream, serif display, generous rounded shapes and buttons that sit on a pressed edge.
  form: {
    brand: {
      colours: {
        light: {
          background: '#fbeee2', surface: '#fffaf5', 'surface-subtle': '#f6e5d6', 'surface-accent': '#ffdcc8',
          text: '#351c17', 'text-muted': '#62443a', border: '#eed6c7', 'border-control': '#886957',
          accent: '#903921', focus: '#903921',
        },
        dark: {
          background: '#1d120e', surface: '#2c1d18', 'surface-subtle': '#3a2822', 'surface-accent': '#4d3127',
          text: '#fff1e5', 'text-muted': '#e3c5b5', border: '#4a352d', 'border-control': '#aa8778',
          accent: '#ffbb98', 'on-accent': '#401708', focus: '#ffbb98',
        },
      },
      radius: { small: 14, medium: 22, large: 32 },
      type: { display: 'ui-serif, "Iowan Old Style", "Palatino Linotype", Georgia, serif', displayWeight: 600 },
      density: 'comfortable',
    },
    title: { rem: 2.375, maxRem: 4.5 },
    tracking: '-0.02em',
    elevation: {
      1: { y: 4, blur: 10, light: '#77351722', dark: '#0f060499' },
      2: { y: 10, blur: 24, light: '#77351726', dark: '#0f0604aa' },
      3: { y: 22, blur: 56, light: '#7735173d', dark: '#0f0604cc' },
    },
    duration: { short: 160, medium: 280, long: 420 },
    enter: 'cubic-bezier(0.2, 0.85, 0.3, 1.12)',
    effects: {
      canvas: [
        { at: '100% 0%', size: '60rem 44rem', colour: tint('accent', 0.1, 0.14) },
        { at: '0% 100%', size: '56rem 36rem', colour: tint('warning', 0.1, 0.1) },
      ],
      edge: shade('#7735171f', '#ffffff14'),
      card: [
        { y: 1, blur: 0, colour: shade('#7735170f', '#0000004d') },
        { y: 10, blur: 24, spread: -6, colour: shade('#7735172e', '#00000080') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffcc', '#ffffff14') },
      ],
      cardHover: [
        { y: 2, blur: 0, colour: shade('#77351714', '#00000059') },
        { y: 18, blur: 36, spread: -8, colour: shade('#7735173d', '#00000099') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffcc', '#ffffff14') },
      ],
      raised: [
        { y: 2, blur: 0, colour: shade('#7735171f', '#00000059') },
        { y: 1, blur: 0, inset: true, colour: shade('#ffffffb3', '#ffffff1a') },
      ],
      button: [
        { y: 3, blur: 0, colour: shade('#5a1f0f', '#c9805c') },
        { y: 10, blur: 20, spread: -6, colour: accent('73') },
        { y: 1, blur: 0, inset: true, colour: white('33') },
      ],
      buttonHover: [
        { y: 4, blur: 0, colour: shade('#5a1f0f', '#c9805c') },
        { y: 14, blur: 26, spread: -8, colour: accent('8c') },
        { y: 1, blur: 0, inset: true, colour: white('33') },
      ],
      focusGlow: accent('40'),
      radius: { control: 18, field: 16, chip: 9999, tab: 9999, toast: 22 },
      controlHeight: 48,
      secondary: 'surface-accent',
      secondaryBorder: 'border-control',
      lift: '0 -2px',
      press: 0.96,
      tab: { background: 'text', colour: 'background', shadow: 'none' },
      scrim: 'blur(3px) brightness(0.62) sepia(0.2)',
      title: 'plain',
      bubble: 'surface-accent',
    },
  },
  // Warm paper and white cards, one vivid blue, numbered tabs and segmented choices: a phone's settings brought to the web.
  paper: {
    brand: {
      colours: {
        light: {
          background: '#f2eee6', surface: '#ffffff', 'surface-subtle': '#f0ece4', 'surface-accent': '#e6edff',
          text: '#16140f', 'text-muted': '#5a554c', border: '#e3ddd2', 'border-control': '#857e72',
          accent: '#1f4fe0', 'on-accent': '#ffffff', focus: '#1f4fe0',
          info: '#1f4fe0', 'info-surface': '#e6edff', success: '#176b3a', 'success-surface': '#e2f4e7',
          warning: '#8a5300', 'warning-surface': '#fcf0d6', danger: '#b3261e', 'danger-surface': '#fde7e4',
        },
        dark: {
          background: '#141310', surface: '#1e1c19', 'surface-subtle': '#282521', 'surface-accent': '#1b2a55',
          text: '#f4f1ea', 'text-muted': '#bab3a7', border: '#33302b', 'border-control': '#8d867b',
          accent: '#86a6ff', 'on-accent': '#06153f', focus: '#86a6ff',
          info: '#9fb8ff', 'info-surface': '#1b2a55', success: '#7fd6a0', 'success-surface': '#13301f',
          warning: '#f3c46b', 'warning-surface': '#352710', danger: '#ffaba4', 'danger-surface': '#3a1715',
        },
      },
      radius: { small: 10, medium: 14, large: 20 },
      type: { displayWeight: 600 },
    },
    title: { rem: 2.25, maxRem: 4 },
    tracking: '-0.035em',
    elevation: {
      1: { y: 1, blur: 3, light: '#1a140a14', dark: '#00000066' },
      2: { y: 8, blur: 24, light: '#1a140a1f', dark: '#00000099' },
      3: { y: 24, blur: 64, light: '#1a140a33', dark: '#000000c0' },
    },
    enter: 'cubic-bezier(0.32, 0.72, 0, 1)',
    effects: {
      canvas: [],
      grain: true,
      glass: 90,
      blur: 'blur(20px) saturate(1.6)',
      edge: shade('#1a140a0f', '#ffffff12'),
      card: [
        { y: 1, blur: 2, colour: shade('#1a140a0a', '#00000040') },
        { y: 18, blur: 48, spread: -14, colour: shade('#1a140a2e', '#00000099') },
      ],
      cardHover: [
        { y: 2, blur: 4, colour: shade('#1a140a0f', '#00000050') },
        { y: 26, blur: 60, spread: -16, colour: shade('#1a140a3d', '#000000b3') },
      ],
      raised: [
        { y: 0, blur: 0, spread: 1, colour: shade('#1a140a14', '#ffffff14') },
        { y: 2, blur: 6, colour: shade('#1a140a1a', '#00000066') },
      ],
      button: [
        { y: 1, blur: 2, colour: shade('#0a2a8a33', '#00000066') },
        { y: 8, blur: 20, spread: -6, colour: accent('66') },
      ],
      buttonHover: [
        { y: 2, blur: 4, colour: shade('#0a2a8a33', '#00000066') },
        { y: 12, blur: 28, spread: -6, colour: accent('80') },
      ],
      focusGlow: accent('33'),
      radius: { control: 9999, field: 12, chip: 9999, tab: 0, toast: 18 },
      controlHeight: 44,
      secondary: 'surface',
      secondaryBorder: 'border-control',
      lift: '0 -1px',
      press: 0.97,
      tab: { background: 'transparent', colour: 'text', shadow: 'underline' },
      numberedTabs: true,
      rowTint: true,
      segmented: true,
      scrim: 'blur(6px) brightness(0.78)',
      title: 'plain',
      bubble: 'accent',
      bubbleInk: 'on-accent',
      eyebrow: 'surface',
    },
  },
  // Margine: the active row and the current destination share a mark on the margin.
  quiet: {
    brand: {
      colours: {
        light: {
          background: '#f4f6fa', surface: '#ffffff', 'surface-subtle': '#f3f6fb', 'surface-accent': '#eaf0ff',
          text: '#14213a', 'text-muted': '#525d73', border: '#dce0e7', 'border-control': '#747e8c',
          accent: '#2449c7', focus: '#2449c7',
        },
        dark: {
          background: '#11151e', surface: '#191c26', 'surface-subtle': '#202739', 'surface-accent': '#25355a',
          text: '#f3f6ff', 'text-muted': '#b5bfd5', border: '#383d49', 'border-control': '#8996a9',
          accent: '#a9c2ff', 'on-accent': '#132051', focus: '#a9c2ff',
        },
      },
      radius: { small: 7, medium: 10, large: 12 },
      type: { sans: quietSans, display: quietSans, mono: '"Geist Mono", ui-monospace, Menlo, monospace', displayWeight: 500 },
      density: 'compact',
    },
    title: { rem: 1.6875, maxRem: 2 },
    tracking: '-0.035em',
    elevation: {
      1: { y: 1, blur: 2, light: '#18181b0d', dark: '#00000000' },
      2: { y: 8, blur: 24, light: '#18181b0f', dark: '#00000000' },
      3: { y: 24, blur: 48, light: '#18181b24', dark: '#00000080' },
    },
    duration: { short: 150, medium: 200, long: 360 },
    enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
    singleCurve: true,
    effects: {
      canvas: [],
      edge: { role: 'border', alpha: 'ff' },
      card: [contact],
      cardHover: [contact, outline],
      raised: [contact],
      button: [contact],
      buttonHover: [contact],
      radius: { control: 8, field: 8, chip: 6, tab: 6, toast: 10 },
      controlHeight: 44,
      secondary: 'surface',
      secondaryBorder: 'border-control',
      lift: 'none',
      press: 0.99,
      tab: { background: 'transparent', colour: 'accent', shadow: 'underline' },
      segmented: true,
      grouped: true,
      details: {
        'sidebar-solid': 'var(--keanu-color-surface)',
        'sidebar-selection': 'inset 4px 0 0 var(--keanu-color-accent)',
        'sidebar-current-ink': 'var(--keanu-color-accent)',
        'selection-shadow': 'var(--keanu-sidebar-selection)',
        'selection-ink': 'var(--keanu-color-accent)',
        'segment-padding': 'var(--keanu-space-2)',
        'choice-width': 'auto',
        'choice-inset': 'var(--keanu-space-3)',
        'choice-height': 'var(--keanu-row-height)',
        'choice-divider': 'var(--keanu-row-divider)',
        'choice-fill': 'var(--keanu-color-surface-accent)',
        'field-background': 'var(--keanu-color-surface)',
        // Native and enhanced fields share one height, corner and text size, and a button beside them the same height.
        'field-height': 'var(--keanu-control-height)',
        'field-corner': 'var(--keanu-radius-field)',
        'field-text': 'var(--keanu-font-size-body)',
        'banner-stripe': 'var(--keanu-space-1)',
        'notice-well': '0',
        'notice-well-colour': 'transparent',
        'dialog-divider': 'var(--keanu-color-border)',
        'record-weight': 'var(--keanu-font-weight-strong)',
        'record-tracking': '-0.015em',
      },
      scrim: 'brightness(0.72)',
      title: 'plain',
      bubble: 'surface-subtle',
    },
  },
  // Device type, blue selection and grouped surfaces. Only chrome floats over the content.
  lucid: {
    brand: {
      colours: {
        light: {
          background: '#f2f3f7', surface: '#ffffff', 'surface-subtle': '#ececf1', 'surface-accent': '#e5effd',
          text: '#111114', 'text-muted': '#585861', border: '#d9d9df', 'border-control': '#777780',
          accent: '#095dcb', focus: '#095dcb',
        },
        dark: {
          background: '#09090b', surface: '#1b1b1f', 'surface-subtle': '#26262b', 'surface-accent': '#13243f',
          text: '#f5f5f7', 'text-muted': '#b3b3bd', border: '#343439', 'border-control': '#85858f',
          accent: '#6cadff', 'on-accent': '#04122b', focus: '#6cadff',
        },
      },
      radius: { small: 8, medium: 12, large: 18 },
      type: { sans: deviceSans, display: deviceSans, displayWeight: 600 },
    },
    title: { rem: 2.125 },
    tracking: '-0.025em',
    elevation: {
      1: { y: 1, blur: 2, light: '#0000000a', dark: '#00000000' },
      2: { y: 12, blur: 32, light: '#00000012', dark: '#00000066' },
      3: { y: 28, blur: 64, light: '#00000029', dark: '#000000a0' },
    },
    duration: { short: 200, medium: 350, long: 420 },
    enter: 'cubic-bezier(0.32, 0.72, 0, 1)',
    singleCurve: true,
    effects: {
      canvas: [],
      glass: 92,
      blur: 'blur(24px) saturate(1.8)',
      edge: shade('#3c3c431a', '#ffffff1a'),
      card: [contact, highlight],
      cardHover: [highlight, { y: 6, blur: 20, spread: -4, colour: shade('#10102620', '#00000070') }],
      raised: [
        { y: 0, blur: 0, spread: 0.5, colour: hairline },
        { y: 3, blur: 8, colour: shade('#0000001f', '#00000070') },
        highlight,
      ],
      button: [contact, sheen],
      buttonHover: [sheen, { y: 3, blur: 8, colour: shade('#00000020', '#00000080') }],
      radius: { control: 12, field: 10, chip: 9999, tab: 9999, toast: 16 },
      controlHeight: 44,
      secondary: 'surface-subtle',
      secondaryBorder: 'border-control',
      lift: 'none',
      press: 0.965,
      tab: { background: 'accent', colour: 'on-accent', shadow: 'none' },
      segmented: true,
      grouped: true,
      scrim: 'blur(8px) brightness(0.78)',
      title: 'plain',
      bubble: 'accent',
      bubbleInk: 'on-accent',
      eyebrow: 'background',
    },
  },
  // Light from the edge of a grouped surface. A large title keeps its scale on a phone.
  tide: {
    brand: {
      colours: {
        light: {
          background: '#ecf4f4', surface: '#ffffff', 'surface-subtle': '#eef5f5', 'surface-accent': '#cbefe8',
          text: '#0f292b', 'text-muted': '#426162', border: '#d7e6e5', 'border-control': '#637a7b',
          accent: '#00675e', focus: '#005c57',
        },
        dark: {
          background: '#0a1719', surface: '#152628', 'surface-subtle': '#203335', 'surface-accent': '#164943',
          text: '#f0f9f8', 'text-muted': '#b1ccca', border: '#314548', 'border-control': '#93adac',
          accent: '#66edd4', 'on-accent': '#002d2a', focus: '#83ffe6',
        },
      },
      radius: { small: 12, medium: 16, large: 26 },
      type: { sans: deviceSans, display: deviceSans, displayWeight: 700 },
    },
    title: { rem: 2.125, maxRem: 3.125 },
    tracking: '-0.035em',
    elevation: {
      1: { y: 1, blur: 4, light: '#0f3e3912', dark: '#00000033' },
      2: { y: 6, blur: 22, light: '#16484414', dark: '#0000003b' },
      3: { y: 20, blur: 48, light: '#16484424', dark: '#00000056' },
    },
    duration: { short: 160, medium: 280, long: 380 },
    enter: 'cubic-bezier(0.18, 0.88, 0.24, 1)',
    effects: {
      canvas: [
        { at: '0% 95%', size: '65% 86%', colour: tint('info', 0.07, 0.07) },
        { at: '80% 0%', size: '76% 74%', colour: tint('accent', 0.11, 0.09) },
      ],
      glass: 94,
      blur: 'blur(32px) saturate(1.45)',
      edge: shade('#124a4314', '#d2fff520'),
      card: [highlight, { y: 10, blur: 28, spread: -12, colour: shade('#11423b24', '#0000004a') }],
      cardHover: [highlight, { y: 14, blur: 34, spread: -10, colour: shade('#11423b30', '#00000065') }],
      raised: [highlight, contact, { y: 4, blur: 12, spread: -4, colour: shade('#173d4020', '#00000040') }],
      button: [sheen, { y: 6, blur: 16, spread: -6, colour: accent('70') }],
      buttonHover: [sheen, { y: 8, blur: 20, spread: -6, colour: accent('87') }],
      focusGlow: accent('22'),
      radius: { control: 9999, field: 17, chip: 9999, tab: 20, toast: 28 },
      controlHeight: 48,
      secondary: 'surface',
      secondaryBorder: 'border-control',
      lift: '0 -1px',
      press: 0.97,
      tab: { background: 'surface', colour: 'accent', shadow: 'raised' },
      grouped: true,
      segmented: true,
      records: 'inset',
      scrim: 'blur(18px) brightness(0.75)',
      title: 'plain',
      bubble: 'accent',
      bubbleInk: 'on-accent',
      eyebrow: 'background',
    },
  },
  // A typographic grid. Folio numbers and ink rules carry the hierarchy without elevation.
  studio: {
    brand: {
      colours: {
        light: {
          background: '#f8f7f3', surface: '#fffefa', 'surface-subtle': '#eeede8', 'surface-accent': '#ffe4d5',
          text: '#1d1b19', 'text-muted': '#5e5a56', border: '#d3d0c9', 'border-control': '#78736e',
          accent: '#b13208', focus: '#9e2b00',
        },
        dark: {
          background: '#171615', surface: '#201f1e', 'surface-subtle': '#2d2b29', 'surface-accent': '#4f3026',
          text: '#faf8f3', 'text-muted': '#c5c1bb', border: '#47423e', 'border-control': '#a7a29a',
          accent: '#ff925f', 'on-accent': '#29170c', focus: '#ffac84',
        },
      },
      radius: { small: 3, medium: 5, large: 8 },
      type: { sans: quietSans, display: '"Helvetica Neue", Arial, system-ui, sans-serif', displayWeight: 700 },
    },
    title: { rem: 2.5, maxRem: 3.625 },
    tracking: '-0.035em',
    elevation: {
      1: { y: 0, blur: 0, light: '#00000000', dark: '#00000000' },
      2: { y: 4, blur: 12, light: '#211c1612', dark: '#00000044' },
      3: { y: 12, blur: 28, light: '#211c161c', dark: '#00000055' },
    },
    duration: { short: 105, medium: 180, long: 250 },
    enter: 'cubic-bezier(0.16, 0.8, 0.28, 1)',
    effects: {
      canvas: [],
      edge: shade('#211c162c', '#fffefa32'),
      card: [outline],
      cardHover: [{ ...outline, colour: accent('90') }],
      raised: [contact, outline],
      button: [contact],
      buttonHover: [{ ...outline, colour: accent('88') }],
      radius: { control: 5, field: 5, chip: 4, tab: 0, toast: 6 },
      controlHeight: 44,
      secondary: 'background',
      secondaryBorder: 'text',
      lift: 'none',
      press: 0.99,
      tab: { background: 'transparent', colour: 'text', shadow: 'underline' },
      numberedTabs: true,
      records: 'ruled',
      scrim: 'brightness(0.65)',
      title: 'plain',
      bubble: 'surface-subtle',
    },
  },
  // A desktop application drawn at any viewport width. The brand still supplies the identity.
  mac: {
    brand: {
      density: 'compact',
      colours: {
        light: {
          background: '#e8edf5', surface: '#ffffff', 'surface-subtle': '#eef0f4', 'surface-accent': '#e0edff',
          text: '#1b1c20', 'text-muted': '#515461', border: '#d9dce4', 'border-control': '#737887',
          accent: '#0661ce', focus: '#0058c6',
        },
        dark: {
          background: '#151821', surface: '#26282f', 'surface-subtle': '#32353d', 'surface-accent': '#1a3c60',
          text: '#f5f6fa', 'text-muted': '#bcc2cf', border: '#434856', 'border-control': '#949cac',
          accent: '#74b6ff', 'on-accent': '#061b32', focus: '#8ac5ff',
        },
      },
      radius: { small: 6, medium: 10, large: 16 },
      type: { sans: deviceSans, display: deviceSans, displayWeight: 600 },
    },
    title: { rem: 1.375, maxRem: 1.625 },
    tracking: '-0.024em',
    elevation: {
      1: { y: 1, blur: 3, light: '#15244116', dark: '#00000038' },
      2: { y: 6, blur: 18, light: '#19244015', dark: '#00000048' },
      3: { y: 20, blur: 46, light: '#1a274628', dark: '#00000066' },
    },
    duration: { short: 145, medium: 230, long: 350 },
    enter: 'cubic-bezier(0.22, 0.8, 0.25, 1)',
    singleCurve: true,
    effects: {
      canvas: [
        { at: '0% 12%', size: '80% 95%', colour: tint('accent', 0.06, 0.08) },
        { at: '92% 8%', size: '68% 80%', colour: tint('surface', 0.65, 0.48) },
      ],
      glass: 94,
      blur: 'blur(30px) saturate(1.55)',
      edge: shade('#1e284324', '#ffffff22'),
      card: [highlight, contact, { y: 5, blur: 16, colour: shade('#19243d0c', '#00000021') }],
      cardHover: [highlight, { y: 6, blur: 20, colour: shade('#1a2a461f', '#0000004a') }],
      raised: [highlight, outline, { y: 2, blur: 4, colour: shade('#141d3517', '#00000038') }],
      button: [sheen, contact, { y: 1, blur: 3, colour: accent('26') }],
      buttonHover: [sheen, { y: 2, blur: 6, colour: accent('40') }],
      focusGlow: accent('38'),
      radius: { control: 8, field: 9, chip: 7, tab: 8, toast: 18 },
      controlHeight: 44,
      secondary: 'surface',
      secondaryBorder: 'border-control',
      lift: 'none',
      press: 0.98,
      tab: { background: 'surface', colour: 'text', shadow: 'raised' },
      segmented: true,
      unified: true,
      grouped: true,
      scrim: 'blur(12px) brightness(0.76)',
      title: 'plain',
      bubble: 'accent',
      bubbleInk: 'on-accent',
      eyebrow: 'surface-subtle',
    },
  },
  // A cut-paper poster: hard registration shadows, vermilion, numbered navigation and near-square corners.
  print: {
    brand: {
      colours: {
        light: {
          background: '#f7f3e7', surface: '#fffef9', 'surface-subtle': '#ede8da', 'surface-accent': '#ffe5d9',
          text: '#211e1a', 'text-muted': '#58504a', border: '#c4bcac', 'border-control': '#504941',
          accent: '#ad2f0d', focus: '#ad2f0d',
        },
        dark: {
          background: '#1b1916', surface: '#252320', 'surface-subtle': '#33302a', 'surface-accent': '#46271d',
          text: '#fff9e6', 'text-muted': '#c9c1b2', border: '#655f54', 'border-control': '#b5ac9e',
          accent: '#ff9467', 'on-accent': '#2d1309', focus: '#ff9467',
        },
      },
      radius: { small: 1, medium: 2, large: 3 },
      type: { display: '"Arial Black", "Helvetica Neue", system-ui, sans-serif', displayWeight: 800 },
    },
    title: { rem: 2, maxRem: 3.75 },
    tracking: '-0.035em',
    elevation: {
      1: { y: 2, blur: 0, light: '#211e1a', dark: '#fff9e6' },
      2: { y: 4, blur: 0, light: '#211e1a', dark: '#fff9e6' },
      3: { y: 6, blur: 0, light: '#211e1a', dark: '#fff9e6' },
    },
    duration: { short: 100, medium: 150, long: 240 },
    enter: 'cubic-bezier(0.2, 0, 0, 1)',
    effects: {
      canvas: [],
      edge: ink,
      card: [stamp(3)],
      cardHover: [stamp(5)],
      raised: [stamp(1)],
      button: [stamp(2)],
      buttonHover: [stamp(3)],
      radius: { control: 2, field: 2, chip: 1, tab: 0, toast: 3 },
      controlHeight: 44,
      secondary: 'surface',
      secondaryBorder: 'text',
      lift: '-1px -1px',
      press: 0.98,
      tab: { background: 'surface-subtle', colour: 'accent', shadow: 'underline' },
      numberedTabs: true,
      scrim: 'brightness(0.6) grayscale(1)',
      title: 'plain',
      bubble: 'surface-accent',
    },
  },
  // A botanical journal: ivory and deep leaf greens, tall serif headings and broad, rounded actions.
  orchard: {
    brand: {
      colours: {
        light: {
          background: '#eff3e8', surface: '#fffef7', 'surface-subtle': '#e8efe2', 'surface-accent': '#dcecd5',
          text: '#142f23', 'text-muted': '#475d50', border: '#cdd9c7', 'border-control': '#677d6d',
          accent: '#195c3b', focus: '#195c3b',
        },
        dark: {
          background: '#0e1e19', surface: '#172c24', 'surface-subtle': '#20392d', 'surface-accent': '#284432',
          text: '#f3f7e5', 'text-muted': '#c0d0b9', border: '#385041', 'border-control': '#8aa78e',
          accent: '#c1e49a', 'on-accent': '#102617', focus: '#c1e49a',
        },
      },
      radius: { small: 12, medium: 18, large: 30 },
      type: { display: 'Georgia, "Times New Roman", serif', displayWeight: 400 },
      density: 'comfortable',
    },
    title: { rem: 2.25, maxRem: 4.25 },
    tracking: '-0.03em',
    elevation: {
      1: { y: 2, blur: 8, light: '#162f2214', dark: '#00000033' },
      2: { y: 10, blur: 30, light: '#162f221c', dark: '#00000055' },
      3: { y: 24, blur: 60, light: '#162f222d', dark: '#00000080' },
    },
    duration: { short: 180, medium: 260, long: 400 },
    enter: 'cubic-bezier(0.22, 1, 0.36, 1)',
    effects: {
      canvas: [{ at: '100% 0%', size: '68rem 50rem', colour: tint('accent', 0.055, 0.065) }],
      edge: { role: 'text', alpha: '19' },
      card: [highlight, { y: 8, blur: 28, spread: -10, colour: shade('#162f2224', '#00000055') }],
      cardHover: [highlight, { y: 14, blur: 38, spread: -12, colour: shade('#162f2236', '#00000077') }],
      raised: [highlight, contact],
      button: [{ y: 4, blur: 10, spread: -3, colour: shade('#162f2233', '#00000055') }],
      buttonHover: [{ y: 7, blur: 18, spread: -4, colour: shade('#162f2244', '#00000077') }],
      radius: { control: 9999, field: 18, chip: 12, tab: 9999, toast: 24 },
      controlHeight: 48,
      secondary: 'surface-accent',
      secondaryBorder: 'border-control',
      lift: '0 -1px',
      press: 0.98,
      tab: { background: 'surface-accent', colour: 'accent', shadow: 'none' },
      scrim: 'blur(6px) brightness(0.65)',
      title: 'plain',
      bubble: 'surface-accent',
    },
  },
};

/** The colour the grain of the canvas adds at most, and how much of it: the contrast guard bounds the canvas with it. */
export const GRAIN = { colour: '#808080', weight: 0.08 } as const;

export function styleMetrics(style: Style = 'classic') {
  const preset = style === 'classic' ? undefined : presets[style];
  return {
    fontSize: { ...tokens.fontSize, title: preset?.title ?? tokens.fontSize.title },
    elevation: preset?.elevation ?? tokens.elevation,
    duration: preset?.duration ?? tokens.motion.duration,
    easing: preset?.singleCurve
      ? { standard: preset.enter, enter: preset.enter, exit: preset.enter }
      : { ...tokens.motion.easing, enter: preset?.enter ?? tokens.motion.easing.enter },
  };
}

/** An effect colour in one theme of a palette. */
export function effectColour(colour: EffectColour, palette: Palette, theme: ThemeName): string {
  if ('light' in colour) return colour[theme];
  if ('alpha' in colour) return `${palette[colour.role]}${colour.alpha}`;
  return mixRgb(palette[colour.role], palette[colour.into], colour.weight[theme]);
}
