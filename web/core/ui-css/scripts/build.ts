/**
 * `pnpm build`: the styles as plain CSS, for an application that does not compile Sass. `dist/all.css` holds every
 * rule unlayered (as `styles()` writes them); `dist/layered.css` the same after the order of the three layers of the
 * set (`styles($layered: true)`): the components in `keanu.components`, the layout utilities in `keanu.utilities`, the
 * overlay rules unlayered; `dist/components/<name>.css` one component each, for an application that loads only what
 * it uses (with `all.css`'s shared buttons, fields and overlays, or its own).
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const compile = (source: string): string => `${compileString(source, { loadPaths: [folder] }).css}\n`;

mkdirSync(new URL('../dist/components', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/all.css', import.meta.url), compile("@use 'scss' as ui;\n@include ui.styles();\n"));
writeFileSync(new URL('../dist/layered.css', import.meta.url), compile("@use 'scss' as ui;\n@include ui.styles($layered: true);\n"));
const components = readdirSync(new URL('../scss/components', import.meta.url)).map((file) => file.replace(/^_|\.scss$/g, ''));
for (const name of components) {
  writeFileSync(new URL(`../dist/components/${name}.css`, import.meta.url), compile(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`));
}
console.log(`The styles written to dist/: all.css, layered.css and ${components.length} components`);
