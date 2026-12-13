// WCAG 2.2 AA for every brand in both themes: 4.5:1 for text (1.4.3), 3:1 for the edges of
// controls and the focus ring (1.4.11). A brand that fails is refused, not shipped.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BRANDS, COLOUR_ROLES, CONTRAST_RULES, contrast, contrastFailures, defineBrand } from '../src/index.ts';

test('the contrast formula gives the known values', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.equal(contrast('#767676', '#ffffff').toFixed(2), '4.54');
});

test('the rules ask 4.5:1 of text and 3:1 of controls and focus, and cover every role that is drawn on a surface', () => {
  for (const rule of CONTRAST_RULES) assert.equal(rule.minimum, rule.kind === 'text' ? 4.5 : 3);
  assert.ok(CONTRAST_RULES.some((r) => r.foreground === 'text' && r.background === 'surface' && r.kind === 'text'));
  assert.ok(CONTRAST_RULES.some((r) => r.foreground === 'on-accent' && r.background === 'accent'));
  assert.ok(CONTRAST_RULES.some((r) => r.foreground === 'border-control' && r.background === 'surface' && r.kind === 'ui'));
  assert.ok(CONTRAST_RULES.some((r) => r.foreground === 'focus' && r.background === 'background' && r.kind === 'ui'));
  // A divider is decoration; every other role is either a surface or something drawn on one.
  const covered = new Set(CONTRAST_RULES.flatMap((rule) => [rule.foreground, rule.background]));
  assert.deepEqual(
    COLOUR_ROLES.filter((role) => role !== 'border' && !covered.has(role)),
    [],
  );
});

for (const brand of BRANDS) {
  for (const theme of ['light', 'dark'] as const) {
    test(`the ${brand.id} brand meets WCAG AA in the ${theme} theme`, () => {
      const failures = contrastFailures(brand).filter((failure) => failure.theme === theme);
      assert.deepEqual(failures.map((failure) => failure.message), []);
    });
  }
}

test('the guard refuses a pale accent, and says where and by how much', () => {
  const pale = defineBrand({ id: 'pale', name: 'Pale', colours: { light: { accent: '#9fb4cc', focus: '#9fb4cc' } } });
  const failures = contrastFailures(pale);
  assert.ok(failures.length > 0);
  assert.ok(failures.every((failure) => failure.theme === 'light'));
  const onSurface = failures.find((f) => f.rule.foreground === 'accent' && f.rule.background === 'surface');
  assert.ok(onSurface);
  assert.equal(onSurface.message, 'light: accent on surface is 2.13:1, needs 4.5:1');
  assert.ok(failures.some((f) => f.rule.foreground === 'focus' && f.rule.kind === 'ui'));
});
