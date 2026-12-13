// @keanui/ui is published, so every package of this repository it depends on is published with it.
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

test('depends only on packages of the repository that are released too', () => {
  const ui = read('../package.json');
  const own = Object.entries(ui.dependencies ?? {}).filter(([, range]) => range.startsWith('workspace:'));
  assert.ok(own.length > 0);
  for (const [name] of own) {
    const manifest = read(`../node_modules/${name}/package.json`);
    assert.equal(manifest.name, name);
    assert.notEqual(manifest.private, true, `${name} is private, so @keanui/ui could not be installed from the registry`);
  }
});
