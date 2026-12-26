// The stylesheet against the component manifest of @keanui/ui-core: every class it styles is a part, a state class or a
// look of a component (a partial may also style the buttons and the roots of the components it holds), or a class
// all components share; every one of those has a rule (but the parts the manifest leaves unstyled); every attribute
// it reads is ARIA, an option's or a state's; and every component token the manifest lists is declared.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { type ComponentManifest, MANIFEST, partClass, SHARED_CLASSES } from '@keanui/ui-core/manifest';
import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const compile = (source: string): string => compileString(source, { loadPaths: [folder] }).css.replace(/\/\*[\s\S]*?\*\//g, '');
const partial = (name: string): string => compile(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`);
const all = compile("@use 'scss' as ui;\n@include ui.styles();\n");

/** The selectors of a stylesheet's style rules, at-rules left out. */
const preludes = (css: string): string[] => [...css.matchAll(/([^{};]+)\{/g)].map((match) => match[1] ?? '').filter((prelude) => !prelude.trim().startsWith('@'));
const classesOf = (css: string): Set<string> => new Set(preludes(css).flatMap((prelude) => [...prelude.matchAll(/\.(keanu-[\w-]+)/g)].map((match) => match[1] ?? '')));
const attributesOf = (css: string): Set<string> => new Set(preludes(css).flatMap((prelude) => [...prelude.matchAll(/\[([\w-]+)/g)].map((match) => match[1] ?? '')));

/** The classes of a component: its parts, the classes of its states and its looks. */
const classes = (entry: ComponentManifest): string[] => [
  ...entry.parts.map((part) => partClass(entry, part)),
  ...Object.keys(entry.stateClasses ?? {}),
  ...Object.values(entry.modifiers ?? {}),
];
const SHARED = Object.keys(SHARED_CLASSES);
/** The classes of the buttons, which every component may hold and place. */
const BUTTONS = MANIFEST.filter((entry) => entry.name === 'button').flatMap(classes);

test('every class a partial styles is a class of its component, or shared', () => {
  for (const entry of MANIFEST) {
    if (!existsSync(new URL(`../scss/components/_${entry.name}.scss`, import.meta.url))) continue;
    const held = (entry.holds ?? []).map((name) => MANIFEST.find((item) => item.name === name)).flatMap((item) => (item ? [partClass(item, 'root')] : []));
    const known = new Set([...classes(entry), ...held, ...BUTTONS, ...SHARED]);
    assert.deepEqual([...classesOf(partial(entry.name))].filter((name) => !known.has(name)), [], entry.name);
  }
});

test('every class the stylesheet styles is in the manifest, and every class of the manifest is styled', () => {
  const known = new Set([...MANIFEST.flatMap(classes), ...SHARED]);
  const styled = classesOf(all);
  assert.deepEqual([...styled].filter((name) => !known.has(name)), []);
  const unstyled = new Set(MANIFEST.flatMap((entry) => (entry.unstyled ?? []).map((part) => partClass(entry, part))));
  assert.deepEqual([...known].filter((name) => !styled.has(name) && !unstyled.has(name)), []);
  assert.deepEqual([...unstyled].filter((name) => styled.has(name)), [], 'a part marked unstyled has a rule');
});

test('every attribute the stylesheet reads is ARIA, or an option or a state of the manifest, and each of those is read', () => {
  const options = MANIFEST.flatMap((entry) => Object.values(entry.options).flatMap((option) => (option.attribute ? [option.attribute] : [])));
  const states = MANIFEST.flatMap((entry) => Object.keys(entry.stateAttributes ?? {}));
  const read = attributesOf(all);
  assert.deepEqual([...read].filter((name) => !name.startsWith('aria-') && !options.includes(name) && !states.includes(name)), []);
  // data-flag names the flag the adapter draws and data-live says that the light drifts in, which the drawing does;
  // every other attribute changes a rule.
  assert.deepEqual([...new Set([...options, ...states])].filter((name) => !read.has(name)).sort(), ['data-flag', 'data-live']);
});

test("every component token of the manifest is declared in its component's partial", () => {
  for (const entry of MANIFEST) {
    if (!entry.tokens.length) continue;
    const css = entry.name === 'messages' ? all : partial(entry.name);
    for (const token of entry.tokens) assert.match(css, new RegExp(`${token}\\s*:`), `${entry.name}: ${token}`);
  }
});

test('a shared workspace places the real sidebar and page header in both adapters', () => {
  assert.ok(SHARED_CLASSES['keanu-workspace']);
  assert.ok(all.includes('.keanu-workspace-menu > summary .keanu-icon-host:last-child'));
  assert.ok(all.includes('.keanu-records > li > .keanu-icon-host'));
  assert.ok(all.includes('.keanu-workspace > :is(keanu-sidebar, div) > .keanu-sidebar'));
  assert.ok(SHARED_CLASSES['keanu-workspace-body']);
  assert.match(all, /\.keanu-workspace > \.keanu-sidebar/);
  assert.match(all, /\.keanu-workspace-body > \.keanu-page-header/);
  assert.match(all, /var\(--keanu-sidebar-current-fill,/);
  assert.match(all, /var\(--keanu-workspace-shadow,/);
});

test('a status chip can wrap a long label inside its column, including an unbroken reference', () => {
  const chip = /\.keanu-status-chip \{([^}]+)\}/.exec(partial('status-chip'))?.[1] ?? '';
  assert.match(chip, /max-inline-size: var\(--keanu-chip-limit, 100%\)/);
  assert.match(chip, /white-space: var\(--keanu-chip-wrap, normal\)/);
  assert.match(chip, /overflow-wrap: anywhere/);
});

test('long identifiers can wrap in actions, field labels, validation feedback and empty states', () => {
  for (const name of ['button', 'field', 'field-error', 'choice', 'choices-legend', 'empty-state']) {
    const body = new RegExp('\n\\.keanu-' + name + ' \\{([^}]+)\\}').exec(all)?.[1] ?? '';
    assert.match(body, /overflow-wrap: anywhere/, name);
  }
});

test('an optional phone menu and record rows are shared by both adapters', () => {
  for (const name of ['keanu-workspace-menu', 'keanu-records', 'keanu-record-cover']) {
    assert.ok(Object.hasOwn(SHARED_CLASSES, name));
  }
  assert.match(all, /\.keanu-workspace-menu > summary/);
  assert.match(all, /var\(--keanu-record-ratio,/);
});

test('presets adapt press shape, record spacing and typography through shared CSS', () => {
  for (const token of ['press-radius', 'record-pad', 'record-font', 'record-glass', 'record-gap', 'context-tracking']) {
    assert.ok(all.includes(`var(--keanu-${token},`), token);
  }
  assert.doesNotMatch(all, /\[data-keanu-style/);
});
