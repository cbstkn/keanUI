import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/page-header';\n@include page-header.page-header();", { loadPaths: [folder] }).css;

test('long context, headings and descriptions can wrap even when the frame is narrow', () => {
  for (const part of ['context', 'title', 'description']) {
    const rule = css.slice(css.indexOf(`.keanu-page-header-${part} {`)).split('}')[0] ?? '';
    assert.match(rule, /overflow-wrap: break-word/, part);
  }
  assert.match(css, /text-wrap: balance/);
  assert.match(css, /text-wrap: pretty/);
});
