import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { components, setup } from '../components.mjs';
import { bindings } from '../site/bindings.mjs';
import { recipes } from '../site/recipes.mjs';
import { MANIFEST } from '../../core/ui-core/dist/src/manifest.js';

test('the downloadable guide maps every live component to its checked code and a concrete alternative', () => {
  const guide = JSON.parse(readFileSync(new URL('../dist/guide.json', import.meta.url), 'utf8'));
  assert.equal(guide.version, 1);
  assert.deepEqual(Object.keys(guide.components).sort(), MANIFEST.map(item => item.name).sort());
  assert.deepEqual(guide.recipes, recipes);
  for (const framework of ['react','angular']) assert.equal(guide.setup[framework], setup[framework]);
  const tags = new Set();
  for (const example of components) {
    const {id} = example;
    const item = guide.components[id];
    const spec = MANIFEST.find(entry => entry.name === id);
    assert.deepEqual(item.options, spec.options);
    assert.deepEqual(item.status, spec.status);
    assert.deepEqual(item.holds, spec.holds ?? []);
    assert.ok(guide.components[item.related] && item.related !== id);
    assert.equal(item.recipe, bindings[id].recipe ?? null);
    if (item.recipe) assert.ok(guide.recipes[item.recipe]);
    for (const [i,lang] of ['it','en'].entries()) {
      assert.equal(item[lang].name, example[lang][0]);
      assert.equal(item[lang].purpose, example[lang][1]);
      assert.ok(item[lang].when.length > 10);
      assert.equal(item[lang].automatic, bindings[id].automatic[i]);
      assert.equal(item[lang].host, bindings[id].host[i]);
    }
    for (const framework of ['angular','react']) {
      const adapter = item.adapters[framework];
      assert.equal(adapter.binding, bindings[id][framework]);
      assert.equal(adapter.code, example[framework]);
      assert.equal(adapter.preview, '#' + id + '?framework=' + framework);
    }
    if (item.adapters.html) tags.add(item.adapters.html.binding);
  }
  assert.equal(tags.size, 14);
  assert.ok(!guide.components.assistant.adapters.html);
});
