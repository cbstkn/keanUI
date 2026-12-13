// The states of what a reader presses: a tint under a mouse pointer that rests on it, never left behind by a tap
// (a touch screen keeps `:hover` on what was tapped last), and a pressed state for every kind of button.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
/** The styles @keanui/ui ships are those of @keanui/ui-css, copied into dist/scss by the build. */
const styles = here('../node_modules/@keanui/ui-css');

/** The global styles, as an application includes them. */
const global = compileString("@use 'scss' as ui;\n@include ui.styles();\n", { loadPaths: [styles] }).css;
/** The styles of a component, compiled from its partial in @keanui/ui-css (`layout/page-header.ts` → `page-header`). */
const component = (file: string): string => {
  const name = file.replace(/^.*\//, '').replace(/\.ts$/, '');
  return compileString(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`, { loadPaths: [styles] }).css;
};

const HOVER = /@media \(hover: hover\)\s*\{/g;

/** The blocks of a style sheet inside `@media (hover: hover)`, and what is left outside them. */
function split(css: string): { inside: string; outside: string } {
  let inside = '';
  let outside = '';
  let from = 0;
  for (const match of css.matchAll(HOVER)) {
    const start = match.index;
    if (start < from) continue;
    let depth = 0;
    let end = start + match[0].length - 1;
    for (; end < css.length; end++) {
      if (css[end] === '{') depth++;
      else if (css[end] === '}' && --depth === 0) break;
    }
    outside += css.slice(from, start);
    inside += css.slice(start, end + 1);
    from = end + 1;
  }
  return { inside, outside: outside + css.slice(from) };
}

/** The declarations of the rule with exactly this selector, or an empty string. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?:^|[}\\s])${escaped} \\{([^}]*)\\}`))?.[1] ?? '';
}

const KINDS = ['.keanu-button', '.keanu-button-primary', '.keanu-button-danger', '.keanu-icon-button', '.keanu-link-button'];

test('a tint on hover is only for a pointer that can rest, so a tap leaves none behind', () => {
  for (const [name, css] of [
    ['the global styles', global],
    ['the language menu', component('i18n/language-menu.ts')],
    ['the pager', component('pagination/pager.ts')],
  ] as const) {
    assert.doesNotMatch(split(css).outside, /:hover/, name);
  }
});

test('every kind of button has a hover and a pressed state, the pressed one deeper', () => {
  const { inside, outside } = split(global);
  for (const kind of KINDS) {
    const hover = rule(inside, `${kind}:hover:not(:disabled)`);
    const pressed = rule(outside, `${kind}:active:not(:disabled)`);
    assert.match(hover, /background: [^;]+;/, `${kind}: no hover`);
    assert.match(pressed, /background: [^;]+;/, `${kind}: no pressed state`);
    assert.notEqual(pressed.match(/background: ([^;]+);/)?.[1], hover.match(/background: ([^;]+);/)?.[1], `${kind}: pressed as hovered`);
  }
  // A destructive button changes on hover too: it was drawn the same as at rest.
  assert.notEqual(
    rule(inside, '.keanu-button-danger:hover:not(:disabled)').match(/background: ([^;]+);/)?.[1],
    'var(--keanu-color-danger)',
  );
  // Pressed wins over hovered: it comes after it, with the same weight.
  assert.ok(global.indexOf('.keanu-button:active:not(:disabled)') > global.lastIndexOf(':hover:not(:disabled)'));
});

test('the options of the language menu and the lists of the pager are pressed too', () => {
  assert.match(component('i18n/language-menu.ts'), /\.keanu-language-option:active \{[^}]*background: [^;]+;/);
  assert.match(component('pagination/pager.ts'), /select\.keanu-pager-field:active \{[^}]*background-color: [^;]+;/);
});

test('the field of the copy feedback takes at least the root text size on a touch screen, as base() gives every field', () => {
  // Its `font: inherit` would undo what base() of @keanui/design sets, and a phone zooms into a field under 16 px.
  assert.match(component('feedback/copy-feedback.ts'), /@media \(pointer: coarse\) \{\s*\.keanu-copy-feedback \.keanu-copy-feedback-input \{\s*font-size: max\(1rem, 1em\);/);
});
