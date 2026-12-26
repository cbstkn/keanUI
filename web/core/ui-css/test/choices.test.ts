// The choices of a form: a checkbox, a radio and a switch drawn on the application's own inputs, in a label that is
// the 44 px target, grouped in a fieldset. Every colour is a token, so a brand or a style changes them all at once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { compileString } from 'sass';

const folder = fileURLToPath(new URL('..', import.meta.url));
const css = compileString("@use 'scss' as ui;\n@include ui.styles();\n", { loadPaths: [folder] }).css.replace(/\/\*[\s\S]*?\*\//g, '');
/** The rules a page with forced colours uses instead, left out of `declarations`: the browser's system colours. */
const forced = /@media \(forced-colors: active\)\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g;

/** The declarations of every rule whose selector list holds `selector` exactly, merged in order. */
function declarations(selector: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const match of css.replace(forced, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const list = (match[1] ?? '').split(',').map((item) => item.trim());
    if (!list.includes(selector)) continue;
    for (const line of (match[2] ?? '').split(';')) {
      const at = line.indexOf(':');
      if (at > 0) found[line.slice(0, at).trim()] = line.slice(at + 1).trim();
    }
  }
  return found;
}

const CONTROLS = ['.keanu-checkbox', '.keanu-radio', '.keanu-switch'];

test('the label of a choice is the target: at least 44 px high and wide, its control beside its words', () => {
  const label = declarations('.keanu-choice');
  assert.equal(label['min-height'], 'var(--keanu-target-size)');
  assert.equal(label['min-width'], 'var(--keanu-target-size)');
  assert.equal(label['display'], 'flex');
});

test('each control is drawn by the set, not the browser, with an edge the reader can see', () => {
  for (const control of CONTROLS) {
    const rule = declarations(control);
    assert.equal(rule['appearance'], 'none', control);
    assert.match(rule['border'] ?? '', /var\(--keanu-color-border-control\)/, control);
    assert.equal(rule['background-color'], 'var(--keanu-color-surface)', control);
  }
});

test('a chosen control takes the accent, and its mark the colour on the accent', () => {
  for (const control of CONTROLS) {
    const rule = declarations(`${control}:checked`);
    assert.equal(rule['border-color'], 'var(--keanu-color-accent)', control);
  }
  assert.equal(declarations('.keanu-checkbox:checked')['background-color'], 'var(--keanu-color-accent)');
  assert.equal(declarations('.keanu-switch:checked')['background-color'], 'var(--keanu-color-accent)');
  assert.equal(declarations('.keanu-checkbox::before')['background-color'], 'var(--keanu-color-on-accent)');
  assert.equal(declarations('.keanu-switch:checked::before')['background-color'], 'var(--keanu-color-on-accent)');
  assert.equal(declarations('.keanu-radio::before')['background-color'], 'var(--keanu-color-accent)');
});

test('a mixed checkbox shows a bar, not a tick', () => {
  assert.equal(declarations('.keanu-checkbox:indeterminate')['background-color'], 'var(--keanu-color-accent)');
  assert.ok(declarations('.keanu-checkbox:indeterminate::before')['clip-path']);
});

test('each control shows the focus ring of the set, and a disabled one is quieter and says so to a pointer', () => {
  for (const control of CONTROLS) {
    assert.equal(declarations(`${control}:focus-visible`)['outline'], '2px solid var(--keanu-color-focus)', control);
    assert.equal(declarations(`${control}:disabled`)['cursor'], 'not-allowed', control);
  }
  assert.equal(declarations('.keanu-choice:has(:disabled)')['color'], 'var(--keanu-color-text-muted)');
});

test('the switch moves its thumb to the end of the line, the other way in a right-to-left page', () => {
  // The track is 2.75em long and the thumb's room 1.5em: it travels the difference.
  assert.equal(declarations('.keanu-switch:checked::before')['translate'], '1.25em');
  assert.equal(declarations('.keanu-switch:checked:dir(rtl)::before')['translate'], '-1.25em');
});

test('a group of choices is a fieldset without the browser frame, its legend a label', () => {
  const group = declarations('.keanu-choices');
  assert.equal(group['border'], '0');
  assert.equal(group['padding'], '0');
  assert.equal(group['min-width'], '0');
  assert.equal(declarations('.keanu-choices-legend')['font-weight'], 'var(--keanu-font-weight-medium)');
});

test('the choices write no colour of their own: every colour is a token', () => {
  const rules = [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter((match) => /\.keanu-(choice|checkbox|radio|switch)/.test(match[1] ?? ''));
  assert.ok(rules.length > 10, `only ${rules.length} rules`);
  for (const rule of rules) assert.doesNotMatch(rule[2] ?? '', /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i, rule[1]);
});

test('an enabled checked choice marks the row in a group and leaves standalone choices alone', () => {
  const grouped = '.keanu-choices > .keanu-choice';
  const selected = declarations(grouped + ':has(> :checked:enabled)');
  assert.equal(selected['box-shadow'], 'var(--keanu-selection-shadow, none)');
  assert.equal(selected['background-color'], 'var(--keanu-choice-fill, transparent)');
  assert.equal(declarations(grouped + ' + .keanu-choice')['border-block-start'], 'var(--keanu-choice-divider, none)');
  assert.equal(declarations('.keanu-choice')['inline-size'], 'fit-content');
});

test('field hints use the measured muted colour at full opacity on both types of text input', () => {
  for (const selector of ['.keanu-input::placeholder', '.keanu-textarea::placeholder']) {
    const hint = declarations(selector);
    assert.equal(hint['color'], 'var(--keanu-color-text-muted)', selector);
    assert.equal(hint['opacity'], '1', selector);
  }
});
