#!/usr/bin/env node
/**
 * Serve the built gallery as a production server would: each locale under its
 * path, every other address of a locale answered with that locale's page (each
 * screen is an address of its own, `/en/sheets`).
 *
 *   node serve.mjs [folder] [port]      (default dist/browser, 4291)
 */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { galleryServer } from '@keanui/ui-guards';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, process.argv[2] ?? 'dist/browser');
const port = Number(process.argv[3] ?? 4291);
galleryServer(root).listen(port, '127.0.0.1', () => {
  console.log(`gallery: http://127.0.0.1:${port}/it/ and /en/`);
});
