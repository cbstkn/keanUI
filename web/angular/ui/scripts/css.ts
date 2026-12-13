/**
 * The second half of `pnpm build`, after ng-packagr: the global styles as plain CSS,
 * `dist/css/ui.css`, for an application that does not compile Sass
 * (`"styles": [..., "@keanui/ui/css/ui.css"]`).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

// The styles are those of @keanui/ui-css, which the build copies into dist/scss.
const styles = fileURLToPath(new URL('../node_modules/@keanui/ui-css', import.meta.url));
const css = compileString("@use 'scss' as ui;\n@include ui.styles();\n", { loadPaths: [styles] }).css;
mkdirSync(new URL('../dist/css', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/css/ui.css', import.meta.url), `${css}\n`);
console.log('The global styles written to dist/css/ui.css');
