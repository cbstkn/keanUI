// The table: a sortable table on a wide column, a list of cards on a narrow one (a container query on the table's
// own width, so it holds in a side sheet too). Every colour is a token; the chosen rows read their checkbox.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss/components/table';\n@include table.table();\n", { loadPaths: [folder] }).css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The rules inside the container query for a narrow table. */
const container = /@container \(max-width: 599\.98px\)\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/;
const narrow = container.exec(css)?.[1] ?? '';
/** The rules of a wide table: the sheet without its container query. */
const wide = css.replace(container, '');

/** The declarations of the rules whose selector list holds `selector`, inside `block` (the wide rules by default). */
function declarations(selector: string, block = wide): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of block.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (!(match[1] ?? '').split(',').map((item) => item.trim()).includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

test('the table measures its own width: the grid on a wide column, the cards and the sort list on a narrow one', () => {
  assert.equal(declarations('.keanu-table')['container-type'], 'inline-size');
  assert.equal(declarations('.keanu-table-cards')['display'], 'none');
  assert.equal(declarations('.keanu-table-sorting')['display'], 'none');
  assert.ok(narrow, 'a container query below 600 px');
  assert.equal(declarations('.keanu-table-scroll', narrow)['display'], 'none');
  assert.equal(declarations('.keanu-table-cards', narrow)['display'], 'grid');
  assert.equal(declarations('.keanu-table-sorting', narrow)['display'], 'flex');
});

test('the grid scrolls sideways inside its region only, with the ring of the set, and keeps its header in view', () => {
  assert.equal(declarations('.keanu-table-scroll')['overflow-x'], 'auto');
  assert.equal(declarations('.keanu-table-scroll:focus-visible')['outline'], '2px solid var(--keanu-color-focus)');
  const header = declarations('.keanu-table-header');
  assert.equal(header['position'], 'sticky');
  assert.equal(header['background-color'], 'var(--keanu-table-head-fill, var(--keanu-color-surface-subtle))');
});

test('a status and a figure stay on one line in the grid, which scrolls before a word breaks', () => {
  assert.equal(declarations('.keanu-table-cell')['--keanu-chip-wrap'], 'nowrap');
  assert.equal(declarations('.keanu-table-cell[data-format=number]')['white-space'], 'nowrap');
});

test('a sort button is a 44 px target that shows the ring of the set', () => {
  const sort = declarations('.keanu-table-sort');
  assert.equal(sort['min-height'], 'var(--keanu-target-size)');
  assert.equal(declarations('.keanu-table-sort:focus-visible')['outline'], '2px solid var(--keanu-color-focus)');
  assert.equal(declarations('.keanu-table-sort:focus-visible')['outline-offset'], '-2px', 'inside: the scroll region would cut it');
  assert.equal(declarations('.keanu-table')['position'], 'relative', 'the hidden caption never stretches the page');
});

test('a chosen row or card is tinted from its checkbox; figures read evenly and align at the end', () => {
  assert.equal(declarations('.keanu-table-row:has(> .keanu-table-select :checked)')['background-color'], 'var(--keanu-color-surface-accent)');
  assert.equal(declarations('.keanu-table-card:has(:checked)')['background-color'], 'var(--keanu-color-surface-accent)');
  assert.equal(declarations(".keanu-table-cell[data-format=number]")['font-variant-numeric'], 'tabular-nums');
  assert.equal(declarations(".keanu-table-cell[data-align=end]")['text-align'], 'end');
  assert.equal(declarations(".keanu-table-header[data-align=end]")['text-align'], 'end');
});

test('the table writes no colour of its own', () => {
  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) assert.doesNotMatch(match[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, match[1]);
});

test('selected rows and narrow cards show the same optional inset mark without moving the cells', () => {
  for (const selector of ['.keanu-table-row > .keanu-table-select:has(:checked)', '.keanu-table-card:has(:checked)']) {
    assert.equal(declarations(selector)['box-shadow'], 'var(--keanu-selection-shadow, none)', selector);
  }
});
