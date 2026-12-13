// Measures what the package costs an application and fails the build when it
// passes its budget. The measure is the usual one: the public entry bundled
// and minified as an application's bundler would, then gzipped.
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';

const BUDGET = 45_000;

const result = await build({
  entryPoints: [fileURLToPath(new URL('../dist/index.js', import.meta.url))],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2023',
  write: false,
});
const bundle = result.outputFiles[0]?.contents ?? new Uint8Array();
const size = gzipSync(bundle, { level: 9 }).length;
console.log(`@keanui/agent-markdown: ${bundle.length} bytes minified, ${size} bytes gzipped (budget ${BUDGET}).`);
if (bundle.length === 0 || size > BUDGET) {
  console.error('The package is over its size budget, or the bundle is empty.');
  process.exit(1);
}
