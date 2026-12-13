import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

test('consent keeps optional actions visible and equally sized on narrow screens', () => {
  const css = compileString("@use 'scss/components/consent'; @include consent.consent();", {
    loadPaths: [fileURLToPath(new URL('..', import.meta.url))],
  }).css;
  assert.match(css, /\.keanu-consent-actions \{[^}]*flex-wrap: wrap;/);
  assert.match(css, /\.keanu-consent-actions .keanu-button \{[^}]*flex: 1 1/);
  assert.doesNotMatch(css, /:nth-|:first-child|:last-child|position: fixed/);
});
