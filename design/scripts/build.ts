/**
 * The second half of `pnpm build`, after tsc: writes the files a project loads
 * without running any code. For each built-in brand its CSS, Sass partial,
 * JSON and native export; the Sass entry points and the base styles as CSS;
 * every icon as a file and as one sprite.
 */
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

import { clearBaseLook, scopedBrandCss } from '../src/css.ts';
import { BRANDS, STYLES, defaultBrand, defineBrand, brandCss, brandScss, contrastFailures, ICON_NAMES, iconPath, iconSprite, nativeTokens, resolveTheme } from '../src/index.ts';

const packageFolder = fileURLToPath(new URL('..', import.meta.url));
const dist = (path: string): string => fileURLToPath(new URL(`../dist/${path}`, import.meta.url));
const write = (path: string, content: string): void => {
  mkdirSync(dist(path.slice(0, path.lastIndexOf('/'))), { recursive: true });
  writeFileSync(dist(path), content);
};
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

for (const brand of BRANDS) {
  write(`css/${brand.id}.css`, brandCss(brand));
  write(`scss/brands/_${brand.id}.scss`, brandScss(brand));
  write(`json/${brand.id}.json`, json({ light: resolveTheme(brand, 'light'), dark: resolveTheme(brand, 'dark') }));
  write(`native/${brand.id}.json`, json(nativeTokens(brand)));
}

// Resolve the same scoped combinations for both galleries at build time.
const styleRules = STYLES.filter((style) => style !== 'classic').flatMap((style) => {
  const common = defineBrand({ id: defaultBrand.id, name: defaultBrand.name, style }, defaultBrand);
  return BRANDS.map((base) => {
    const brand = defineBrand({ id: base.id, name: base.name, style }, base);
    const failures = contrastFailures(brand);
    if (failures.length) throw new Error(`${style}/${base.id}: ${failures.map(({ message }) => message).join(', ')}`);
    const selector = `:root[data-keanu-style='${style}']${base.id === defaultBrand.id ? '' : `[data-keanu-brand='${base.id}']`}`;
    return scopedBrandCss(brand, selector, base === defaultBrand ? undefined : common);
  });
});
write('scss/brands/_styles.scss', `@mixin tokens() {\n${clearBaseLook(':root[data-keanu-style]')}${styleRules.join('')} }\n`);

for (const file of readdirSync(new URL('../scss', import.meta.url))) {
  copyFileSync(fileURLToPath(new URL(`../scss/${file}`, import.meta.url)), dist(`scss/${file}`));
}
write('css/base.css', compileString("@use 'scss' as keanu;\n@include keanu.base();\n", { loadPaths: [packageFolder] }).css + '\n');

// The typeface of the default brand, for an application that loads it: one stylesheet and the files it names.
const LATIN_EXTENDED = 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';
const FACES = [
  { family: 'Geist', file: 'geist-latin-ext-wght-normal.woff2', range: LATIN_EXTENDED },
  { family: 'Geist', file: 'geist-latin-wght-normal.woff2', range: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD' },
  { family: 'Geist Mono', file: 'geist-mono-latin-wght-normal.woff2', range: undefined },
];
mkdirSync(dist('fonts'), { recursive: true });
for (const file of readdirSync(new URL('../fonts', import.meta.url))) {
  copyFileSync(fileURLToPath(new URL(`../fonts/${file}`, import.meta.url)), dist(`fonts/${file}`));
}
write(
  'css/fonts.css',
  FACES.map(({ family, file, range }) =>
    `@font-face {\n  font-family: '${family}';\n  src: url('../fonts/${file}') format('woff2');\n  font-weight: 100 900;\n  font-display: swap;\n${range ? `  unicode-range: ${range};\n` : ''}}\n`,
  ).join(''),
);

for (const name of ICON_NAMES) {
  write(`icons/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="${iconPath(name)}"/></svg>\n`);
}
write('icons/sprite.svg', iconSprite());

console.log(`${BRANDS.length} brands, the Sass entry points, the base styles and ${ICON_NAMES.length} icons written to dist/`);
