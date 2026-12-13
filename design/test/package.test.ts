// The entry point offers the whole public API; the manifest keeps its name.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as design from '../src/index.ts';
import manifest from '../package.json' with { type: 'json' };

test('the entry point exports the tokens, the brands, the emitters, the contrast guard and the icons', () => {
  const expected = [
    'tokens',
    'COLOUR_ROLES',
    'DENSITIES',
    'defineBrand',
    'BrandError',
    'defaultBrand',
    'harborBrand',
    'meadowBrand',
    'BRANDS',
    'resolveTheme',
    'brandCss',
    'brandScss',
    'nativeTokens',
    'contrast',
    'CONTRAST_RULES',
    'contrastFailures',
    'ICON_NAMES',
    'iconSvg',
  ];
  assert.deepEqual(expected.filter((name) => !(name in design)), []);
  assert.equal(manifest.name, '@keanui/design');
});
