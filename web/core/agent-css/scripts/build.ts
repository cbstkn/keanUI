/**
 * `pnpm build`: the styles as plain CSS, for an application that does not compile Sass. `dist/all.css` holds every
 * rule unlayered (as `styles()` writes them); `dist/layered.css` the same after the order of the three layers of the
 * UI set, the rules in `keanu.components`; `dist/components/<name>.css` one component each, for an application that
 * loads only what it uses (with the shared buttons and fields of @keanui/ui).
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const compile = (source: string): string => `${compileString(source, { loadPaths: [folder] }).css}\n`;

mkdirSync(new URL('../dist/components', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/all.css', import.meta.url), compile("@use 'scss' as agent;\n@include agent.styles();\n"));
writeFileSync(
  new URL('../dist/layered.css', import.meta.url),
  `@layer keanu.base, keanu.components, keanu.utilities;\n${compile("@use 'scss' as agent;\n@include agent.styles($layer: 'keanu.components');\n")}`,
);
const components = readdirSync(new URL('../scss/components', import.meta.url)).map((file) => file.replace(/^_|\.scss$/g, ''));
for (const name of components) {
  writeFileSync(new URL(`../dist/components/${name}.css`, import.meta.url), compile(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`));
}
console.log(`The styles written to dist/: all.css, layered.css and ${components.length} components`);
