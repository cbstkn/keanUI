// The stylesheet of the agent set against the rules of @keanui/ui-css (ADR-0018) and against its manifest: our classes
// and state attributes only, no framework's, no colour written here, only roles of @keanui/design, 44 px targets, no
// movement under reduced motion, and every class and part meeting its twin.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AGENT_MANIFEST, partClass } from '../src/index.ts';
import { attributesOf, classesOf, designProperties, everything, layered, partial, partialNames, rules, selectorsOf } from './helpers.ts';

/** The classes of @keanui/ui and @keanui/design that an agent partial may style where it places them. */
// The status chip is the tool card's status (keanu-status-chip of @keanui/ui), wrapped in its header where it must.
const SHARED = ['keanu-button', 'keanu-icon-button', 'keanu-icon', 'keanu-visually-hidden', 'keanu-field', 'keanu-textarea', 'keanu-input', 'keanu-progress-label', 'keanu-status-chip'];
const OPTION_ATTRIBUTES = ['data-layout', 'data-icons', 'data-width', 'data-tone', 'hidden', 'open'];

const all = everything();

test('there is one partial per component of the manifest, named after it, with a mixin of the same name', () => {
  assert.deepEqual([...partialNames()].sort(), AGENT_MANIFEST.map((item) => item.name).sort());
  for (const item of AGENT_MANIFEST) assert.ok(selectorsOf(partial(item.name)).length > 0, item.name);
});

