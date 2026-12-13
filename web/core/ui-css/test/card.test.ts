import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

test('cards inherit the style and keep an opaque background without transparency support', () => {
  const { css } = compileString("@use 'scss/components/card'; @include card.card();", {
    loadPaths: [fileURLToPath(new URL('..', import.meta.url))],
  });
  assert.match(css, /\.keanu-card \{[^}]*--keanu-card-radius[^}]*--keanu-color-surface/);
  assert.match(css, /data-surface=raised[^}]*--keanu-shadow/);
  assert.match(css, /@supports \(backdrop-filter:[\s\S]*prefers-reduced-transparency: no-preference[\s\S]*data-surface=glass[^}]*--keanu-surface-glass/);
  assert.match(css, /data-padding=standard[^}]*--keanu-space-/);
  assert.doesNotMatch(css, /display:/);
});
