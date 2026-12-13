/**
 * Two synthetic brands for the component gallery: invented names, invented
 * marks. They show that a brand changes colours, type, logo, radius and density,
 * and that the contrast guard holds for more than the default brand.
 */
import { defaultBrand, defineBrand, type Brand } from './brand.ts';

/** An inline SVG as a data address, so the synthetic logos need no files. */
function mark(fill: string, body: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="${fill}">${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// Three waves in a rounded square.
const waves =
  '<path d="M4 6a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill-opacity=".16"/>' +
  '<path d="M7 11q4.5-4 9 0t9 0v3q-4.5 4-9 0t-9 0zm0 7q4.5-4 9 0t9 0v3q-4.5 4-9 0t-9 0z"/>';

// A leaf over a circle.
const leaf = '<circle cx="16" cy="16" r="13" fill-opacity=".16"/><path d="M8 24c0-10 6-16 16-16 0 10-6 16-16 16z"/>';

/** Crisp and dense: deep teal, serif titles, small corners, compact rows. */
export const harborBrand: Brand = defineBrand({
  id: 'harbor',
  name: 'Harbor',
  colours: {
    light: {
      background: '#f4f7f8',
      'surface-subtle': '#eaf0f2',
      'surface-accent': '#dcecef',
      text: '#14262c',
      'text-muted': '#4c5f66',
      border: '#d2dde0',
      'border-control': '#6f858c',
      accent: '#0d5c6e',
      focus: '#0d5c6e',
    },
    dark: {
      background: '#0f1a1e',
      surface: '#172429',
      'surface-subtle': '#203038',
      'surface-accent': '#1f3a42',
      text: '#e8f1f3',
      'text-muted': '#a9bec4',
      border: '#384c53',
      'border-control': '#7a929a',
      accent: '#8fd3e0',
      'on-accent': '#06303a',
      focus: '#8fd3e0',
    },
  },
  type: { display: 'ui-serif, Georgia, serif', displayWeight: 500 },
  radius: { small: 2, medium: 4, large: 6 },
  density: 'compact',
  logo: { light: mark('#0d5c6e', waves), dark: mark('#8fd3e0', waves) },
});

/** Soft and roomy: olive green on cream, rounded type and corners, comfortable rows. */
export const meadowBrand: Brand = defineBrand({
  id: 'meadow',
  name: 'Meadow',
  colours: {
    light: {
      background: '#f9f7ef',
      'surface-subtle': '#f1eee2',
      'surface-accent': '#e8efd8',
      text: '#24261c',
      'text-muted': '#5c5f4e',
      border: '#e0dccb',
      'border-control': '#82846f',
      accent: '#47661a',
      focus: '#47661a',
    },
    dark: {
      background: '#1a1b14',
      surface: '#23251c',
      'surface-subtle': '#2e3125',
      'surface-accent': '#344026',
      text: '#f1f1e6',
      'text-muted': '#c0c2ad',
      border: '#4a4c3d',
      'border-control': '#868a72',
      accent: '#bcd98a',
      'on-accent': '#1f2d08',
      focus: '#bcd98a',
    },
  },
  type: { sans: 'ui-rounded, system-ui, sans-serif', display: 'ui-rounded, system-ui, sans-serif', displayWeight: 700 },
  radius: { small: 8, medium: 14, large: 22 },
  density: 'comfortable',
  logo: { light: mark('#47661a', leaf), dark: mark('#bcd98a', leaf) },
});

/** The default brand first, then the synthetic ones. */
export const BRANDS: readonly Brand[] = [defaultBrand, harborBrand, meadowBrand];