test('no selector names a framework: no ng-, cdk-, mat- or Base UI attribute, no Angular encapsulation', () => {
  const found = selectorsOf(all);
  assert.ok(found.length > 150, `only ${found.length} selectors`);
  const framework = found.filter((selector) => /(^|[\s.[#:(>+~])(ng-|cdk-|mat-|_ng)|\[data-(open|closed|state|highlighted|disabled|checked|selected)\b|\[keanu[A-Z]/.test(selector));
  assert.deepEqual(framework, []);
});

test('every class starts with keanu-agent- or is a shared class of @keanui/ui', () => {
  const classes = [...classesOf(all)];
  assert.deepEqual(classes.filter((name) => !name.startsWith('keanu-agent-') && !SHARED.includes(name)), []);
});

test('every attribute is ARIA, data-keanu-*, or one of the options of the set, hidden and open', () => {
  const others = [...attributesOf(all)].filter((name) => !name.startsWith('aria-') && !name.startsWith('data-keanu-') && !OPTION_ATTRIBUTES.includes(name));
  assert.deepEqual(others, []);
});

test('no colour is written here: no hex, no rgb, hsl, oklch, lab, lch, and no named colour but currentColor and transparent', () => {
  const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|color|color-mix|light-dark)\(|(?<![\w-])(?:white|black|red|green|blue|gray|grey|orange|yellow|purple)(?![\w-])/i;
  assert.equal(all.match(COLOUR)?.[0], undefined);
});

test('every var(--keanu-*) is a custom property of @keanui/design, or one this stylesheet declares for itself (--keanu-agent-*)', () => {
  const defined = designProperties();
  assert.ok(defined.has('--keanu-color-surface') && defined.has('--keanu-target-size'));
  const own = new Set([...all.matchAll(/(--keanu-agent-[\w-]+)\s*:/g)].map((match) => match[1] ?? ''));
  const read = [...all.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1] ?? '');
  assert.ok(read.length > 200, `only ${read.length} reads`);
  assert.deepEqual([...new Set(read)].filter((name) => !name.startsWith('--keanu-') || (!defined.has(name) && !own.has(name))), []);
  assert.deepEqual([...own].filter((name) => defined.has(name)), [], 'a local property shadows one of the design');
  assert.deepEqual([...own].filter((name) => !read.includes(name)), [], 'a local property nobody reads');
});

test('every class a partial styles is a part of its component (or shared, or the root of a component it holds)', () => {
  for (const item of AGENT_MANIFEST) {
    const own = item.parts.map((part) => partClass(item, part));
    const held = (item.holds ?? []).flatMap((name) => AGENT_MANIFEST.filter((other) => other.name === name).map((other) => partClass(other, 'root')));
    const known = new Set([...own, ...held, ...SHARED]);
    assert.deepEqual([...classesOf(partial(item.name))].filter((name) => !known.has(name)), [], item.name);
  }
});

test('every part of the manifest has its class, styled', () => {
  const styled = classesOf(all);
  const unstyled = new Set(AGENT_MANIFEST.flatMap((item) => (item.unstyled ?? []).map((part) => partClass(item, part))));
  const missing = AGENT_MANIFEST.flatMap((item) => item.parts.map((part) => partClass(item, part))).filter((name) => !styled.has(name) && !unstyled.has(name));
  assert.deepEqual(missing, []);
  assert.deepEqual([...unstyled].filter((name) => styled.has(name)), [], 'a part marked unstyled has a rule');
});

test('every attribute the stylesheet reads is an option or a state of the manifest, or ARIA the manifest names; each of them is read', () => {
  const options = AGENT_MANIFEST.flatMap((item) => Object.values(item.options).flatMap((option) => (option.attribute ? [option.attribute] : [])));
  const states = AGENT_MANIFEST.flatMap((item) => Object.keys(item.stateAttributes ?? {}));
  const read = attributesOf(all);
  const known = new Set([...options, ...states, 'hidden', 'open']);
  assert.deepEqual([...read].filter((name) => !known.has(name)), []);
  assert.deepEqual([...new Set([...options, ...states])].filter((name) => !read.has(name)), []);
});

test('each partial reads the state attributes and options of its own component only', () => {
  for (const item of AGENT_MANIFEST) {
    const own = new Set([...Object.keys(item.stateAttributes ?? {}), ...Object.values(item.options).flatMap((option) => (option.attribute ? [option.attribute] : [])), 'hidden', 'open']);
    // A held component's attributes are its own; the shared buttons read data-icons and the density.
    const held = (item.holds ?? []).flatMap((name) => AGENT_MANIFEST.filter((other) => other.name === name));
    for (const other of held) {
      for (const name of Object.keys(other.stateAttributes ?? {})) own.add(name);
      for (const option of Object.values(other.options)) if (option.attribute) own.add(option.attribute);
    }
    assert.deepEqual([...attributesOf(partial(item.name))].filter((name) => !own.has(name)), [], item.name);
  }
});

/** The parts a finger or a key reaches: each has a 44 px target in both directions. */
const CONTROLS: Readonly<Record<string, readonly string[]>> = {
  'agent-messages': ['earlier', 'latest'],
  'agent-reasoning': ['summary'],
  'agent-tool-call': ['summary', 'more'],
  'agent-citation': ['root'],
  'agent-sources': ['open'],
  'agent-actions': ['copy'],
  'agent-composer': ['field', 'attach', 'send'],
  'agent-attachments': ['remove'],
  'agent-suggestions': ['item'],
  'agent-markdown': ['link', 'code', 'table'],
};

test('every control has 44 px in both directions, through the target-size token (the roots of the checkboxes and links excepted)', () => {
  for (const [name, parts] of Object.entries(CONTROLS)) {
    const item = AGENT_MANIFEST.find((other) => other.name === name);
    assert.ok(item, name);
    const found = rules(partial(name));
    for (const part of parts) {
      const cls = `.${partClass(item, part)}`;
      const mine = found.filter((rule) => rule.selectors.some((selector) => selector === cls || selector.endsWith(` ${cls}`) || selector.endsWith(`>${cls}`)));
      const body = mine.map((rule) => rule.body).join(';');
      // A link in running text may be as high as its line (WCAG 2.5.8 exempts it); code and tables scroll in a focusable region 44 px high.
      if (name === 'agent-markdown' && part === 'link') continue;
      assert.match(body, /min-height:\s*var\(--keanu-target-size\)/, `${name} ${part} height`);
      if (['summary', 'field', 'code', 'table'].includes(part)) continue; // as wide as their line
      assert.match(body, /min-width:\s*var\(--keanu-target-size\)/, `${name} ${part} width`);
    }
  }
});

test('the shared buttons placed in a partial keep their 44 px: no rule sizes .keanu-button or .keanu-icon-button but by the target-size token', () => {
  const SIZE = /(?:^|[;\s])((?:min-|max-)?(?:height|width))\s*:\s*([^;]+)/g;
  const shrinks = rules(all).flatMap((rule) =>
    rule.selectors.some((selector) => /\.keanu-(button|icon-button)\b/.test(selector))
      ? [...rule.body.matchAll(SIZE)].filter((match) => !/^min-/.test(match[1] ?? '') || !/^var\(--keanu-target-size\)$/.test((match[2] ?? '').trim())).map((match) => `${rule.selectors.join(', ')} { ${match[0].trim()} }`)
      : [],
  );
  assert.deepEqual(shrinks, []);
});

test('reduced motion removes movement: every transform, animation and smooth scroll has an override under prefers-reduced-motion', () => {
  const all_ = rules(all);
  const moving = all_.filter((rule) => !rule.reduced && /(^|;|\s)(transform|translate|animation|animation-name)\s*:\s*(?!none)|scroll-behavior\s*:\s*smooth/.test(rule.body));
  for (const rule of moving) {
    for (const selector of rule.selectors) {
      const covered = all_.some((other) => other.reduced && other.selectors.includes(selector) && /(transform|translate|animation|animation-name)\s*:\s*none|scroll-behavior\s*:\s*auto/.test(other.body));
      assert.ok(covered, `${selector} moves and nothing stops it under reduced motion`);
    }
  }
  // Durations come from the design's tokens, which are 0 ms under reduced motion.
  for (const rule of all_) for (const match of rule.body.matchAll(/transition(?:-duration)?\s*:\s*([^;]+)/g)) {
    assert.doesNotMatch(match[1] ?? '', /\d+m?s\b/, `${rule.selectors.join(', ')}: a transition that does not read a duration token`);
  }
});

test('a streaming or pending state has no animation of its own: nothing blinks, nothing slides while an answer arrives', () => {
  assert.doesNotMatch(all, /@keyframes/);
});

test('the text never overflows sideways: code, tables and sources scroll inside their own region, and long words wrap', () => {
  const found = rules(all);
  const hasRule = (cls: string, declaration: RegExp): boolean =>
    found.some((rule) => rule.selectors.some((selector) => selector.includes(cls)) && declaration.test(rule.body));
  assert.ok(hasRule('.keanu-agent-markdown-code', /overflow-x:\s*auto/));
  assert.ok(hasRule('.keanu-agent-markdown-table', /overflow-x:\s*auto/));
  assert.ok(hasRule('.keanu-agent-markdown', /overflow-wrap:\s*(anywhere|break-word)/));
  assert.ok(hasRule('.keanu-agent-tool-call-arguments', /overflow-x:\s*auto|white-space:\s*pre-wrap/));
  assert.ok(hasRule('.keanu-agent-approval-arguments', /overflow-x:\s*auto|white-space:\s*pre-wrap/));
  assert.ok(hasRule('.keanu-agent-reasoning-text', /white-space:\s*pre-wrap/));
  // Inline TeX is one long token more often than not: it wraps anywhere in its line (the gallery's corpus at 320 px).
  const inlineMath = found.filter((rule) => rule.selectors.includes('.keanu-agent-markdown-math'));
  assert.ok(inlineMath.length > 0 && inlineMath.every((rule) => !/overflow-wrap:\s*normal/.test(rule.body)), 'inline math keeps overflow-wrap: normal');
  assert.ok(inlineMath.some((rule) => /overflow-wrap:\s*anywhere/.test(rule.body)));
});

test('every grid names its columns, so that no track grows to the widest word of what it holds (320 px at twice the text)', () => {
  const loose = rules(all)
    .filter((rule) => /display:\s*grid/.test(rule.body) && !/grid-template(-columns)?:/.test(rule.body))
    .map((rule) => rule.selectors.join(', '));
  assert.deepEqual(loose, []);
});

test('what the gallery guards found at 320 px: rings whole, a field with its own edge, a tool status that wraps', () => {
  const found = rules(all);
  const body = (selector: string): string => found.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.body).join('\n');
  // In the flow layout the page scrolls, not the list: the list clips nothing, so a focused marker keeps its whole ring.
  assert.match(body(".keanu-agent-thread[data-layout=flow] > .keanu-agent-messages"), /overflow:\s*visible/);
  // The field of the composer draws its own edge in the colour of a control's edge (3:1), not only the box around it.
  assert.match(body('.keanu-agent-composer .keanu-agent-composer-field'), /border:\s*1px solid var\(--keanu-color-border-control\)/);
  assert.doesNotMatch(body('.keanu-agent-composer'), /border:\s*1px solid/);
  // A long status of a tool ("Waiting for approval" in Italian, at twice the text) wraps in its header.
  assert.match(body('.keanu-agent-tool-call-summary .keanu-status-chip'), /white-space:\s*normal/);
  // The title of an approval ("Approvazione necessaria" at twice the text) breaks its long word rather than its card.
  assert.match(body('.keanu-agent-approval-title'), /overflow-wrap:\s*anywhere/);
});

test('the thread is a grid that fills its place (layout fill) or a flow with a sticky composer (layout flow)', () => {
  const css = partial('agent-thread');
  assert.match(css, /\.keanu-agent-thread\[data-layout=['"]?fill['"]?\]/);
  assert.match(css, /\.keanu-agent-thread\[data-layout=['"]?flow['"]?\]/);
  assert.match(css, /position:\s*sticky/);
});

test('the rules are unlayered by default; styles($layer) puts every one of them, and nothing else, in that layer', () => {
  assert.doesNotMatch(all, /@layer/);
  const inside = layered().trim();
  assert.match(inside, /^@layer keanu\.components \{/);
  assert.match(inside, /\}$/);
  const squash = (css: string): string => css.replace(/\s+/g, '');
  assert.equal(squash(inside.slice(inside.indexOf('{') + 1, -1)), squash(all));
});

test('the styles are the same however they are compiled: all at once or one component at a time', () => {
  const parts = AGENT_MANIFEST.map((item) => partial(item.name));
  assert.equal(parts.reduce((sum, css) => sum + selectorsOf(css).length, 0), selectorsOf(all).length);
});
