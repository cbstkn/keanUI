import { accent, contact, deviceSans, hairline, highlight, outline, quietSans, shade, sheen, tint } from './materials.ts';
import type { Preset } from './styles.ts';

// Brand colours remain overridable in every direction. All geometry and elevation is shared by the adapters.
const filled = {
  'sidebar-current-fill': 'var(--keanu-color-accent)',
  'sidebar-current-ink': 'var(--keanu-color-on-accent)',
  'sidebar-icon': 'var(--keanu-color-accent)',
  'sidebar-selection': 'none',
};
const openList = {
  'record-frame': 'none',
  'record-shadow': 'none',
  'record-surface': 'transparent',
  'record-curve': '0px',
};
const caption = { 'eyebrow-background': 'transparent', 'eyebrow-padding': '0' };
const crisp = { short: 110, medium: 180, long: 240 };
const ease = 'cubic-bezier(0.16, 0.75, 0.24, 1)';
const serif = '"Iowan Old Style", "Baskerville", "Palatino Linotype", Georgia, serif';
const fluentSans = '"Segoe UI Variable", "Segoe UI", system-ui, sans-serif';

export const directions = {
  // Tonal groups, a changing silhouette on press, and a spring on release.
  expressive: {
    brand: {
      colours: {
        light: {
          background: '#f5f0ff', surface: '#fffbff', 'surface-subtle': '#eee5fa', 'surface-accent': '#e8d9ff',
          text: '#251b38', 'text-muted': '#554961', border: '#ded3ec', 'border-control': '#766780',
          accent: '#6331b7', focus: '#5420ac',
        },
        dark: {
          background: '#191422', surface: '#261e35', 'surface-subtle': '#332842', 'surface-accent': '#463260',
          text: '#faf0ff', 'text-muted': '#d4c2e6', border: '#4f4063', 'border-control': '#a491bd',
          accent: '#d8baff', 'on-accent': '#351362', focus: '#e1ccff',
        },
      },
      radius: { small: 8, medium: 22, large: 32 },
      type: { sans: deviceSans, display: 'ui-rounded, system-ui, sans-serif', displayWeight: 800 },
    },
    title: { rem: 2.25, maxRem: 3.5 }, tracking: '-0.035em',
    elevation: {
      1: { y: 1, blur: 3, light: '#370d6714', dark: '#00000024' },
      2: { y: 4, blur: 12, light: '#370d671b', dark: '#00000036' },
      3: { y: 10, blur: 32, light: '#370d6724', dark: '#00000055' },
    },
    duration: { short: 210, medium: 350, long: 480 },
    enter: 'cubic-bezier(0.25, 1.32, 0.38, 1)', singleCurve: true,
    effects: {
      canvas: [], edge: hairline,
      card: [contact], cardHover: [outline, contact], raised: [contact],
      button: [contact], buttonHover: [{ y: 5, blur: 14, colour: accent('38') }],
      radius: { control: 26, field: 18, chip: 9999, tab: 24, toast: 26 },
      controlHeight: 50, secondary: 'surface-accent', secondaryBorder: 'border-control',
      lift: '0 -2px', press: 0.95, segmented: true, grouped: true,
      tab: { background: 'accent', colour: 'on-accent', shadow: 'none' },
      scrim: 'brightness(0.62)', title: 'plain', bubble: 'accent', bubbleInk: 'on-accent', eyebrow: 'background',
      details: {
        ...filled, ...openList,
        'card-radius': 'var(--keanu-radius-large) var(--keanu-radius-medium) var(--keanu-radius-large) var(--keanu-radius-small)',
        'primary-radius': '28px 28px 28px 10px', 'press-radius': '10px',
        'record-size': '3.25rem', 'record-radius': '50% 50% 50% 16%', 'record-name': '1.0625rem',
        'record-fill': 'var(--keanu-color-surface)', 'record-gap': 'var(--keanu-space-1)',
        'record-divider': 'none', 'record-curve': 'var(--keanu-radius-large)',
        'conversation-radius': '28px 28px 8px 28px', 'composer-radius': '25px',
        'assistant-marker-radius': '50% 12% 50% 50%',
      },
    },
  },
  // A quiet work surface with a narrow accent bar and a precise stepped edge.
  fluent: {
    brand: {
      colours: {
        light: {
          background: '#eff3f9', surface: '#ffffff', 'surface-subtle': '#f3f6fa', 'surface-accent': '#dfedff',
          text: '#17202c', 'text-muted': '#475464', border: '#d5dce5', 'border-control': '#667385',
          accent: '#075aa7', focus: '#12283d',
        },
        dark: {
          background: '#181d24', surface: '#232931', 'surface-subtle': '#2d343e', 'surface-accent': '#243f5c',
          text: '#f0f6ff', 'text-muted': '#c1cbd9', border: '#414c5a', 'border-control': '#94a6bc',
          accent: '#83caff', 'on-accent': '#071e32', focus: '#f6f9ff',
        },
      },
      radius: { small: 4, medium: 6, large: 10 },
      type: { sans: fluentSans, display: fluentSans, displayWeight: 600 },
    },
    title: { rem: 1.65, maxRem: 2 }, tracking: '-0.018em',
    elevation: {
      1: { y: 1, blur: 2, light: '#0a253c17', dark: '#00000030' },
      2: { y: 4, blur: 10, light: '#0a253c18', dark: '#00000050' },
      3: { y: 16, blur: 38, light: '#0a253c27', dark: '#00000077' },
    },
    duration: { short: 120, medium: 200, long: 300 }, enter: ease,
    effects: {
      canvas: [{ at: '0% 50%', size: '55% 100%', colour: tint('accent', 0.05, 0.04) }],
      glass: 96, blur: 'blur(22px)', edge: shade('#132d491e', '#ffffff22'),
      card: [contact, highlight], cardHover: [outline, { y: 4, blur: 10, colour: shade('#102a431a', '#00000040') }],
      raised: [highlight, contact], button: [sheen, contact], buttonHover: [sheen, outline],
      radius: { control: 5, field: 5, chip: 6, tab: 6, toast: 9 },
      controlHeight: 44, secondary: 'surface', secondaryBorder: 'border-control',
      lift: 'none', press: 0.985, segmented: true,
      tab: { background: 'transparent', colour: 'text', shadow: 'underline' },
      scrim: 'blur(4px) brightness(0.76)', title: 'plain', bubble: 'surface-accent',
      details: {
        ...caption,
        'workspace-rail-shadow': 'none', 'workspace-gap': 'var(--keanu-space-2)',
        'sidebar-current-fill': 'var(--keanu-color-surface)', 'sidebar-icon': 'var(--keanu-color-accent)',
        'sidebar-selection': 'inset 3px 0 var(--keanu-color-accent), var(--keanu-shadow-1)',
        'record-size': '2.25rem', 'record-ratio': '1', 'record-radius': 'var(--keanu-radius-small)',
        'record-pad': 'var(--keanu-space-2)', 'record-frame': '1px solid var(--keanu-edge)',
        'composer-radius': '9px', 'composer-shadow': 'inset 0 -2px var(--keanu-color-accent), var(--keanu-shadow-1)',
        'conversation-radius': '10px',
      },
    },
  },
  linear: {
    brand: {
      density: 'compact',
      colours: {
        light: {
          background: '#f8f8fb', surface: '#ffffff', 'surface-subtle': '#efeff4', 'surface-accent': '#e7e7fa',
          text: '#202027', 'text-muted': '#535361', border: '#dedee6', 'border-control': '#71717e',
          accent: '#4f46b8', focus: '#4741b2',
        },
        dark: {
          background: '#101014', surface: '#17171d', 'surface-subtle': '#202028', 'surface-accent': '#30304c',
          text: '#f2f2f7', 'text-muted': '#b3b3c2', border: '#32323d', 'border-control': '#7e7e94',
          accent: '#b2adff', 'on-accent': '#171432', focus: '#c5c1ff',
        },
      },
      radius: { small: 4, medium: 7, large: 10 },
      type: { sans: quietSans, display: quietSans, mono: '"SFMono-Regular", Consolas, monospace', displayWeight: 600 },
    },
    title: { rem: 1.375, maxRem: 1.75 }, tracking: '-0.03em',
    elevation: {
      1: { y: 1, blur: 2, light: '#1615230c', dark: '#00000030' },
      2: { y: 5, blur: 12, light: '#16152312', dark: '#00000048' },
      3: { y: 12, blur: 30, light: '#16152324', dark: '#00000065' },
    },
    duration: crisp, enter: ease, singleCurve: true,
    effects: {
      canvas: [], edge: { role: 'text', alpha: '1c' },
      card: [outline], cardHover: [{ ...outline, colour: accent('60') }],
      raised: [contact], button: [sheen], buttonHover: [sheen, outline],
      radius: { control: 7, field: 6, chip: 5, tab: 6, toast: 10 },
      controlHeight: 44, secondary: 'surface', secondaryBorder: 'border-control',
      lift: 'none', press: 0.99, segmented: true,
      tab: { background: 'surface-subtle', colour: 'text', shadow: 'none' },
      title: 'plain', scrim: 'brightness(0.6)', bubble: 'surface-subtle',
      details: {
        ...caption, ...openList,
        'context-tracking': '0.075em', 'context-case': 'uppercase',
        'workspace-rail-shadow': 'none', 'workspace-gap': 'var(--keanu-space-5)',
        'sidebar-current-fill': 'var(--keanu-color-surface-accent)', 'sidebar-selection': 'none',
        'record-size': '1.375rem', 'record-pad': 'var(--keanu-space-1)', 'record-inset': 'var(--keanu-space-2)',
        'record-radius': 'var(--keanu-radius-small)', 'record-name': '0.875rem', 'record-reference': 'var(--keanu-font-mono)',
        'record-rule': '1px solid var(--keanu-color-border)', 'chip-ring': 'none', 'chip-height': '1.5rem',
        'conversation-shadow': 'none', 'conversation-radius': '8px', 'composer-radius': '11px',
      },
    },
  },
  // Frost is applied by the shared glass mixin only where the device and reader allow it.
  spatial: {
    brand: {
      colours: {
        light: {
          background: '#eaf2fe', surface: '#fcfdff', 'surface-subtle': '#eef3fd', 'surface-accent': '#dbeaff',
          text: '#111f38', 'text-muted': '#405470', border: '#c7d7e9', 'border-control': '#5e7189',
          accent: '#0a5495', focus: '#004580',
        },
        dark: {
          background: '#0e172c', surface: '#172544', 'surface-subtle': '#233457', 'surface-accent': '#273e66',
          text: '#f0f8ff', 'text-muted': '#c1d5ef', border: '#344e73', 'border-control': '#8da7cf',
          accent: '#83e2ff', 'on-accent': '#061b32', focus: '#aadaff',
        },
      },
      radius: { small: 16, medium: 22, large: 34 },
      type: { sans: deviceSans, display: deviceSans, displayWeight: 500 },
    },
    title: { rem: 2, maxRem: 3.125 }, tracking: '-0.035em',
    elevation: {
      1: { y: 3, blur: 10, light: '#1129561c', dark: '#00000033' },
      2: { y: 10, blur: 25, light: '#1e39752a', dark: '#00000055' },
      3: { y: 28, blur: 65, light: '#243c782e', dark: '#00000080' },
    },
    duration: { short: 180, medium: 320, long: 440 }, enter: 'cubic-bezier(0.18, 0.88, 0.24, 1)',
    effects: {
      canvas: [
        { at: '0% 12%', size: '65% 90%', colour: tint('info', 0.095, 0.13) },
        { at: '95% 100%', size: '82% 86%', colour: tint('accent', 0.095, 0.14) },
        { at: '45% 45%', size: '60% 100%', colour: tint('surface', 0.94, 0.78) },
      ],
      glass: 92, blur: 'blur(36px) saturate(1.6)', edge: shade('#ffffffde', '#dfedff36'),
      card: [highlight, { y: 22, blur: 48, spread: -12, colour: shade('#173b7840', '#0000006b') }],
      cardHover: [highlight, { y: 30, blur: 54, spread: -10, colour: shade('#173b7850', '#00000080') }],
      raised: [highlight, { y: 4, blur: 12, colour: shade('#173b781f', '#0000003c') }],
      button: [sheen, { y: 6, blur: 16, spread: -4, colour: accent('65') }],
      buttonHover: [sheen, { y: 9, blur: 22, spread: -3, colour: accent('78') }], focusGlow: accent('32'),
      radius: { control: 9999, field: 22, chip: 14, tab: 9999, toast: 32 },
      controlHeight: 48, secondary: 'surface', secondaryBorder: 'border-control',
      lift: '0 -2px', press: 0.98, segmented: true, grouped: true,
      tab: { background: 'surface', colour: 'accent', shadow: 'raised' },
      scrim: 'blur(22px) brightness(0.75)', title: 'plain', bubble: 'surface-accent',
      details: {
        'sidebar-selection': 'var(--keanu-shadow-raised)', 'sidebar-current-fill': 'var(--keanu-color-surface)',
        'sidebar-icon': 'var(--keanu-color-accent)', 'workspace-gap': 'var(--keanu-space-8)',
        'record-size': '3rem', 'record-radius': '50%', 'record-pad': 'var(--keanu-space-4)',
        'record-glass': 'var(--keanu-surface-glass)', 'record-blur': 'var(--keanu-blur-glass)', 'record-divider': '1px solid var(--keanu-edge)',
        'composer-radius': '34px', 'composer-shadow': 'var(--keanu-shadow-2), var(--keanu-shadow-raised)',
        'conversation-radius': '1.75rem', 'bubble-tail': '1.75rem', 'assistant-marker-radius': '50%',
      },
    },
  },
  editorial: {
    brand: {
      colours: {
        light: {
          background: '#faf6ef', surface: '#fffdf8', 'surface-subtle': '#f1ebe2', 'surface-accent': '#f4e3df',
          text: '#271c1a', 'text-muted': '#63534c', border: '#d9cec1', 'border-control': '#7f6a58',
          accent: '#792b38', focus: '#803040',
        },
        dark: {
          background: '#1c1717', surface: '#27201f', 'surface-subtle': '#342a29', 'surface-accent': '#4d302f',
          text: '#fff5e3', 'text-muted': '#d4c3b4', border: '#554441', 'border-control': '#b59a85',
          accent: '#efb1a3', 'on-accent': '#35131a', focus: '#f2c3ad',
        },
      },
      radius: { small: 0, medium: 2, large: 4 },
      type: { sans: 'Avenir, system-ui, sans-serif', display: serif, displayWeight: 400 },
      density: 'comfortable',
    },
    title: { rem: 2.5, maxRem: 3.625 }, tracking: '-0.03em',
    elevation: {
      1: { y: 1, blur: 4, light: '#4927150c', dark: '#00000020' },
      2: { y: 8, blur: 24, light: '#49271514', dark: '#00000040' },
      3: { y: 18, blur: 54, light: '#49271526', dark: '#00000070' },
    },
    duration: { short: 180, medium: 290, long: 440 }, enter: ease,
    effects: {
      canvas: [], edge: { role: 'text', alpha: '26' },
      card: [contact], cardHover: [outline, contact], raised: [contact],
      button: [contact], buttonHover: [outline],
      radius: { control: 1, field: 1, chip: 0, tab: 0, toast: 2 },
      controlHeight: 46, secondary: 'background', secondaryBorder: 'text',
      lift: 'none', press: 0.995,
      tab: { background: 'transparent', colour: 'accent', shadow: 'underline' },
      title: 'plain', scrim: 'brightness(0.68)', bubble: 'surface-accent',
      details: {
        ...openList, ...caption,
        'context-case': 'uppercase', 'context-tracking': '0.14em',
        'workspace-rail-shadow': 'none', 'workspace-gap': 'var(--keanu-space-8)',
        'sidebar-current-fill': 'var(--keanu-color-surface-accent)', 'sidebar-selection': 'inset 2px 0 var(--keanu-color-accent)',
        'record-size': '5.75rem', 'record-ratio': '4 / 3', 'record-radius': '0px',
        'record-font': 'var(--keanu-font-display)', 'record-weight': 'var(--keanu-font-weight-display)', 'record-name': '1.25rem', 'record-tracking': '-0.015em',
        'record-rule': '1px solid var(--keanu-color-text)', 'record-index': 'counter(record, upper-roman)',
        'record-inset': '0px', 'record-pad': 'var(--keanu-space-4)', 'chip-ring': 'none',
        'composer-radius': '2px', 'composer-shadow': 'none', 'conversation-shadow': 'none',
        'conversation-radius': '0px', 'assistant-marker-radius': '50%',
      },
    },
  },
  'ai-native': {
    brand: {
      colours: {
        light: {
          background: '#f8f4f6', surface: '#fffefe', 'surface-subtle': '#f3ebef', 'surface-accent': '#f9dfe6',
          text: '#2d192b', 'text-muted': '#654d60', border: '#e3d6df', 'border-control': '#816779',
          accent: '#a42550', focus: '#95204f',
        },
        dark: {
          background: '#1a121c', surface: '#261b2b', 'surface-subtle': '#342538', 'surface-accent': '#50283e',
          text: '#fff4f6', 'text-muted': '#d3bbce', border: '#503148', 'border-control': '#b691ac',
          accent: '#ff9fa4', 'on-accent': '#360b20', focus: '#ffbec1',
        },
      },
      radius: { small: 6, medium: 14, large: 22 },
      type: { sans: quietSans, display: quietSans, displayWeight: 600 },
    },
    title: { rem: 1.75, maxRem: 2.5 }, tracking: '-0.033em',
    elevation: {
      1: { y: 2, blur: 6, light: '#52133812', dark: '#00000030' },
      2: { y: 6, blur: 18, light: '#5213381c', dark: '#00000047' },
      3: { y: 20, blur: 46, light: '#52133828', dark: '#00000060' },
    },
    duration: { short: 140, medium: 260, long: 340 }, enter: ease,
    effects: {
      canvas: [{ at: '90% 100%', size: '70% 70%', colour: tint('accent', 0.055, 0.065) }],
      edge: shade('#5010321b', '#fcbed626'),
      card: [highlight, contact], cardHover: [highlight, outline, contact],
      raised: [highlight, contact], button: [sheen, contact],
      buttonHover: [sheen, { y: 3, blur: 8, colour: accent('35') }], focusGlow: accent('22'),
      radius: { control: 14, field: 12, chip: 9999, tab: 12, toast: 20 },
      controlHeight: 46, secondary: 'surface', secondaryBorder: 'border-control',
      lift: '0 -1px', press: 0.98, segmented: true, grouped: true,
      tab: { background: 'surface-accent', colour: 'accent', shadow: 'none' },
      title: 'plain', scrim: 'blur(8px) brightness(0.72)', bubble: 'surface-accent',
      details: {
        ...filled, 'workspace-gap': 'var(--keanu-space-5)',
        'record-size': '2.75rem', 'record-ratio': '5 / 4', 'record-name': '1rem',
        'record-radius': 'var(--keanu-radius-small)', 'record-reference': 'var(--keanu-font-mono)',
        'assistant-marker': 'var(--keanu-color-accent)', 'assistant-marker-ink': 'var(--keanu-color-on-accent)',
        'assistant-marker-radius': '50% 50% 50% 15%', 'conversation-shadow': 'none',
        'conversation-radius': '22px', 'composer-radius': '21px',
        'composer-shadow': '0 0 0 3px color-mix(in srgb, var(--keanu-color-accent) 10%, transparent), var(--keanu-shadow-2)',
      },
    },
  },
} satisfies Record<string, Preset>;
