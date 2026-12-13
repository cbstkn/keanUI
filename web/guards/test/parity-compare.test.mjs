// The parity guard's comparisons and its list of justified differences, on plain data: no browser, no gallery.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLAYGROUND, SCREENS } from '../src/index.mjs';
import {
  checkEntries,
  compareKeys,
  compareParts,
  compareState,
  compareStyles,
  compareTrees,
  listed,
  maskTree,
  matchDifferences,
} from '../src/parity/compare.mjs';
import { KEY_SCRIPTS, scriptsOf, shardScripts } from '../src/parity/keys.mjs';
import { galleryShards, looksOf, PARITY_LOOKS, partNames, shards } from '../src/parity/pair.mjs';
import { INSET_STYLES, OVERLAY_PARTS, PARITY_STYLES } from '../src/parity/styles.mjs';

const TREE = `- banner:
  - link "Component gallery":
    - /url: ./
  - button "Language English"
- main:
  - heading "Pager" [level=1]
  - region "Code":
    - code: <keanu-pager [page]="page" />
    - paragraph:
      - button "Copy the code"`;

const box = (x, y, width, height) => ({ x, y, width, height });
const part = (keys, at, styles = {}) => ({ keys, box: at, styles: { display: 'block', color: 'rgb(0, 0, 0)', ...styles } });

