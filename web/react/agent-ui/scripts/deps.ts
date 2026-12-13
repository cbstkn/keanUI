import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// A clean checkout needs the workspace dependencies' declarations before the first type check.
const web = new URL('../../../', import.meta.url);
for (const [dir, entry] of [['core/agent-core', 'index'], ['core/agent-css', 'src/index'], ['core/agent-markdown', 'index'], ['react/ui', 'index']] as const) {
  if (!existsSync(new URL(dir + '/dist/' + entry + '.js', web))) {
    execFileSync('pnpm', ['run', 'build'], { cwd: new URL(dir + '/', web), stdio: 'inherit' });
  }
}
