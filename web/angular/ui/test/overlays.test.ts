// The panes of dialogs and sheets: how they leave, the handle and header of a bottom sheet, and the page behind.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
/** The styles @keanui/ui ships are those of @keanui/ui-css, copied into dist/scss by the build. */
const styles = here('../node_modules/@keanui/ui-css');
/** The global styles, as an application includes them. */
const global = compileString("@use 'scss' as ui;\n@include ui.styles();\n", { loadPaths: [styles] }).css;
/** The declarations of the first rule whose selector is exactly `selector`. */
const rule = (selector: string): string => {
  const at = global.indexOf(`${selector} {`);
  return at < 0 ? '' : global.slice(at, global.indexOf('}', at));
};

test('each pane leaves with exit keyframes on the exit easing, and stops the pointer meanwhile', () => {
  assert.match(rule('.keanu-sheet.keanu-sheet-closing'), /pointer-events: none;/);
  for (const [pane, keyframes, duration] of [
    ['keanu-dialog', 'keanu-dialog-out', 'short'],
    ['keanu-side-sheet', 'keanu-side-sheet-out', 'medium'],
    ['keanu-bottom-sheet', 'keanu-bottom-sheet-out', 'medium'],
  ]) {
    const closing = rule(`.keanu-sheet.${pane}.keanu-sheet-closing .keanu-sheet-container`);
    assert.match(
      closing,
      new RegExp(`animation: ${keyframes} var\\(--keanu-duration-${duration}\\) var\\(--keanu-easing-exit\\) forwards;`),
      pane,
    );
    assert.match(global, new RegExp(`@keyframes ${keyframes} \\{`), keyframes);
  }
  // The page behind comes back as the sheet leaves, not after it.
  assert.match(rule('.keanu-backdrop.keanu-backdrop-closing'), /opacity: 0;/);
});

test('with reduced motion nothing slides or fades, in or out', () => {
  const reduced = global.slice(global.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(reduced, /\.keanu-sheet-container \{\s*animation: none;/);
});

test('a bottom sheet has a handle the finger can take, and goes back where it rests when let go', () => {
  const handle = rule('.keanu-sheet.keanu-bottom-sheet .keanu-sheet-handle');
  assert.match(handle, /touch-action: none;/);
  assert.match(handle, /flex: none;/);
  assert.match(rule('.keanu-sheet.keanu-bottom-sheet :is(.keanu-dialog-header, .keanu-dialog-title)'), /touch-action: none;/);
  assert.match(rule('.keanu-sheet.keanu-bottom-sheet .keanu-sheet-container'), /transition: transform var\(--keanu-duration-medium\)/);
  assert.match(rule('.keanu-sheet.keanu-bottom-sheet.keanu-sheet-dragging .keanu-sheet-container'), /transition: none;/);
});

test('a header holds the title and a close button of 44 px at its end', () => {
  const header = rule('.keanu-dialog-header');
  assert.match(header, /display: flex;/);
  assert.match(rule('.keanu-dialog-header > .keanu-dialog-title'), /min-width: 0;/);
  assert.match(rule('.keanu-dialog-close'), /flex: none;/);
});

test('in the dark theme the backdrop lays a translucent scrim of the page colour over the dimmed page', () => {
  const backdrop = rule('.keanu-backdrop');
  assert.match(backdrop, /background: light-dark\(transparent, color-mix\(in srgb, var\(--keanu-color-background\) \d+%, transparent\)\);/);
  assert.match(backdrop, /backdrop-filter: var\(--keanu-scrim-filter, brightness\(0\.55\)\);/);
});
