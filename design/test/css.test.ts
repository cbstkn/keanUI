// A brand becomes CSS custom properties `--keanu-*`, and the same through the Sass entry points.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

import { brandCss, brandScss, defaultBrand, harborBrand, meadowBrand } from '../src/index.ts';

const packageFolder = fileURLToPath(new URL('..', import.meta.url));

test('every custom property is named --keanu-*', () => {
  const css = brandCss(harborBrand);
  const names = [...css.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name);
  assert.ok(names.length > 50);
  assert.deepEqual(names.filter((name) => !name?.startsWith('--keanu-')), []);
});

test('a colour carries its light and dark value, and the theme follows the device unless a page chooses', () => {
  const css = brandCss(harborBrand);
  assert.match(css, /:root \{\n {2}color-scheme: light dark;/);
  assert.ok(css.includes(`--keanu-color-accent: light-dark(${harborBrand.colours.light.accent}, ${harborBrand.colours.dark.accent});`));
  assert.match(css, /:root\[data-keanu-theme='light'\] \{\n {2}color-scheme: light;/);
  assert.match(css, /:root\[data-keanu-theme='dark'\] \{\n {2}color-scheme: dark;/);
});

test('the brand parameters reach the page: type, radius and density', () => {
  const css = brandCss(meadowBrand);
  assert.ok(css.includes(`--keanu-font-sans: ${meadowBrand.type.sans};`));
  assert.ok(css.includes(`--keanu-radius-medium: ${meadowBrand.radius.medium}px;`));
  assert.ok(css.includes('--keanu-row-height: 56px;'));
  assert.ok(css.includes('--keanu-target-size: 44px;'));
  assert.ok(css.includes('--keanu-content-regular: 64rem;'));
});

test('the logo switches with the theme; without a logo it is none', () => {
  const css = brandCss(harborBrand);
  const light = `--keanu-logo: url("${harborBrand.logo?.light}");`;
  const dark = `--keanu-logo: url("${harborBrand.logo?.dark}");`;
  assert.ok(css.indexOf(light) > 0);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\n {2}:root:not\(\[data-keanu-theme='light'\]\) \{\n {4}--keanu-logo: url\(/);
  assert.equal(css.split(dark).length, 3, 'the dark logo for the device preference and for a chosen dark theme');
  assert.ok(brandCss(defaultBrand).includes('--keanu-logo: none;'));
});

test('with reduced motion every duration is zero', () => {
  const css = brandCss(defaultBrand);
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /--keanu-duration-short: 0ms;/);
  assert.match(reduced, /--keanu-duration-medium: 0ms;/);
  assert.match(reduced, /--keanu-duration-long: 0ms;/);
});

test('with reduced motion the base styles stop what moves and start no transition of their own', () => {
  const { css } = compileString("@use 'scss' as keanu;\n@include keanu.base();", { loadPaths: [packageFolder] });
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /animation-duration: 0\.01ms !important;/);
  // Every element transitions every property (`transition-property: all` is the default) once its duration is
  // above zero: an inherited colour then reaches the text one frame per level of the page, and a page whose theme
  // is chosen in it shows its titles in the other theme's colour, dark on dark, while it loads.
  assert.match(reduced, /transition-duration: 0s !important;/);
  assert.doesNotMatch(reduced, /transition-duration: (?!0s)/);
});

test('on a touch screen the fields take at least the root text size, so the browser does not zoom into them', () => {
  // A phone browser zooms the page into a field whose text is under 16 px, and the body text of a brand may be 15.
  const { css } = compileString("@use 'scss' as keanu;\n@include keanu.base();", { loadPaths: [packageFolder] });
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'));
  assert.ok(css.includes('@media (pointer: coarse)'), 'no rule for a touch screen');
  assert.match(coarse, /^@media \(pointer: coarse\) \{\n {2}input,\n {2}select,\n {2}textarea \{\n {4}font-size: max\(1rem, 1em\);/);
  // A mouse keeps the size the page gives its fields.
  assert.doesNotMatch(css.slice(0, css.indexOf('@media (pointer: coarse)')), /font-size: max\(1rem, 1em\)/);
});

test('a brand can be scoped to part of a page, as a gallery shows two brands side by side', () => {
  const css = brandCss(harborBrand, { selector: "[data-keanu-brand='harbor']" });
  assert.ok(!css.includes(':root'));
  assert.ok(css.includes("[data-keanu-brand='harbor'][data-keanu-theme='dark'] {"));
  assert.throws(() => brandCss(harborBrand, { selector: '.one, .two' }), /one selector/);
});

test('the Sass entry points compile: the brand partial, the base styles and the token function', () => {
  const folder = mkdtempSync(join(tmpdir(), 'keanu-design-'));
  writeFileSync(join(folder, '_brand.scss'), brandScss(harborBrand));
  const { css } = compileString(
    [
      "@use 'brand';",
      "@use 'scss' as keanu;",
      '@include brand.tokens();',
      "@include brand.tokens($selector: \"[data-keanu-brand='harbor']\");",
      '@include keanu.base();',
      '.card { padding: keanu.token(space-4); border-radius: keanu.token(radius-medium); }',
    ].join('\n'),
    { loadPaths: [folder, packageFolder] },
  );
  assert.ok(css.includes(`--keanu-color-accent: light-dark(${harborBrand.colours.light.accent}, ${harborBrand.colours.dark.accent});`));
  // Sass drops the quotes of an attribute value that needs none: the same selector.
  assert.match(css, /\[data-keanu-brand=harbor\]\[data-keanu-theme=dark\] \{\n {2}color-scheme: dark;\n {2}--keanu-logo: url\(/);
  assert.match(css, /\.card \{\n {2}padding: var\(--keanu-space-4\);\n {2}border-radius: var\(--keanu-radius-medium\);/);
  assert.match(css, /outline: 2px solid var\(--keanu-color-focus\)/);
  assert.match(css, /\.keanu-visually-hidden/);
  // An icon is 24 px beside 16 px text, grows with the text, and takes the text colour.
  assert.match(css, /\.keanu-icon \{[^}]*width: 1\.5em;[^}]*height: 1\.5em;[^}]*fill: currentColor;/);
});

test('each scoped preset emits brand differences once and reconstructs every token', async () => {
  const { scopedBrandCss } = await import('../src/css.ts');
  const { BRANDS, STYLES, defineBrand, brandTokens } = await import('../src/index.ts');
  for (const style of STYLES) {
    const base = defineBrand({ id: 'plain', name: 'Plain', style }, defaultBrand);
    for (const source of BRANDS) {
      const current = defineBrand({ id: source.id, name: source.name, style }, source);
      const css = scopedBrandCss(current, ':root', base);
      const expected = brandTokens(current);
      const applied = new Map(brandTokens(base).map(token => [token.name, token.css]));
      for (const [, name, value] of css.split('}')[0]?.matchAll(/--keanu-([\w-]+): (.*);/g) ?? []) {
        assert.ok(name && value);
        applied.set(name, value);
      }
      assert.equal(css.includes('--keanu-space-2:'), false);
      assert.deepEqual([...applied], expected.map(token => [token.name, token.css]));
      assert.match(css, /prefers-reduced-motion/);
      if (source.logo) assert.match(css, /prefers-color-scheme: dark/);
    }
  }
});
