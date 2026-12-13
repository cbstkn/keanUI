// What the tests of this package share: the stylesheet compiled as an application compiles it, its selectors and
// rules, and the custom properties of @keanui/design, read from the design's sources (no build of design is needed).
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

import { BRANDS, brandTokens, defineBrand, STYLES } from '../../../../design/src/index.ts';

export const FOLDER = fileURLToPath(new URL('..', import.meta.url));
export const COMPONENTS_FOLDER = new URL('../scss/components/', import.meta.url);

/** Sass as an application compiles it, comments left out. */
export const compile = (source: string): string => compileString(source, { loadPaths: [FOLDER] }).css.replace(/\/\*[\s\S]*?\*\//g, '');

export const everything = (): string => compile("@use 'scss' as agent;\n@include agent.styles();\n");
export const layered = (): string => compile("@use 'scss' as agent;\n@include agent.styles($layer: 'keanu.components');\n");
export const partial = (name: string): string => compile(`@use 'scss/components/${name}';\n@include ${name}.${name}();\n`);

/** The partials on disk, by the name of their component (`_agent-thread.scss` is `agent-thread`). */
export const partialNames = (): string[] =>
  existsSync(COMPONENTS_FOLDER) ? readdirSync(COMPONENTS_FOLDER).map((file) => file.replace(/^_|\.scss$/g, '')) : [];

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

export interface Rule {
  readonly selectors: readonly string[];
  readonly body: string;
  /** Inside `@media (prefers-reduced-motion: reduce)`. */
  readonly reduced: boolean;
}

/** Every style rule, innermost first: at-rules and keyframe steps left out. */
export function rules(css: string): Rule[] {
  const found: Rule[] = [];
  const reduced: [number, number][] = [];
  for (const match of css.matchAll(/@media[^{]*prefers-reduced-motion\s*:\s*reduce[^{]*\{/g)) {
    let depth = 1;
    let end = match.index + match[0].length;
    for (; depth > 0 && end < css.length; end++) depth += css[end] === '{' ? 1 : css[end] === '}' ? -1 : 0;
    reduced.push([match.index, end]);
  }
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const prelude = (match[1] ?? '').trim();
    if (prelude.startsWith('@') || /^(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*$/.test(prelude)) continue;
    found.push({
      selectors: split(prelude),
      body: match[2] ?? '',
      reduced: reduced.some(([from, to]) => match.index >= from && match.index < to),
    });
  }
  return found;
}

export const selectorsOf = (css: string): string[] => rules(css).flatMap((rule) => [...rule.selectors]);
export const classesOf = (css: string): Set<string> =>
  new Set(selectorsOf(css).flatMap((selector) => [...selector.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((match) => match[1] ?? '')));
export const attributesOf = (css: string): Set<string> =>
  new Set(selectorsOf(css).flatMap((selector) => [...selector.matchAll(/\[([\w-]+)/g)].map((match) => match[1] ?? '')));

/** The custom properties @keanui/design defines, for every brand it ships, in every visual style. */
export const designProperties = (): Set<string> =>
  new Set(BRANDS.flatMap((brand) => STYLES.flatMap((style) =>
    brandTokens(defineBrand({ id: brand.id, name: brand.name, style }, brand)).map((token) => `--keanu-${token.name}`))));