test('the computed styles compared are the fixed list, each once, with the insets apart for what floats', () => {
  assert.equal(new Set(PARITY_STYLES).size, PARITY_STYLES.length);
  for (const property of [
    ...['display', 'position', 'box-sizing', 'color', 'background-color', 'background-image', 'box-shadow', 'opacity', 'visibility'],
    ...['border-top-width', 'border-right-style', 'border-bottom-color', 'border-left-width', 'border-top-left-radius', 'border-bottom-right-radius'],
    ...['outline-width', 'outline-style', 'outline-color', 'outline-offset'],
    ...['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform'],
    ...['text-decoration-line', 'white-space', 'padding-top', 'padding-left', 'margin-bottom', 'margin-right', 'gap', 'row-gap', 'column-gap'],
    ...['flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'grid-template-columns', 'overflow-x', 'overflow-y', 'z-index', 'cursor'],
  ]) {
    assert(PARITY_STYLES.includes(property), property);
  }
  assert.equal(PARITY_STYLES.length, 59);
  assert.deepEqual(INSET_STYLES, ['top', 'right', 'bottom', 'left']);
  assert(!PARITY_STYLES.some((property) => INSET_STYLES.includes(property)));
  assert.deepEqual(OVERLAY_PARTS, ['keanu-sheet', 'keanu-sheet-container', 'keanu-backdrop', 'keanu-tooltip-pane']);
});

test('the parts measured are the part classes of the manifest and what floats, each once', () => {
  assert.deepEqual(partNames(['keanu-pager', 'keanu-pager-nav', 'keanu-icon-host', 'keanu-tooltip', 'keanu-pager']), {
    classes: ['keanu-pager', 'keanu-pager-nav', 'keanu-icon-host', 'keanu-tooltip', ...OVERLAY_PARTS],
    overlay: OVERLAY_PARTS,
  });
});

test('the code panel of the playground is masked in a tree, where it stands; a tree without it stays as it is', () => {
  const masked = maskTree(TREE, '- code: <keanu-pager [page]="page" />');
  assert.equal(masked.split('\n')[7], '    - code sample');
  assert.equal(masked.split('\n').length, TREE.split('\n').length);
  // A block of several lines, as a subtree's snapshot gives it, leaves one line.
  const lines = maskTree(TREE, '- paragraph:\n  - button "Copy the code"').split('\n');
  assert.equal(lines.at(-1), '    - code sample');
  assert.equal(lines.length, TREE.split('\n').length - 1);
  // A dialog over the page hides the panel from the tree: nothing to mask. A mask that fails leaves two trees that differ.
  assert.equal(maskTree(TREE, '- code: <Pager page={page} />'), TREE);
  assert.equal(compareTrees(maskTree(TREE, '- code: <Pager page={page} />'), maskTree(TREE.replace('keanu-pager [page]="page"', 'Pager page={page}'), '- code: <Other />')).length, 1);
});

test('equal trees have no difference', () => {
  assert.deepEqual(compareTrees(TREE, TREE), []);
});

test('each run of lines that differ in two trees is a difference, named by the roles around it', () => {
  const react = TREE.replace('  - button "Language English"\n', '').replace('button "Copy the code"', 'button "Copy"');
  assert.deepEqual(compareTrees(TREE, react), [
    { check: 'tree', part: 'banner', measured: 'angular: - button "Language English"' },
    { check: 'tree', part: 'main > region > paragraph', measured: 'angular: - button "Copy the code"\nreact: - button "Copy"' },
  ]);
  // A line only one side has at the top of the page is named by the page.
  assert.deepEqual(compareTrees(`- status\n- alert\n${TREE}`, TREE), [{ check: 'tree', part: 'body', measured: 'angular: - status\nangular: - alert' }]);
  // What one side adds with what it holds keeps its shape.
  assert.deepEqual(compareTrees(TREE, `${TREE}\n- contentinfo:\n  - link "Source"`), [
    { check: 'tree', part: 'body', measured: 'react: - contentinfo:\nreact:   - link "Source"' },
  ]);
});

test('a role path reads the quoted lines of a tree too', () => {
  const angular = `- main:\n  - 'region "Preview: Button"':\n    - button "New project"`;
  const react = `- main:\n  - 'region "Preview: Button"':\n    - button "New"`;
  assert.deepEqual(compareTrees(angular, react), [{ check: 'tree', part: 'main > region', measured: 'angular: - button "New project"\nreact: - button "New"' }]);
});

test('paired parts within one pixel have the same geometry; a pixel and a hundredth is a difference', () => {
  const angular = [part(['<keanu-pager>#0', '.keanu-pager#0'], box(10, 20, 300, 44)), part(['.keanu-pager-nav#0'], box(10, 20, 100, 44))];
  const near = [part(['<keanu-pager>#0', '.keanu-pager#0'], box(11, 19, 300.99, 43.5)), part(['.keanu-pager-nav#0'], box(10, 20, 100, 44))];
  assert.deepEqual(compareParts(angular, near), []);
  const far = [part(['<keanu-pager>#0', '.keanu-pager#0'], box(11.01, 20, 300, 41.5)), part(['.keanu-pager-nav#0'], box(10, 20, 100, 44))];
  // One element, one difference, under its first name: the others would repeat it.
  assert.deepEqual(compareParts(angular, far), [{ check: 'geometry', part: '<keanu-pager>#0', measured: 'x +1.01 px, height -2.5 px' }]);
  // The tolerance is the guard's, one pixel unless a caller measures with another.
  assert.deepEqual(compareParts(angular, far, 3), []);
});

test('a part only one side draws is a difference of its own, in the order of the page', () => {
  const angular = [part(['.keanu-notice#0'], box(0, 0, 10, 10)), part(['.keanu-notice#1'], box(0, 20, 10, 10)), part(['<keanu-countdown>#0'], box(0, 0, 5, 5))];
  const react = [part(['.keanu-notice#0'], box(0, 0, 10, 10)), part(['.keanu-notice-close#0'], box(0, 0, 5, 5))];
  assert.deepEqual(compareParts(angular, react), [
    { check: 'geometry', part: '.keanu-notice#1', measured: 'only in angular' },
    { check: 'geometry', part: '<keanu-countdown>#0', measured: 'only in angular' },
    { check: 'geometry', part: '.keanu-notice-close#0', measured: 'only in react' },
  ]);
  // Their styles are not compared: there is nothing to compare them with.
  assert.deepEqual(compareStyles(angular, react), []);
});

test('the styles of paired parts are equal, or each property that differs is named with both values', () => {
  const angular = [part(['.keanu-button#0', '.keanu-button-host#0'], box(0, 0, 44, 44), { 'padding-top': '8px', top: 'auto' })];
  assert.deepEqual(compareStyles(angular, globalThis.structuredClone(angular)), []);
  const react = [part(['.keanu-button#0', '.keanu-button-host#0'], box(0, 0, 44, 44), { 'padding-top': '6px', color: 'rgb(1, 1, 1)', top: 'auto' })];
  assert.deepEqual(compareStyles(angular, react), [
    { check: 'style', part: '.keanu-button#0', measured: 'color: rgb(0, 0, 0) / rgb(1, 1, 1); padding-top: 8px / 6px' },
  ]);
});

test('a state is compared on its tree, its geometry and its styles together', () => {
  const angular = { tree: TREE, parts: [part(['.keanu-pager#0'], box(0, 0, 100, 44))] };
  assert.deepEqual(compareState(angular, globalThis.structuredClone(angular)), []);
  const react = { tree: TREE.replace('Pager', 'Pagers'), parts: [part(['.keanu-pager#0'], box(0, 0, 100, 48), { display: 'flex' })] };
  assert.deepEqual(
    compareState(angular, react).map((difference) => difference.check),
    ['tree', 'geometry', 'style'],
  );
});

const step = (key, focus, at, said = [], open = []) => ({ key, focus, part: at, said, open });
const KEYS = [
  step('Tab', 'button "Previous page" [disabled]', 'main > .keanu-pager#0 > .keanu-pager-previous#0'),
  step('Tab', 'button "Next page"', 'main > .keanu-pager#0 > .keanu-pager-next#0'),
  step('Enter', 'heading "Projects" [level=2]', 'main > h2', [{ manner: 'polite', words: 'Page 2 of 5', exposed: true }]),
  step('Escape', 'body', 'body'),
];

test('a key script gives the same focus, the same floating parts and the same announcements after every key', () => {
  assert.deepEqual(compareKeys(KEYS, globalThis.structuredClone(KEYS)), []);
  const named = globalThis.structuredClone(KEYS);
  named[1].focus = 'button "Next"';
  assert.deepEqual(compareKeys(KEYS, named), [
    {
      check: 'keys',
      part: '2 Tab',
      measured: 'angular: Tab → button "Next page" in main > .keanu-pager#0 > .keanu-pager-next#0\nreact: Tab → button "Next" in main > .keanu-pager#0 > .keanu-pager-next#0',
    },
  ]);
  const silent = globalThis.structuredClone(KEYS);
  silent[2].said = [];
  silent[3].open = ['.keanu-tooltip'];
  assert.deepEqual(compareKeys(KEYS, silent), [
    {
      check: 'keys',
      part: '3 Enter',
      measured: [
        'angular: Enter → heading "Projects" [level=2] in main > h2; said: polite: Page 2 of 5',
        'angular: Escape → body in body',
        'react: Enter → heading "Projects" [level=2] in main > h2',
        'react: Escape → body in body; open: .keanu-tooltip',
      ].join('\n'),
    },
  ]);
  const elsewhere = globalThis.structuredClone(KEYS);
  elsewhere[0].part = 'main > .keanu-pager#1 > .keanu-pager-previous#0';
  assert.equal(compareKeys(KEYS, elsewhere)[0].part, '1 Tab');
});

test('a stop only one side has is one difference, not every stop after it', () => {
  const sweep = [step('Tab', 'link "Skip to the content"', 'a'), step('Tab', 'button "Language English"', 'header > .keanu-language-menu#0 > button'), step('Tab', 'link "Overview"', 'nav > a'), step('Tab', 'link "Icons"', 'nav > a')];
  const without = [sweep[0], sweep[2], sweep[3]];
  assert.deepEqual(compareKeys(sweep, without), [{ check: 'keys', part: '2 Tab', measured: 'angular: Tab → button "Language English" in header > .keanu-language-menu#0 > button' }]);
  assert.deepEqual(compareKeys(without, sweep), [{ check: 'keys', part: '2 Tab', measured: 'react: Tab → button "Language English" in header > .keanu-language-menu#0 > button' }]);
  // A sweep that stops sooner on one side: the steps the other went on with.
  assert.deepEqual(compareKeys(sweep, sweep.slice(0, 3)), [{ check: 'keys', part: '4 Tab', measured: 'angular: Tab → link "Icons" in nav > a' }]);
});

test('a difference is listed with its words in English, and with their digest in another language', () => {
  const tree = { check: 'tree', part: 'banner', measured: 'angular: - button "Language English"' };
  assert.deepEqual(listed(tree, { locale: 'en' }), tree);
  const other = listed(tree, { locale: 'it' });
  assert.match(other.measured, /^sha256:[0-9a-f]{64}$/);
  assert.equal(other.detail, tree.measured);
  assert.equal(listed({ ...tree, check: 'keys' }, { locale: 'it' }).measured, other.measured);
  // Sizes and values are no words: they are listed as measured in any language.
  const geometry = { check: 'geometry', part: '.keanu-pager#0', measured: 'height +3 px' };
  assert.deepEqual(listed(geometry, { locale: 'it' }), geometry);
});

const found = (overrides = {}) => ({
  screen: 'pager',
  state: 'rest',
  look: 'phone-light-default-en',
  check: 'geometry',
  part: '.keanu-pager#0',
  measured: 'height +3 px',
  ...overrides,
});

test('with nothing found and nothing listed, nothing is left', () => {
  assert.deepEqual(matchDifferences([], []), { unlisted: [], justified: [], stale: [] });
});

test('a difference that is not listed is unlisted, and a listed one carries its reason', () => {
  const entry = { ...found(), reason: 'The pager of Angular reserves a row for its word; issue 123.' };
  const result = matchDifferences([found(), found({ part: '.keanu-pager#1' })], [entry]);
  assert.deepEqual(result.unlisted, [found({ part: '.keanu-pager#1' })]);
  assert.deepEqual(result.justified, [entry]);
  assert.deepEqual(result.stale, []);
});

test('a listed difference that no longer occurs is stale', () => {
  const entry = { ...found(), reason: 'A reason that no longer holds.' };
  assert.deepEqual(matchDifferences([], [entry]), { unlisted: [], justified: [], stale: [entry] });
  // Listed with another size than the one measured: the entry is stale and the difference unlisted.
  const grown = matchDifferences([found({ measured: 'height +5 px' })], [entry]);
  assert.equal(grown.unlisted.length, 1);
  assert.deepEqual(grown.stale, [entry]);
});

test('asterisks do not widen a difference entry, and punctuation in part names is literal', () => {
  const entry = { screen: '*', state: '*', look: '*-en', check: 'tree', part: 'banner', measured: 'angular: - button "Language English"', reason: 'Until the language menu.' };
  const differences = [
    found({ check: 'tree', part: 'banner', measured: entry.measured }),
    found({ screen: 'icons', state: 'rest', look: 'desktop-dark-default-en', check: 'tree', part: 'banner', measured: entry.measured }),
    found({ look: 'phone-light-default-it', check: 'tree', part: 'banner', measured: entry.measured }),
  ];
  const result = matchDifferences(differences, [entry]);
  assert.deepEqual(result.justified, []);
  assert.deepEqual(result.unlisted, differences);
  assert.deepEqual(result.stale, [entry]);
  assert.deepEqual(checkEntries([entry]), ['entry 1: screen must name an exact value', 'entry 1: state must name an exact value', 'entry 1: look must name an exact value']);
  const dotted = { ...found({ part: '.example-pager#0' }), reason: 'A reason.' };
  assert.equal(matchDifferences([found({ part: 'xexample-pager#0' })], [dotted]).unlisted.length, 1);
});

test('the list of differences is held to its shape: every field, a known check, a size and a reason', () => {
  const entry = { ...found(), reason: 'The pager of Angular reserves a row for its word; issue 123.' };
  assert.deepEqual(checkEntries([entry]), []);
  assert.match(checkEntries([{ ...entry, reason: ' ' }])[0], /entry 1: no reason/);
  assert.match(checkEntries([{ ...entry, measured: '' }])[0], /entry 1: no measured/);
  assert.match(checkEntries([entry, { ...entry, check: 'pixels' }])[0], /entry 2: the check "pixels"/);
  assert.match(checkEntries([{ ...entry, check: '*' }])[0], /the check "\*"/);
  assert.match(checkEntries([{ ...entry, measured: '*' }])[0], /a size, not a star/);
  assert.match(checkEntries([{ ...entry, extra: 1 }])[0], /entry 1: the field "extra"/);
  const partial = { ...entry };
  delete partial.state;
  assert.match(checkEntries([partial])[0], /entry 1: no state/);
  assert.match(checkEntries({})[0], /a list/);
});

test('parity is compared in ten looks: both devices in both languages, dark, and the other brands sampled', () => {
  assert.deepEqual(
    PARITY_LOOKS.map((look) => look.name),
    [
      ...['phone-light-default-en', 'phone-light-default-it', 'desktop-light-default-en', 'desktop-light-default-it'],
      ...['phone-dark-default-en', 'desktop-dark-default-en'],
      ...['phone-light-harbor-en', 'phone-light-meadow-en', 'desktop-light-harbor-en', 'desktop-light-meadow-en'],
    ],
  );
  // Keys where the language or the device changes them; pictures in one language.
  assert.deepEqual(PARITY_LOOKS.filter((look) => look.keys).map((look) => look.name), PARITY_LOOKS.slice(0, 4).map((look) => look.name));
  assert.deepEqual(PARITY_LOOKS.filter((look) => look.pixels).map((look) => look.name), ['phone-light-default-en', 'desktop-light-default-en']);
});

test('a state is compared in the looks it runs in: its device, and the other brands only where it samples them', () => {
  const names = (state) => looksOf(state).map((look) => look.name);
  assert.equal(names({ name: 'rest' }).length, 10);
  assert.deepEqual(names({ name: 'button-leading-standard', brands: false }).length, 6);
  assert.deepEqual(names({ name: 'fold-open', only: 'phone' }), ['phone-light-default-en', 'phone-light-default-it', 'phone-dark-default-en', 'phone-light-harbor-en', 'phone-light-meadow-en']);
  assert.deepEqual(names({ name: 'button-only-tooltip', only: 'desktop', brands: false }), ['desktop-light-default-en', 'desktop-light-default-it', 'desktop-dark-default-en']);
});

test('the screens are shared out one a shard, the playground one a component, with every state in one shard', () => {
  const all = shards(SCREENS);
  assert.deepEqual(
    all.filter((shard) => shard.screen.name !== 'playground').map((shard) => shard.name),
    SCREENS.filter((screen) => screen.name !== 'playground').map((screen) => screen.name),
  );
  const playground = all.filter((shard) => shard.screen.name === 'playground');
  assert.deepEqual(playground.map((shard) => shard.name), ['playground', ...new Set(PLAYGROUND.map((state) => `playground-${state.query.component}`))]);
  // The screen at rest is compared once, in the first shard of the playground.
  assert.deepEqual(all.filter((shard) => shard.rest).map((shard) => shard.name), SCREENS.map((screen) => screen.name));
  assert.equal(all.flatMap((shard) => shard.states).length, SCREENS.flatMap((screen) => screen.states).length);
  // A gallery that shows a part of the screens gets the shards of that part.
  const some = SCREENS.filter((screen) => ['overview', 'icons'].includes(screen.name));
  assert.deepEqual(shards(some).map((shard) => shard.name), ['overview', 'icons']);
});

test('the key scripts are named once each, on screens and states the guards have, with keys to press', () => {
  const names = KEY_SCRIPTS.map((script) => script.name);
  assert.equal(new Set(names).size, names.length);
  for (const script of KEY_SCRIPTS) {
    const screen = SCREENS.find((candidate) => candidate.name === script.screen);
    assert(screen, `${script.name}: no screen ${script.screen}`);
    if (script.state) assert(screen.states.some((state) => state.name === script.state), `${script.name}: no state ${script.state}`);
    if (script.query) assert.equal(script.screen, 'playground', script.name);
    assert(script.keys.length > 0, script.name);
    for (const key of script.keys) assert(typeof key === 'string' || typeof key.type === 'string' || typeof key.sweep === 'string', `${script.name}: ${JSON.stringify(key)}`);
    assert(script.only === undefined || ['phone', 'desktop'].includes(script.only), script.name);
  }
});

test('every screen is swept with Tab, and every component a reader presses has a script of its own', () => {
  for (const screen of SCREENS) assert(KEY_SCRIPTS.some((script) => script.name === `tab-order-${screen.name}`), screen.name);
  for (const name of [
    ...['button-tooltip', 'page-header-actions', 'phone-fold', 'pager-turn', 'pager-typed-page', 'language-menu', 'language-menu-escape'],
    ...['dialog', 'side-sheet', 'bottom-sheet', 'confirmation', 'destructive-confirmation'],
    ...['message-undo', 'messages-more', 'message-question', 'copy', 'copy-manual', 'notice-dismiss'],
  ]) {
    assert(KEY_SCRIPTS.some((script) => script.name === name), name);
  }
});

test('a gallery runs the scripts of the screens, the states and the playground components it shows', () => {
  const builtScreens = SCREENS.filter((screen) => ['overview', 'layout', 'playground'].includes(screen.name)).map((screen) =>
    screen.name === 'playground' ? { ...screen, states: screen.states.filter((state) => state.name.startsWith('button-')) } : screen,
  );
  const gallery = { screens: builtScreens, playground: PLAYGROUND.filter((state) => state.query.component === 'button') };
  const names = (screen, look) => scriptsOf(gallery, screen, look).map((script) => script.name);
  assert.deepEqual(names('overview', { device: 'desktop' }), ['tab-order-overview', 'skip-link']);
  assert.deepEqual(names('layout', { device: 'phone' }), ['tab-order-layout', 'phone-fold']);
  assert.deepEqual(names('layout', { device: 'desktop' }), ['tab-order-layout']);
  // The page header is a component of the playground this gallery does not show yet.
  assert.deepEqual(names('playground', { device: 'desktop' }), ['tab-order-playground', 'button-tooltip']);
  assert.deepEqual(names('sheets', { device: 'desktop' }), []);
});

test('one wildcard exception cannot justify differences on two screens', () => {
  const entry = { ...found({ screen: '*' }), reason: 'An example.' };
  const differences = [found({ screen: 'overview' }), found({ screen: 'sheets' })];
  assert.match(checkEntries([entry]).join('\n'), /screen.*exact/);
  assert.deepEqual(matchDifferences(differences, [entry]).unlisted, differences);
});

test('a shard plays a script either gallery runs: a component one playground leaves out still meets it', () => {
  const playground = SCREENS.find((screen) => screen.name === 'playground');
  const react = { screens: [playground], playground: PLAYGROUND };
  const angular = { screens: [playground], playground: PLAYGROUND.filter((state) => state.query.component !== 'page-header') };
  const shard = galleryShards(angular, react).find((candidate) => candidate.name === 'playground-page-header');
  const names = (galleries) => shardScripts(galleries, shard, { device: 'desktop' }).map((script) => script.name);
  assert.deepEqual(names({ angular, react }), ['page-header-actions']);
  assert.deepEqual(names({ angular: react, react: angular }), ['page-header-actions']);
});
