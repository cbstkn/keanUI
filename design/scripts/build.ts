/**
 * The second half of `pnpm build`, after tsc: writes the files a project loads
 * without running any code. For each built-in brand its CSS, Sass partial,
 * JSON and native export; the Sass entry points and the base styles as CSS;
 * every icon as a file and as one sprite.
 */
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

import { scopedBrandCss } from '../src/css.ts';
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
write('scss/brands/_styles.scss', `@mixin tokens() {\n${styleRules.join('')} }\n`);

for (const file of readdirSync(new URL('../scss', import.meta.url))) {
  copyFileSync(fileURLToPath(new URL(`../scss/${file}`, import.meta.url)), dist(`scss/${file}`));
}
write('css/base.css', compileString("@use 'scss' as keanu;\n@include keanu.base();\n", { loadPaths: [packageFolder] }).css + '\n');

for (const name of ICON_NAMES) {
  write(`icons/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -960 960 960"><path d="${iconPath(name)}"/></svg>\n`);
}
write('icons/sprite.svg', iconSprite());

console.log(`${BRANDS.length} brands, the Sass entry points, the base styles and ${ICON_NAMES.length} icons written to dist/`);
