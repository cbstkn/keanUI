// The command palette: a field over a list of commands, in a dialog of the set. Every colour is a token; each command
// is a 44 px target; the active command is marked without the colour alone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/command-palette';\n@include command-palette.command-palette();\n", { loadPaths: [folder] })
  .css.replace(/\/\*[\s\S]*?\*\//g, '')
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

test('the list scrolls inside the palette, never the page, under its field', () => {
  const list = declarations('.keanu-command-palette-list');
  assert.equal(list['overflow-y'], 'auto');
  assert.equal(list['overscroll-behavior'], 'contain');
  assert.match(list['max-height'] ?? '', /min\(/);
});

test('each command is a 44 px target; the active one is tinted and edged, a disabled one quieter', () => {
  const option = declarations('.keanu-command-palette-option');
  assert.equal(option['min-height'], 'var(--keanu-target-size)');
  assert.equal(option['cursor'], 'pointer');
  const active = declarations(".keanu-command-palette-option[aria-selected=true]");
  assert.equal(active['background-color'], 'var(--keanu-command-fill, var(--keanu-color-surface-accent))');
  assert.equal(active['box-shadow'], 'var(--keanu-command-mark, inset 3px 0 0 var(--keanu-color-accent))');
  const disabled = declarations(".keanu-command-palette-option[aria-disabled=true]");
  assert.equal(disabled['color'], 'var(--keanu-color-text-muted)');
  assert.equal(disabled['cursor'], 'not-allowed');
});

test('a hint reads quietly at the end of its row, a heading names its group', () => {
  const hint = declarations('.keanu-command-palette-hint');
  assert.equal(hint['margin-inline-start'], 'auto');
  assert.equal(hint['color'], 'var(--keanu-color-text-muted)');
  assert.equal(declarations('.keanu-command-palette-heading')['font-weight'], 'var(--keanu-font-weight-medium)');
});

test('the palette writes no colour of its own', () => {
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) assert.doesNotMatch(match[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, match[1]);
});
