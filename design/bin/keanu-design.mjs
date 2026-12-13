#!/usr/bin/env node
// The workspace links this executable on installation, before TypeScript has built dist/.
import { existsSync } from 'node:fs';

if (existsSync(new URL('../dist/cli.js', import.meta.url))) {
  const { run } = await import('../dist/cli.js');
  process.exitCode = await run(process.argv.slice(2));
} else {
  console.error('Build the design package first with pnpm --filter @keanui/design build.');
  process.exitCode = 2;
}
