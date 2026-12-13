import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

test('a carousel preserves vertical scrolling, zoom and text wrapping at narrow widths', () => {
  const { css } = compileString("@use 'scss/components/carousel'; @include carousel.carousel();", {
    loadPaths: [fileURLToPath(new URL('..', import.meta.url))],
  });
  assert.match(css, /touch-action: pan-y pinch-zoom/);
  assert.match(css, /overflow-wrap: anywhere/);
  assert.match(css, /data-layout=compact/);
  assert.match(css, /--keanu-color-accent/);
  assert.doesNotMatch(css, /animation-iteration-count: infinite/);
});
