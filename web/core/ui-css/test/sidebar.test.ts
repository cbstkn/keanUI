// The sidebar: a column of links in sections, folded to a rail of icons from 600 px up; on a phone always the whole
// width with its labels, whatever its folded state. Every colour is a token; each link is a 44 px target.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/sidebar';\n@include sidebar.sidebar();\n", { loadPaths: [folder] }).css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The rules inside a media query whose prelude holds `query`, or outside every media query for `null`. */
function block(query: string | null): string {
  const media = /@media ([^{]+)\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g;
  if (query === null) return css.replace(media, '');
  return [...css.matchAll(media)].filter((match) => (match[1] ?? '').includes(query)).map((match) => match[2]).join('\n');
}
function declarations(selector: string, within = block(null)): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of within.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (!(match[1] ?? '').split(',').map((item) => item.trim()).includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

test('each link is a 44 px target, the current one tinted with the style’s edge', () => {
  assert.equal(declarations('.keanu-sidebar-item')['min-height'], 'var(--keanu-target-size)');
  const current = declarations('.keanu-sidebar-item[aria-current=page]');
  assert.equal(current['background-color'], 'var(--keanu-sidebar-current-fill, var(--keanu-color-surface-accent))');
  assert.equal(current.color, 'var(--keanu-sidebar-current-ink, var(--keanu-color-text))');
  assert.equal(current['box-shadow'], 'var(--keanu-sidebar-selection, inset 3px 0 0 var(--keanu-color-accent))');
  assert.equal(declarations('.keanu-sidebar-count')['font-variant-numeric'], 'tabular-nums');
});

test('folded, from 600 px up only: a rail as wide as a target, the labels and headings kept for readers', () => {
  const wide = block('min-width: 600px');
  assert.ok(wide, 'the rail rules sit in a media query from 600 px');
  assert.equal(declarations('.keanu-sidebar[data-collapsed]', wide)['inline-size'], 'calc(var(--keanu-target-size) + 2 * var(--keanu-space-2))');
  assert.equal(declarations('.keanu-sidebar[data-collapsed] .keanu-sidebar-label', wide)['clip-path'], 'inset(50%)');
  assert.equal(declarations('.keanu-sidebar[data-collapsed] .keanu-sidebar-heading', wide)['clip-path'], 'inset(50%)');
  assert.equal(declarations('.keanu-sidebar[data-collapsed] .keanu-sidebar-count', wide)['position'], 'absolute');
  assert.deepEqual(declarations('.keanu-sidebar[data-collapsed]'), {}, 'no folded rule outside the media query');
});

test('the sidebar is positioned, so that the words its rail hides never stretch the page', () => {
  assert.equal(declarations('.keanu-sidebar')['position'], 'relative');
});

test('on a phone the whole width, and no toggle', () => {
  const phone = block('max-width: 599.98px');
  assert.equal(declarations('.keanu-sidebar', phone)['inline-size'], '100%');
  assert.equal(declarations('.keanu-sidebar-toggle', phone)['display'], 'none');
});

test('the sidebar writes no colour of its own', () => {
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) assert.doesNotMatch(match[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, match[1]);
});

test('the sidebar only frosts over its solid fallback when blur and transparency are available', () => {
  const sidebar = declarations('.keanu-sidebar');
  assert.equal(sidebar['background-color'], 'var(--keanu-sidebar-solid, transparent)');
  assert.equal(sidebar['backdrop-filter'], undefined);
  const supported = block('prefers-reduced-transparency: no-preference');
  const glass = declarations('.keanu-sidebar', supported);
  assert.equal(glass['background-color'], 'var(--keanu-sidebar-glass, var(--keanu-sidebar-solid, transparent))');
  assert.equal(glass['backdrop-filter'], 'var(--keanu-sidebar-blur, none)');
});

test('the navigation keeps a visible current item in forced colours and separates adjacent groups', () => {
  const highContrast = block('forced-colors: active');
  assert.match(declarations('.keanu-sidebar-item[aria-current=page]', highContrast)['outline'] ?? '', /Highlight/i);
  assert.match(declarations('.keanu-sidebar-section + .keanu-sidebar-section')['border-block-start'] ?? '', /--keanu-color-border/);
  assert.equal(declarations('.keanu-sidebar-item .keanu-icon')['flex-shrink'], '0');
});
