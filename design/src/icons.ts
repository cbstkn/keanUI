/**
 * The icon set combines original paths with Material Symbols (outlined, weight
 * 400, Apache-2.0, THIRD_PARTY_NOTICES.md). Icons use inline SVG so that they
 * take the colour of the text around them. The same icons ship as files in
 * `@keanui/design/icons/<name>.svg` and as one sprite, `icons/sprite.svg`.
 */
import { GLYPHS as material } from './glyphs.ts';

// Original drawings on the same 24 px grid, with a single fill.
const GLYPHS = {
  ...material,
  assistant:
    'M352-756Q364-799 378-756C432-562 494-498 682-442Q724-428 682-414C493-358 432-294 378-100Q364-57 352-100C298-294 236-358 48-414Q6-428 48-442C236-498 298-562 352-756Z' +
    'M720-904Q730-936 740-904Q770-783 892-752Q924-742 892-732Q770-701 740-580Q730-548 720-580Q690-701 568-732Q536-742 568-752Q690-783 720-904Z',
  fork:
    'M224-604a120 120 0 1 1 64 0v28q0 64 64 64h256q64 0 64-64v-28a120 120 0 1 1 64 0v28q0 128-128 128h-96v92a120 120 0 1 1-64 0v-92h-96q-128 0-128-128Z' +
    'M200-720a56 56 0 1 0 112 0a56 56 0 1 0-112 0ZM648-720a56 56 0 1 0 112 0a56 56 0 1 0-112 0ZM424-240a56 56 0 1 0 112 0a56 56 0 1 0-112 0Z',
  'thumb-up':
    'M88-552h166l164-203 19-114h38q117 0 117 131l-18 134h214q81 0 81 84 0 12-5 29l-97 306q-20 65-91 65H88Z' +
    'M152-488v304h88v-304ZM304-184h372q23 0 30-22l97-306q9-28-15-28H501l27-198q0-51-37-64l-12 74-175 218Z',
  'thumb-down':
    'M872-408H706L542-205 523-91h-38q-117 0-117-131l18-134H172q-81 0-81-84 0-12 5-29l97-306q20-65 91-65h588Z' +
    'M808-472v-304h-88v304ZM656-776H284q-23 0-30 22l-97 306q-9 28 15 28h287l-27 198q0 51 37 64l12-74 175-218Z',
} as const;

export type IconName = keyof typeof GLYPHS;
export const ICON_NAMES = Object.keys(GLYPHS).sort() as readonly IconName[];

export interface IconOptions {
  /** The icon's name for assistive technology. Without it the icon is decoration and is hidden. */
  readonly title?: string;
}

const escape = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The path of one icon in the box `0 -960 960 960`. */
export function iconPath(name: IconName): string {
  if (!Object.hasOwn(GLYPHS, name)) throw new Error(`Unknown icon: ${name}`);
  return GLYPHS[name];
}

/** One icon as an `<svg>` element, sized by the `.keanu-icon` class of the base styles. */
export function iconSvg(name: IconName, { title }: IconOptions = {}): string {
  const path = `<path d="${iconPath(name)}"/>`;
  const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960" class="keanu-icon" fill="currentColor"';
  return title === undefined
    ? `${open} aria-hidden="true" focusable="false">${path}</svg>`
    : `${open} role="img"><title>${escape(title)}</title>${path}</svg>`;
}

/** Every icon as a `<symbol id="keanu-icon-<name>">`, for `<svg><use href="sprite.svg#keanu-icon-close"/></svg>`. */
export function iconSprite(): string {
  const symbols = ICON_NAMES.map((name) => `<symbol id="keanu-icon-${name}" viewBox="0 -960 960 960"><path d="${GLYPHS[name]}"/></symbol>`);
  return `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>\n`;
}
