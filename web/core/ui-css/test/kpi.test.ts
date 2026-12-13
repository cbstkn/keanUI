// The KPI tile: a figure, its change and a drawing of its trend. Every colour is a token, so each style of the set
// draws it its own way; the change takes the colour roles of the status chip's tones; the drawing never moves.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const compile = (source: string) =>
  compileString(source, { loadPaths: [folder] })
    .css.replace(/\/\*[\s\S]*?\*\//g, '')
    // The rules of forced colours use the browser's system colours instead: left out here.
    .replace(/@media \(forced-colors: active\)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
const css = compile("@use 'scss/components/kpi';\n@include kpi.kpi();\n");
const grid = compile("@use 'scss/layout';\n.grid { @include layout.tile-grid(); }\n");

function declarations(selector: string, source = css): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of source.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (!(match[1] ?? '').split(',').map((item) => item.trim()).includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

test('the tile is a positioned grid on the surface, which a narrow column never overflows', () => {
  const root = declarations('.keanu-kpi');
  assert.equal(root['display'], 'grid');
  assert.equal(root['position'], 'relative');
  assert.equal(root['min-width'], '0');
  assert.equal(root['background-color'], 'var(--keanu-color-surface)');
  assert.equal(root['border'], '1px solid var(--keanu-color-border)');
});

test('the figure reads in even digits and wraps rather than being cut', () => {
  const value = declarations('.keanu-kpi-value');
  assert.equal(value['font-variant-numeric'], 'tabular-nums');
  assert.equal(value['overflow-wrap'], 'anywhere');
  assert.equal(value['margin'], '0');
  assert.equal(declarations('.keanu-kpi-change')['font-variant-numeric'], 'tabular-nums');
});

test('the change takes the colour roles of the status tones; the words and the sign say it without them', () => {
  assert.equal(declarations('.keanu-kpi-delta')['color'], 'var(--keanu-color-text-muted)');
  assert.equal(declarations('.keanu-kpi-change')['color'], 'var(--keanu-kpi-ink)');
  assert.equal(declarations(".keanu-kpi-delta[data-tone=positive]")['--keanu-kpi-ink'], 'var(--keanu-color-success)');
  assert.equal(declarations(".keanu-kpi-delta[data-tone=critical]")['--keanu-kpi-ink'], 'var(--keanu-color-danger)');
  assert.equal(declarations(".keanu-kpi-delta[data-tone=neutral]")['--keanu-kpi-ink'], 'var(--keanu-color-text-muted)');
});

test('the drawing is one stroke of the accent, as thick at any width, with no fill and no motion', () => {
  const svg = declarations('.keanu-kpi-sparkline');
  assert.equal(svg['color'], 'var(--keanu-color-accent)');
  assert.equal(svg['inline-size'], '100%');
  assert.equal(svg['block-size'], 'auto');
  const path = declarations('.keanu-kpi-sparkline path');
  assert.equal(path['fill'], 'none');
  assert.equal(path['stroke'], 'currentColor');
  assert.equal(path['vector-effect'], 'non-scaling-stroke');
  assert.doesNotMatch(css, /animation|transition|gradient/);
});

test('a grid of tiles: one column on a phone, as many as fit on a wider screen', () => {
  const tiles = declarations('.grid', grid);
  assert.equal(tiles['display'], 'grid');
  assert.equal(tiles['grid-template-columns'], 'repeat(auto-fill, minmax(min(100%, 14rem), 1fr))');
});

test('the KPI tile writes no colour of its own', () => {
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) assert.doesNotMatch(match[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, match[1]);
});
