/**
 * The first step of `typecheck`, `test` and `build`: the packages this one is built on read their own `dist`, so a
 * clean checkout builds each one that has none yet, in the order they need each other. Nothing is built twice: a
 * `dist` that exists is taken as it is (`pnpm --filter <package> run build` builds it again by hand).
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const root = new URL('../../../../', import.meta.url);

/** Each package and the file its build leaves, in build order: the tokens first, then what reads them. */
const PACKAGES: readonly (readonly [string, string])[] = [
  ['design', 'design/dist/index.js'],
  ['web/core/ui-core', 'web/core/ui-core/dist/src/index.js'],
  ['web/core/ui-inputs', 'web/core/ui-inputs/dist/index.js'],
  ['web/core/ui-css', 'web/core/ui-css/dist/all.css'],
];

for (const [folder, built] of PACKAGES) {
  if (existsSync(new URL(built, root))) continue;
  console.log(`Building ./${folder}, which has no dist yet`);
  execFileSync('pnpm', ['--silent', '--filter', `./${folder}`, 'run', 'build'], { cwd: root, stdio: 'inherit' });
}
