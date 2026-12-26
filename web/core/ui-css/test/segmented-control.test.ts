// The segmented control: a radio group drawn as one track of segments. Every colour is a token; each segment is a
// 44 px target; the native radio stays in the page for the keyboard and assistive technology, drawn by the segment.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/segmented-control';\n@include segmented-control.segmented-control();\n", { loadPaths: [folder] }).css
  .replace(/\/\*[\s\S]*?\*\//g, '')
  // The rules of forced colours use the browser's system colours instead: left out here.
  .replace(/@media \(forced-colors: active\)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');

function declarations(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (!(match[1] ?? '').split(',').map((item) => item.trim()).includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

test('the group is one track without the browser frame', () => {
  const root = declarations('.keanu-segmented-control');
  assert.equal(root['display'], 'inline-flex');
  assert.equal(root['border'], 'var(--keanu-segment-frame, 1px solid var(--keanu-color-border-control))');
  assert.equal(root['background-color'], 'var(--keanu-segment-track, var(--keanu-color-surface-subtle))');
  assert.equal(root['min-width'], '0');
  assert.equal(declarations('.keanu-segmented-control[data-fill]')['display'], 'flex');
  // Positioned, so the hidden legend never stretches the page; only a shown legend is laid out as a caption.
  assert.equal(root['position'], 'relative');
  assert.deepEqual(declarations('.keanu-segmented-control-legend'), {});
  assert.equal(declarations('.keanu-segmented-control[data-show-label] .keanu-segmented-control-legend')['inline-size'], '100%');
});

test('each segment is a 44 px target, and the chosen one is lifted on the surface', () => {
  const option = declarations('.keanu-segmented-control-option');
  assert.equal(option['min-height'], 'var(--keanu-target-size)');
  assert.equal(option['min-width'], 'var(--keanu-target-size)');
  assert.equal(option['padding'], '0 var(--keanu-segment-padding, var(--keanu-space-3))');
  const chosen = declarations('.keanu-segmented-control-option:has(> .keanu-segmented-control-input:checked)');
  assert.equal(chosen['color'], 'var(--keanu-selection-ink, var(--keanu-color-text))');
  assert.equal(chosen['background-color'], 'var(--keanu-segment-current-fill, var(--keanu-color-surface))');
  assert.equal(chosen['box-shadow'], 'var(--keanu-segment-shadow, var(--keanu-shadow-1))');
  assert.equal(chosen['border-color'], 'var(--keanu-segment-current-edge, var(--keanu-color-border-control))');
  assert.equal(declarations('.keanu-segmented-control[data-fill] .keanu-segmented-control-option')['flex'], '1 1 0');
});

test('the radio stays for the keyboard but the segment draws it, and shows the focus ring of the set', () => {
  const input = declarations('.keanu-segmented-control-input');
  assert.equal(input['position'], 'absolute');
  assert.equal(input['opacity'], '0');
  assert.equal(declarations('.keanu-segmented-control-option:has(.keanu-segmented-control-input:focus-visible)')['outline'], '2px solid var(--keanu-color-focus)');
});

test('a disabled segment is quieter and says so to a pointer; a count reads in even figures', () => {
  const disabled = declarations('.keanu-segmented-control-option:has(> .keanu-segmented-control-input:disabled)');
  assert.equal(disabled['color'], 'var(--keanu-color-text-muted)');
  assert.equal(disabled['cursor'], 'not-allowed');
  assert.equal(declarations('.keanu-segmented-control-count')['font-variant-numeric'], 'tabular-nums');
});

test('the segmented control writes no colour of its own', () => {
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) assert.doesNotMatch(match[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, match[1]);
});
