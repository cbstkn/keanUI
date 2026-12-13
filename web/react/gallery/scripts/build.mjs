/**
 * Builds the gallery once per language, as the Angular gallery's localized build does: `<folder>/browser/en` and
 * `<folder>/browser/it`, each under its own base (`/en/`), so that `galleryServer` serves both unchanged. The test
 * build (`dist-test`) carries the strict Content Security Policy unless GALLERY_CSP is `off`.
 *
 *   node scripts/build.mjs [folder]      (default dist)
 */
import { fileURLToPath } from 'node:url';

import { build } from 'vite';

const here = fileURLToPath(new URL('..', import.meta.url));
const folder = process.argv[2] ?? 'dist';
const strict = (process.env.GALLERY_CSP ?? (folder === 'dist-test' ? 'strict' : 'off')) === 'strict';
// vite.config.ts reads it.
process.env.GALLERY_CSP = strict ? 'strict' : 'off';

for (const locale of ['en', 'it']) {
  await build({
    root: here,
    configFile: `${here}vite.config.ts`,
    mode: locale,
    logLevel: 'warn',
    build: { license: { fileName: 'licenses.md' }, outDir: `${folder}/browser/${locale}`, emptyOutDir: true },
  });
}
console.log(`gallery: built ${folder}/browser/en and /it${strict ? ', under the strict Content Security Policy' : ''}`);
