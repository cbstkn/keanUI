// The typeface of the default brand travels with the package, and its stylesheet names only files that are there.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { defaultBrand } from '../src/index.ts';

test('the font stylesheet names local files that exist, for the family of the default brand, with its licence', () => {
  const sheet = new URL('../dist/css/fonts.css', import.meta.url);
  const css = readFileSync(sheet, 'utf8');
  const files = [...css.matchAll(/url\('([^']+)'\)/g)].map((match) => match[1] ?? '');
  assert.ok(files.length >= 2);
  for (const file of files) assert.ok(existsSync(new URL(file, sheet)), file);
  assert.ok(css.includes(`font-family: '${defaultBrand.type.sans.split(',')[0]}'`));
  assert.match(readFileSync(new URL('../dist/fonts/OFL.txt', import.meta.url), 'utf8'), /SIL Open Font License/i);
});
