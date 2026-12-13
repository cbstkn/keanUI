/**
 * The first step of `typecheck` and `test`: the gallery reads the `dist` of the packages it shows. The tokens, the
 * logic and the styles are built by @keanui/ui-react's own step when they have none; @keanui/ui-react is built when it has
 * none, or when a source of it is newer than its build, so the guards never run on a stale twin.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const ui = join(root, 'web/react/ui');

/** The newest change under a folder, in milliseconds. */
function newest(folder) {
  return readdirSync(folder, { withFileTypes: true }).reduce((latest, entry) => {
    const path = join(folder, entry.name);
    return Math.max(latest, entry.isDirectory() ? newest(path) : statSync(path).mtimeMs);
  }, 0);
}

execFileSync('node', ['scripts/deps.ts'], { cwd: ui, stdio: 'inherit' });
const built = join(ui, 'dist/index.js');
if (!existsSync(built) || statSync(built).mtimeMs < newest(join(ui, 'src'))) {
  console.log('Building ./web/react/ui, whose dist is missing or older than its sources');
  execFileSync('pnpm', ['--silent', '--filter', './web/react/ui', 'run', 'build'], { cwd: root, stdio: 'inherit' });
}

const agent = join(root, 'web/core/agent-core');
const agentBuild = join(agent, 'dist/index.js');
if (!existsSync(agentBuild) || statSync(agentBuild).mtimeMs < newest(join(agent, 'src'))) {
  execFileSync('pnpm', ['--silent', '--filter', './web/core/agent-core', 'run', 'build'], { cwd: root, stdio: 'inherit' });
}
