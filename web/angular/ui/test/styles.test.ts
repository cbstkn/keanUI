// What a brand changes reaches every component: colours, radius, type and spacing come
// from the custom properties of @keanui/design, never from a value written here.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { defineBrand, resolveTheme, STYLES } from '@keanui/design';
import { compileString } from 'sass';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
/** The styles @keanui/ui ships are those of @keanui/ui-css, copied into dist/scss by the build. */
const styles = here('../node_modules/@keanui/ui-css');
const require = createRequire(import.meta.url);
/** The token names of @keanui/design, from its built JSON form of the default brand. */
const design: { light: Record<string, string> } = require('@keanui/design/json/default.json');

/** The global styles, as an application includes them. */
const global = compileString("@use 'scss' as ui;\n@include ui.styles();\n", { loadPaths: [styles] }).css;
/** The Sass sources: the mixins an application includes in its own styles too, and each component's partial. */
const sass = readdirSync(`${styles}/scss`, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.scss'))
  .map((file) => readFileSync(`${styles}/scss/${file}`, 'utf8'))
  .join('\n');
/** The components of the adapter, whose visual styles are shared through @keanui/ui-css. */
const components = readdirSync(here('../src'), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts') && !file.startsWith('testing'))
  .map((file) => ({ file, text: readFileSync(here(`../src/${file}`), 'utf8') }));
/** The styles of a component, compiled from its partial in @keanui/ui-css. */
const component = (name: string): string =>
  compileString(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`, { loadPaths: [styles] }).css;

const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|lab|lch)\(|(?<![\w-])(?:white|black)(?![\w-])/i;

test('the global styles compile and draw every colour from a token', () => {
  assert.ok(global.includes('.keanu-button'));
  assert.equal(global.match(COLOUR)?.[0], undefined);
  assert.equal(sass.match(COLOUR)?.[0], undefined);
});

test('Angular styles are scoped layout rules and leave visual design to @keanui/ui-css', () => {
  for (const { file, text } of components) {
    assert.doesNotMatch(text, /\bstyles\s*:|\bstyleUrls\s*:/, file);
    if (text.includes('styleUrl:')) {
      const css = readFileSync(here(`../src/${file.replace(/\.ts$/, '.scss')}`), 'utf8');
      assert.doesNotMatch(css, COLOUR, file);
      assert.doesNotMatch(css, /::ng-deep|@include|!important|\b(?:background|color|border|font|box-shadow)\s*:/, file);
    }
    assert.doesNotMatch(text, /ViewEncapsulation/, file);
  }
});

test('every custom property read is a token of @keanui/design or one this package declares', () => {
  const everything = [global, sass].join('\n');
  const declared = new Set([...everything.matchAll(/(--keanu-[\w-]+)\s*:/g)].map((match) => match[1]));
  const tokens = new Set(Object.keys(design.light).map((name) => `--keanu-${name}`));
  // A preset can omit an effect. Each use of a preset-only token needs a classic fallback.
  const themes = STYLES.filter(style => style !== 'classic').map(style =>
    resolveTheme(defineBrand({ id: 'sample', name: 'Sample', style }), 'light'),
  );
  const effects = new Set(themes.flatMap(theme => Object.keys(theme).map(name => '--keanu-' + name)));
  for (const [, name] of everything.matchAll(/var\((--keanu-[\w-]+)\s*\)/g)) {
    assert.ok(tokens.has(name!) || declared.has(name!), name + ' needs a classic fallback');
  }
  for (const theme of themes) {
    assert.match(theme['control-height']!, /^\d+px$/);
    assert.ok(parseFloat(theme['control-height']!) >= 44);
    assert.match(theme['scrim-filter']!, /brightness\(0\.\d+\)/);
  }
  const unknown = [...new Set([...everything.matchAll(/var\((--keanu-[\w-]+)/g)].map((match) => match[1]!))].filter(
    (name) => !tokens.has(name) && !effects.has(name) && !declared.has(name),
  );
  assert.deepEqual(unknown, []);
});

test('a button holds what it hides for assistive technology, so a hidden label cannot make a scrolling page scroll', () => {
  // A visually hidden label is placed absolutely: without a positioned ancestor it is placed against the page, and
  // at the bottom of a region that scrolls inside a shell it makes the whole document scroll.
  const buttons = global.match(/\.keanu-button,\n\.keanu-icon-button,\n\.keanu-link-button \{[^}]*\}/)?.[0] ?? '';
  assert.match(buttons, /position: relative;/);
});

test('a support code and the name of the size list of the pager wrap where a phone has no room, at twice the text size', () => {
  // Found by the gallery's reflow guard: at 320 px with the text at twice its size, a whole support code and
  // "Results per page" kept on one line pushed the page 74 and 3 px sideways (WCAG 1.4.4 and 1.4.10).
  const code = component('support-code').match(/\.keanu-support-code-value \{[^}]*\}/)?.[0] ?? '';
  assert.doesNotMatch(code, /white-space: nowrap/);
  assert.match(code, /overflow-wrap: anywhere;/);
  assert.match(component('pager'), /\.keanu-pager-label > \.keanu-pager-name \{[^}]*white-space: normal;/);
});

test('the content of a sheet keeps its natural height and packs at the start, however tall the sheet', () => {
  // Found by looking at the gallery: in the full-height side sheet, the content grows to fill the pane, and a form
  // laid out as a grid shared the free height among its rows, so each field was drawn a hundred pixels tall.
  const content = global.match(/\.keanu-dialog-content \{[^}]*\}/)?.[0] ?? '';
  assert.match(content, /align-content: start;/);
});

test('an icon-only button stays a 44 px square, and a tooltip is drawn in the colours of the text, inverted', () => {
  const only = global.match(/\.keanu-button\.keanu-button-icon-only \{[^}]*\}/)?.[0] ?? '';
  assert.match(only, /padding: 0;/);
  const tooltip = global.match(/\.keanu-tooltip \{[^}]*\}/)?.[0] ?? '';
  assert.match(tooltip, /background: var\(--keanu-color-text\);/);
  assert.match(tooltip, /color: var\(--keanu-color-surface\);/);
});

test('a link drawn as a button of the set (a[keanuButton]) is not underlined', () => {
  assert.match(component('button'), /\.keanu-button-host \{[^}]*text-decoration: none;/);
  const button = components.find((item) => item.file === 'button/button.ts')?.text ?? '';
  assert.match(button, /class: 'keanu-button keanu-button-host'/);
});
