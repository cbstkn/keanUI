// Keep the workspace private. A future release must also make every local dependency installable.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

interface Manifest {
  readonly name: string;
  readonly private?: boolean;
  readonly dependencies?: Record<string, string>;
}

const read = (path: string): Manifest => JSON.parse(readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')) as Manifest;

test('resolves UI dependencies from the workspace with compatible publication settings', () => {
  const ui = read('../package.json');
  const own = Object.entries(ui.dependencies ?? {}).filter(([name]) => name.startsWith('@keanui/'));
  assert.ok(own.length > 0);
  for (const [name, range] of own) {
    assert.match(range, /^workspace:/);
    const manifest = read(`../node_modules/${name}/package.json`);
    assert.equal(manifest.name, name);
    assert.equal(manifest.private === true, ui.private === true, `${name} must have the same visibility as @keanui/ui`);
  }
});
