// The layout of a page and its fields: a page header whose title never breaks into syllables, a pager whose page
// field fits a phone at any text size, the field styles a project's forms share, the widths of page content, the
// scroll buttons of a row for a mouse, and a progress bar drawn the same in every engine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
/** The styles @keanui/ui ships are those of @keanui/ui-css, copied into dist/scss by the build. */
const styles = here('../node_modules/@keanui/ui-css');
const compile = (source: string): string => compileString(`@use 'scss' as ui;\n${source}\n`, { loadPaths: [styles] }).css;
/** The global styles, as an application includes them. */
const global = compile('@include ui.styles();');
/** The styles of a component, compiled from its partial in @keanui/ui-css (`layout/page-header.ts` → `page-header`). */
const component = (file: string): string => {
  const name = file.replace(/^.*\//, '').replace(/\.ts$/, '');
  return compileString(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`, { loadPaths: [styles] }).css;
};
/** The declarations of the first rule whose selector is exactly this one. */
const rule = (css: string, selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?:^|[{}/])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
};
/** What a style sheet holds inside its `@media` blocks with this condition, one after the other. */
const media = (css: string, condition: string): string => {
  let found = '';
  for (let start = css.indexOf(`@media ${condition}`); start >= 0; start = css.indexOf(`@media ${condition}`, start + 1)) {
    let depth = 0;
    for (let end = css.indexOf('{', start); end < css.length; end++) {
      if (css[end] === '{') depth++;
      else if (css[end] === '}' && --depth === 0) {
        found += css.slice(start, end + 1) + '\n';
        break;
      }
    }
  }
  return found;
};

test('a page header wraps its actions under the title before the title has less than 8em of its line', () => {
  // At 320 px a title beside two worded actions was 28 px wide and broke into syllables (overflow-wrap: anywhere).
  const styles = component('layout/page-header.ts');
  assert.match(rule(styles, '.keanu-page-header .keanu-page-header-row'), /display: flex;/);
  assert.match(rule(styles, '.keanu-page-header .keanu-page-header-row'), /flex-wrap: wrap;/);
  assert.match(rule(styles, '.keanu-page-header .keanu-page-header-heading'), /flex: 1 1 8em;/);
  assert.match(rule(styles, '.keanu-page-header .keanu-page-header-title'), /overflow-wrap: break-word;/);
  assert.doesNotMatch(styles, /overflow-wrap: anywhere/);
});

test('a page header keeps its context and description on a phone where the page asks', () => {
  const phone = media(component('layout/page-header.ts'), '(max-width: 599.98px)');
  assert.match(phone, /\.keanu-page-header:not\(\[data-phone-details\]\) \.keanu-page-header-context/);
});

test('the page field of the pager shrinks with its row instead of pushing the page sideways', () => {
  // At 320 px with the root text at twice its size, a field 5.5rem wide pushed the page 32 px sideways.
  const styles = component('pagination/pager.ts');
  assert.doesNotMatch(styles, /width: \d+(\.\d+)?rem;/);
  const input = rule(styles, '.keanu-pager input.keanu-pager-field');
  assert.match(input, /width: auto;/);
  assert.match(input, /flex: 0 1 5\.5rem;/);
  assert.match(input, /min-width: 3\.5ch;/);
  assert.match(rule(styles, '.keanu-pager .keanu-pager-label,\n.keanu-pager .keanu-pager-jump,\n.keanu-pager .keanu-pager-turn'), /min-width: 0;/);
});

test('the lists and field of the pager take at least the root text size on a touch screen, and show their edge on a phone', () => {
  const styles = component('pagination/pager.ts');
  assert.match(media(styles, '(pointer: coarse)'), /\.keanu-pager \.keanu-pager-field \{\s*font-size: max\(1rem, 1em\);/);
  // On a phone the lists lost their boxes and read as plain text: a bottom edge in the colour of a control's edge.
  const phone = media(styles, '(max-width: 599.98px)');
  assert.match(rule(phone, '.keanu-pager select.keanu-pager-field'), /border-block-end-color: var\(--keanu-color-border-control\);/);
});

test('the field styles: a label, its control and a hint or an error, in the colours of the tokens', () => {
  assert.match(rule(global, '.keanu-field'), /display: grid;/);
  for (const control of ['.keanu-input', '.keanu-select', '.keanu-textarea']) {
    assert.ok(global.includes(control), control);
  }
  const controls = rule(global, '.keanu-input,\n.keanu-select,\n.keanu-textarea');
  assert.match(controls, /min-height: var\(--keanu-control-height, var\(--keanu-target-size\)\);/);
  assert.match(controls, /border: 1px solid var\(--keanu-color-border-control\);/);
  assert.match(controls, /min-width: 0;/);
  assert.match(controls, /font: inherit;/);
  // A list draws its own chevron, in the colour of its text, and keeps room for it.
  const select = rule(global, '.keanu-select');
  assert.match(select, /appearance: none;/);
  assert.match(select, /background-image: linear-gradient\([^;]*currentColor/);
  assert.match(select, /text-overflow: ellipsis;/);
  // A field the reader must correct, one that cannot be used, and the focus.
  assert.match(global, /\.keanu-(input|select|textarea)\[aria-invalid=true\][^{]*\{[^}]*border-color: var\(--keanu-color-danger\);/);
  assert.match(global, /\.keanu-input:disabled[^{]*\{[^}]*cursor: not-allowed;/);
  assert.match(global, /\.keanu-input:focus-visible[^{]*\{[^}]*outline: 2px solid var\(--keanu-color-focus\);/);
  // A text area grows with what is written where the browser can.
  assert.match(global, /@supports \(field-sizing: content\) \{\s*\.keanu-textarea \{\s*field-sizing: content;/);
  // `font: inherit` would undo what base() gives every field on a touch screen.
  assert.match(media(global, '(pointer: coarse)'), /\.keanu-input,\s*\.keanu-select,\s*\.keanu-textarea \{\s*font-size: max\(1rem, 1em\);/);
  assert.match(rule(global, '.keanu-field-hint'), /color: var\(--keanu-color-text-muted\);/);
});

test('page content takes one of three widths of the tokens', () => {
  for (const width of ['narrow', 'regular', 'wide']) {
    const css = compile(`.screen { @include ui.page-content(${width}); }`);
    assert.match(rule(css, '.screen'), new RegExp(`max-inline-size: var\\(--keanu-content-${width}\\);`));
  }
  assert.match(rule(compile('.screen { @include ui.page-content(); }'), '.screen'), /max-inline-size: var\(--keanu-content-regular\);/);
  assert.match(rule(compile('.screen { @include ui.page-content(narrow, $centred: true); }'), '.screen'), /margin-inline: auto;/);
  assert.throws(() => compile('.screen { @include ui.page-content(huge); }'), /huge/);
});

test('the scroll buttons of a row are for a pointer that can rest, and only where there is more', () => {
  const outside = global.replace(/@media \(hover: hover\)\s*\{[\s\S]*?\n\}/g, '');
  assert.match(rule(outside, '.keanu-scroll-row-button'), /display: none;/);
  assert.match(media(global, '(hover: hover)'), /\.keanu-scroll-row-button:not\(\[hidden\]\)/);
  assert.match(global, /\.keanu-scroll-row-button[^{]*\{[^}]*min-width: var\(--keanu-target-size\);/);
});

test('a progress bar is drawn alike in every engine, in the colours of the tokens', () => {
  const styles = component('states/progress.ts');
  assert.match(styles, /appearance: none;/);
  assert.match(styles, /::-webkit-progress-bar \{[^}]*background-color: var\(--keanu-color-surface-subtle\);/);
  assert.match(styles, /::-webkit-progress-value \{[^}]*background-color: var\(--keanu-color-accent\);/);
  assert.match(styles, /::-moz-progress-bar \{[^}]*background-color: var\(--keanu-color-accent\);/);
});
