import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

test('workspace packages and standalone distributions carry the MIT license and credits', () => {
  const license = read('LICENSE');
  assert.match(license, /^MIT License\n/);
  const folders = ['.', 'design', 'web/guards'];
  for (const layer of ['angular', 'react', 'core']) {
    const dir = 'web/' + layer;
    for (const child of readdirSync(new URL(dir, root), { withFileTypes: true })) {
      if (child.isDirectory() && child.name !== 'docs' && child.name !== 'node_modules') folders.push(dir + '/' + child.name);
    }
  }
  for (const folder of folders) {
    const pkg = JSON.parse(read(folder + '/package.json'));
    assert.equal(pkg.license, 'MIT', pkg.name);
    assert.equal(read(folder + '/LICENSE'), license);
  }
  for (const folder of ['web/catalogue/dist', 'web/elements/dist']) {
    assert.equal(read(folder + '/LICENSE.txt'), license);
    assert.match(read(folder + '/NOTICE.md'), /Apache License/);
  }
  assert.match(read('web/catalogue/dist/examples/angular/3rdpartylicenses.txt'), /@angular\/core/);
  for (const locale of ['en', 'it']) {
    assert.match(read('web/catalogue/dist/examples/react/' + locale + '/licenses.md'), /react-dom/);
  }
});
