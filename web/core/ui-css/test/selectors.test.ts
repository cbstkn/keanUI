// The stylesheet of every framework: it names our classes and state attributes only, so an adapter's primitive can
// change its own attributes without touching a style, and the white-label rename has one token to follow.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const compile = (source: string): string => compileString(source, { loadPaths: [folder] }).css;
const all = compile("@use 'scss' as ui;\n@include ui.styles();\n");
const layered = compile("@use 'scss' as ui;\n@include ui.styles($layered: true);\n");
const COMPONENTS = readdirSync(new URL('../scss/components', import.meta.url)).map((file) => file.replace(/^_|\.scss$/g, ''));

/** A selector list split at its top-level commas, never inside `:is()` or `:not()`. */
function split(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of list) {
    if (character === '(') depth++;
    if (character === ')') depth--;
    if (character === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += character;
  }
  return [...parts, current.trim()];
}

/** The selectors of every style rule: at-rules and keyframe steps left out. */
function selectors(css: string): string[] {
  const found: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of text.matchAll(/([^{};]+)\{/g)) {
    const prelude = (match[1] ?? '').trim();
    if (prelude.startsWith('@') || /^(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*$/.test(prelude)) continue;
    found.push(...split(prelude));
  }
  return found;
}

test('no selector names a framework: no ng-, cdk-, mat- or Base UI attribute, no Angular encapsulation', () => {
  const all_ = selectors(all);
  assert.ok(all_.length > 250, `only ${all_.length} selectors`);
  const framework = all_.filter((selector) => /(^|[\s.[#:(>+~])(ng-|cdk-|mat-|_ng)|\[data-(open|closed|state|highlighted|disabled|checked|selected)\b|\[keanu[A-Z]/.test(selector));
  assert.deepEqual(framework, []);
});

test('every class is one of the set, and every attribute is ARIA, a data attribute or hidden (the manifest names each)', () => {
  const classes = new Set(selectors(all).flatMap((selector) => [...selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((match) => match[1])));
  assert.deepEqual([...classes].filter((name) => !name?.startsWith('keanu-')), []);
  const attributes = new Set(selectors(all).flatMap((selector) => [...selector.matchAll(/\[([\w-]+)/g)].map((match) => match[1] ?? '')));
  const others = [...attributes].filter((name) => !name.startsWith('aria-') && !name.startsWith('data-') && name !== 'hidden');
  assert.deepEqual(others, []);
});

test('each component has its partial, with rules of its own classes', () => {
  assert.ok(COMPONENTS.length >= 16);
  for (const name of COMPONENTS) {
    const css = compile(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`);
    assert.ok(selectors(css).length > 0, name);
    assert.ok(selectors(css).every((selector) => /\.keanu-/.test(selector)), name);
  }
});

/** The text of the blocks of a cascade layer, or (`null`) the text outside every layer block. */
function layer(css: string, name: string | null): string {
  let inside = '';
  let outside = '';
  let at = 0;
  for (const match of css.matchAll(/@layer ([\w.]+) \{/g)) {
    if (match.index < at) continue;
    let depth = 1;
    let end = match.index + match[0].length;
    for (; depth > 0; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    outside += css.slice(at, match.index);
    if (match[1] === name) inside += css.slice(match.index + match[0].length, end - 1);
    at = end;
  }
  return name === null ? outside + css.slice(at) : inside;
}

test('the rules are unlayered by default', () => {
  assert.doesNotMatch(all, /@layer/);
});

test('layered, they follow the order of the three layers: the components, then the utilities', () => {
  assert.match(layered, /^@layer keanu\.base, keanu\.components, keanu\.utilities;/);
  const components = selectors(layer(layered, 'keanu.components'));
  const utilities = selectors(layer(layered, 'keanu.utilities'));
  assert.ok(components.some((selector) => selector.startsWith('.keanu-notice')));
  assert.ok(utilities.length > 0);
  assert.deepEqual(utilities, selectors(compile("@use 'scss/layout';\n@include layout.utilities();\n")));
  assert.equal(selectors(layer(layered, 'keanu.base')).length, 0, 'the base layer is the design\'s');
  assert.equal(selectors(layered).length, selectors(all).length);
});

test('layered, the overlay rules stay unlayered: a framework overlay styles its pane and backdrop unlayered too', () => {
  const overlays = selectors(layer(layered, null));
  const OVERLAY = /keanu-(sheet|backdrop|dialog|side-sheet|bottom-sheet|tooltip)/;
  assert.ok(overlays.some((selector) => selector.includes('.keanu-sheet.keanu-sheet-closing')));
  assert.ok(overlays.some((selector) => selector.includes('.keanu-backdrop-closing')));
  assert.deepEqual(overlays.filter((selector) => !OVERLAY.test(selector) && selector !== ':root'), []);
  assert.deepEqual(selectors(layer(layered, 'keanu.components')).filter((selector) => OVERLAY.test(selector)), []);
});

test('every value is a custom property of the set or a plain length: no colour is written here', () => {
  const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|lab|lch)\(|(?<![\w-])(?:white|black)(?![\w-])/i;
  assert.equal(all.match(COLOUR)?.[0], undefined);
});
