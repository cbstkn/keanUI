/**
 * The `test` script: builds what the gallery shows (scripts/deps.mjs), builds the gallery for both languages into
 * dist-test under the strict Content Security Policy, then runs every test.
 * Without Chromium the guards cannot run: a notice says so and only the tests without a browser run, except in CI,
 * where a missing browser fails.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { installed } from '@keanui/ui-guards';

const here = fileURLToPath(new URL('..', import.meta.url));
const run = (script, ...args) => execFileSync('node', [script, ...args], { cwd: here, stdio: 'inherit' });

run('scripts/deps.mjs');
run('scripts/build.mjs', 'dist-test');

let files = readdirSync(`${here}test`).filter((name) => name.endsWith('.test.mjs'));
if (!installed('chromium')) {
  console.log("NOTICE: Playwright's Chromium is not installed, so the guards of the React gallery were skipped. Install: pnpm --filter ./web/react/gallery exec playwright install chromium");
  if (process.env.CI) process.exit(1);
  files = files.filter((name) => !name.endsWith('.e2e.test.mjs'));
}
const tests = spawnSync('node', ['--test', '--test-concurrency=2', ...files.map((name) => `test/${name}`)], { cwd: here, stdio: 'inherit' });
process.exit(tests.status ?? 1);
