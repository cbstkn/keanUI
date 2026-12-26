import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import { components } from '../components.mjs';
import { recipes } from '../site/recipes.mjs';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');

test('two copies of the native field keep distinct hints out of the accessible name', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  const field = components.find(entry => entry.id === 'field');
  for (const code of [field.angular, field.react]) {
    const markup = code.match(/<div>.*<\/div>/s)[0].replaceAll('className=', 'class=');
    await page.setContent(markup + markup.replaceAll('Use a short name.', 'Use a distinct name.'));
    const descriptions = await page.locator('input[name="project"]').evaluateAll(inputs => inputs.map(input =>
      input.ariaDescribedByElements?.[0]?.textContent ?? input.getAttribute('aria-description')));
    assert.deepEqual(descriptions, ['Use a short name.', 'Use a distinct name.']);
    assert.equal(await page.getByRole('textbox', { name: 'Project name', exact: true }).count(), 2);
  }
});

for (const framework of ['angular', 'react']) {
  test(`${framework} records use the city name for phone cards and keep the row ID for selection`, () => {
    const code = recipes.records[framework];
    assert.match(code, /\bkey:\s*row => row\.id\b/);
    assert.match(code, /\{[^{}]*key:\s*'name'[^{}]*phone:\s*'title'[^{}]*\}/);
  });
}
