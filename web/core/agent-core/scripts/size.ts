// Measures what the package costs an application and fails the build when an
// entry passes its budget. The measure is the usual one: the entry bundled and
// minified as an application's bundler would, then gzipped. The view entry
// counts the parts of the client it imports.
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { build } from 'esbuild';

const ENTRIES = [
  { name: '@keanui/agent-core', file: '../dist/index.js', budget: 15_000 },
  { name: '@keanui/agent-core/view', file: '../dist/view/index.js', budget: 6_000 },
  { name: '@keanui/agent-core/mcp', file: '../dist/mcp/index.js', budget: 6_000 },
] as const;

let over = false;
for (const entry of ENTRIES) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(entry.file, import.meta.url))],
    bundle: true,
    minify: true,
    format: 'esm',
    target: 'es2023',
    write: false,
  });
  const bundle = result.outputFiles[0]?.contents ?? new Uint8Array();
  const size = gzipSync(bundle, { level: 9 }).length;
  console.log(`${entry.name}: ${bundle.length} bytes minified, ${size} bytes gzipped (budget ${entry.budget}).`);
  if (bundle.length === 0 || size > entry.budget) {
    console.error(`${entry.name} is over its size budget, or its bundle is empty.`);
    over = true;
  }
}
if (over) process.exit(1);
