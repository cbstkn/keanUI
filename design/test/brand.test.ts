// A brand is plain data: what it leaves out comes from the base brand, and every mistake is reported at once.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, BrandError, defaultBrand, defineBrand, harborBrand, meadowBrand } from '../src/index.ts';

test('a brand that names only itself takes every value from the default brand', () => {
  const brand = defineBrand({ id: 'plain', name: 'Plain' });
  assert.deepEqual({ ...brand, id: defaultBrand.id, name: defaultBrand.name }, defaultBrand);
});

test('a brand overrides single colours of one theme and keeps the rest', () => {
  const brand = defineBrand({ id: 'teal', name: 'Teal', colours: { light: { accent: '#0b5d5d' } } });
  assert.equal(brand.colours.light.accent, '#0b5d5d');
  assert.equal(brand.colours.light.text, defaultBrand.colours.light.text);
  assert.deepEqual(brand.colours.dark, defaultBrand.colours.dark);
});

test('a brand may extend another brand', () => {
  const brand = defineBrand({ id: 'harbor-wide', name: 'Harbor wide', density: 'comfortable' }, harborBrand);
  assert.deepEqual(brand.colours, harborBrand.colours);
  assert.equal(brand.density, 'comfortable');
});

test('every mistake in a brand is reported at once', () => {
  const input = {
    id: 'Not An Id',
    name: '',
    colours: { light: { accent: 'red', primary: '#000000' } },
    type: { sans: 'Serif; } body { color: red' },
    radius: { small: -1 },
    density: 'tight',
    logo: { light: 'logo.svg") , url("elsewhere.svg' },
  };
  assert.throws(
    () => defineBrand(input as never),
    (error: unknown) => {
      assert.ok(error instanceof BrandError);
      assert.deepEqual(error.problems, [
        'id must be lower-case letters, digits and hyphens, starting with a letter',
        'name must not be empty',
        'colours.light.accent must be a colour written #rrggbb',
        'colours.light.primary is not a colour role',
        'type.sans must be a font-family list without ; { } or newlines',
        'radius.small must be a number of pixels from 0 to 64',
        'density must be one of compact, standard, comfortable',
        'logo.light must be an address without quotes, backslashes or newlines',
      ]);
      return true;
    },
  );
});

test('the built-in brands survive a trip through a JSON brand file', () => {
  for (const brand of BRANDS) assert.deepEqual(defineBrand(JSON.parse(JSON.stringify(brand))), brand);
});

test('the two synthetic brands differ from the default in colours, type, logo, radius and density', () => {
  assert.deepEqual(
    BRANDS.map((brand) => brand.id),
    ['default', 'harbor', 'meadow'],
  );
  for (const brand of [harborBrand, meadowBrand]) {
    assert.notEqual(brand.colours.light.accent, defaultBrand.colours.light.accent);
    assert.notEqual(brand.colours.dark.accent, defaultBrand.colours.dark.accent);
    assert.notDeepEqual(brand.type, defaultBrand.type);
    assert.notDeepEqual(brand.radius, defaultBrand.radius);
    assert.notEqual(brand.density, defaultBrand.density);
    assert.match(brand.logo?.light ?? '', /^data:image\/svg\+xml,/);
  }
  assert.equal(defaultBrand.logo, null);
});
