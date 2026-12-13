/**
 * The `parity` script (`./check parity`): builds what the two galleries are made of where it is missing or older
 * than its sources, then runs the parity guard on them (test/parity.e2e.test.mjs).
 *
 * The chain: the tokens (@keanui/design), the logic and the styles both adapters share (@keanui/ui-core, @keanui/ui-css),
 * then @keanui/ui, the agent and home interfaces the Angular gallery also shows (@keanui/agent-ui and @keanui/home-ui),
 * the Angular gallery, @keanui/ui-react and the React gallery, each gallery as its own guards build it (`dist-test`,
 * both languages; the React one under its strict Content Security Policy).
 *
 * A missing Chromium fails the command before the galleries are built.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { installed } from '../src/index.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const here = fileURLToPath(new URL('..', import.meta.url));

if (!installed('chromium')) {
  console.error("Playwright's Chromium is not installed. Parity requires Chromium.");
  process.exit(1);
}

/** When a file, or the newest file under a folder, last changed; 0 when it does not exist. */
function changed(path) {
  if (!existsSync(path)) return 0;
  const stats = statSync(path);
  if (!stats.isDirectory()) return stats.mtimeMs;
  return readdirSync(path).reduce((latest, name) => Math.max(latest, changed(join(path, name))), 0);
}

const pnpm = (folder, ...script) => () => execFileSync('pnpm', ['--silent', '--filter', `./${folder}`, ...script], { cwd: root, stdio: 'inherit' });

/**
 * The builds, in order. `out` is a file every build of the step writes; `from` the sources it reads, in its own
 * folder unless they start at the root (never a file a build writes, which would make every build stale); `after`
 * the steps whose build it reads.
 */
const STEPS = [
  { folder: 'design', out: 'dist/index.js', from: ['src', 'scripts', 'scss', 'package.json', 'tsconfig.build.json'], build: pnpm('design', 'run', 'build') },
  { folder: 'web/core/ui-core', out: 'dist/src/index.js', from: ['src', 'i18n', 'package.json', 'tsconfig.build.json'], build: pnpm('web/core/ui-core', 'run', 'build') },
  { folder: 'web/core/ui-css', out: 'dist/all.css', from: ['scss', 'scripts', 'package.json'], build: pnpm('web/core/ui-css', 'run', 'build') },
  {
    folder: 'web/angular/ui',
    out: 'dist/fesm2022/keanui-ui.mjs',
    from: ['src', 'scripts', 'package.json', 'ng-package.json', 'angular.json', 'tsconfig.json', 'tsconfig.lib.json'],
    after: ['design', 'web/core/ui-core', 'web/core/ui-css'],
    build: pnpm('web/angular/ui', 'run', 'build'),
  },
  // The agent interface the Angular gallery shows on a screen of its own (@keanui/agent-ui and the packages under it):
  // parity does not compare that screen yet, but the gallery is not built without them.
  { folder: 'web/core/agent-core', out: 'dist/index.js', from: ['src', 'scripts', 'package.json', 'tsconfig.build.json'], build: pnpm('web/core/agent-core', 'run', 'build') },
  { folder: 'web/core/agent-markdown', out: 'dist/index.js', from: ['src', 'scripts', 'package.json', 'tsconfig.build.json'], build: pnpm('web/core/agent-markdown', 'run', 'build') },
  { folder: 'web/core/agent-css', out: 'dist/src/index.js', from: ['src', 'scss', 'i18n', 'scripts', 'package.json', 'tsconfig.build.json'], build: pnpm('web/core/agent-css', 'run', 'build') },
  {
    folder: 'web/angular/agent-ui',
    out: 'dist/package.json',
    from: ['src', 'package.json', 'ng-package.json', 'angular.json', 'tsconfig.json', 'tsconfig.lib.json'],
    after: ['design', 'web/angular/ui', 'web/core/agent-core', 'web/core/agent-markdown', 'web/core/agent-css'],
    build: pnpm('web/angular/agent-ui', 'run', 'build'),
  },
  {
    folder: 'web/angular/home-ui',
    out: 'dist/index.js',
    from: ['src', 'package.json', 'tsconfig.json', 'tsconfig.build.json'],
    after: ['web/angular/ui'],
    build: pnpm('web/angular/home-ui', 'run', 'build'),
  },
  {
    folder: 'web/angular/gallery',
    out: 'dist-test/browser/en/index.html',
    from: ['src', 'package.json', 'angular.json', 'tsconfig.json', 'tsconfig.app.json', '/web/core/ui-css/scss', '/contracts/agent-stream/fixtures'],
    after: ['design', 'web/core/ui-core', 'web/angular/ui', 'web/angular/agent-ui', 'web/angular/home-ui'],
    build: pnpm('web/angular/gallery', 'exec', 'ng', 'build', 'gallery', '--output-path', 'dist-test'),
  },
  {
    folder: 'web/react/ui',
    out: 'dist/index.js',
    from: ['src', 'scripts', 'package.json', 'tsconfig.json', 'tsconfig.build.json'],
    after: ['design', 'web/core/ui-core', 'web/core/ui-css'],
    build: pnpm('web/react/ui', 'run', 'build'),
  },
  {
    folder: 'web/react/gallery',
    out: 'dist-test/browser/en/index.html',
    // Its Italian texts are the Angular gallery's catalogue.
    from: ['src', 'scripts', 'index.html', 'package.json', 'vite.config.ts', 'tsconfig.json', '/web/core/ui-css/scss', '/web/core/agent-css/scss', '/web/angular/gallery/src/i18n'],
    after: ['design', 'web/core/ui-core', 'web/react/ui', 'web/core/agent-core'],
    build: () => execFileSync('node', ['scripts/build.mjs', 'dist-test'], { cwd: join(root, 'web/react/gallery'), stdio: 'inherit' }),
  },
];

const outOf = (folder) => join(root, folder, STEPS.find((step) => step.folder === folder).out);

for (const step of STEPS) {
  const built = changed(outOf(step.folder));
  const sources = step.from.map((path) => changed(path.startsWith('/') ? join(root, path) : join(root, step.folder, path)));
  const made = Math.max(...sources, ...(step.after ?? []).map((folder) => changed(outOf(folder))));
  if (built >= made) continue;
  console.log(`parity: building ./${step.folder}, whose build is ${built ? 'older than what it is made of' : 'missing'}`);
  step.build();
}

const tests = spawnSync('node', ['--test', 'test/parity.e2e.test.mjs'], { cwd: here, stdio: 'inherit', env: { ...process.env, KEANU_PARITY: '1' } });
process.exit(tests.status ?? 1);
