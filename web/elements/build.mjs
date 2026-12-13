import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { STYLES } from '../../design/dist/index.js';

// Use the workspace's locked build tools. Nothing from either framework ships to the browser.
const { build } = createRequire(new URL('../core/agent-core/package.json', import.meta.url))('esbuild');
const { compileString } = createRequire(new URL('../core/ui-css/package.json', import.meta.url))('sass');
const here = fileURLToPath(new URL('.', import.meta.url));
const dist = new URL('./dist/', import.meta.url);
mkdirSync(dist, { recursive: true });
cpSync(new URL('../../LICENSE', import.meta.url), new URL('LICENSE.txt', dist));
cpSync(new URL('../../design/THIRD_PARTY_NOTICES.md', import.meta.url), new URL('NOTICE.md', dist));
const styles = compileString(`
  @use 'design/dist/scss/brands/default' as brand;
  @use 'design/dist/scss/brands/styles' as presets;
  @use 'design/dist/scss' as design;
  @use 'web/core/ui-css/scss' as ui;
  @include brand.tokens();
  @include presets.tokens();
  @include design.base();
  @include ui.styles();
  keanu-web-table > [hidden], keanu-web-empty[hidden], keanu-web-pager nav.keanu-pager-nav[hidden], keanu-web-header [hidden] { display: none; }
  keanu-web-field .keanu-field-hint:empty { display: none; }
`, { loadPaths: [fileURLToPath(new URL('../..', import.meta.url))], style: 'compressed' });
writeFileSync(new URL('elements.css', dist), styles.css);
await build({
  absWorkingDir: here,
  entryPoints: ['src/elements.mjs'],
  bundle: true,
  format: 'esm',
  outfile: 'dist/elements.mjs',
  minify: true,
  target: 'es2022',
});
cpSync(new URL('./demo/', import.meta.url), dist, { recursive: true });
writeFileSync(new URL('styles.mjs', dist), 'export default ' + JSON.stringify(STYLES) + ';\n');
