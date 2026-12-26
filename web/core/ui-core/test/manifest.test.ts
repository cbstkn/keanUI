// The manifest is data both adapters are checked against: here, that it is consistent with itself and with the texts.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CATALOGUES, MESSAGE_IDS } from '../src/index.ts';
import { type ComponentManifest, FRAME_SCREENS, MANIFEST, manifestOf, partClass, SHARED_CLASSES } from '../src/manifest.ts';

/** The entry of a component the test knows is there. */
function entry(name: string): ComponentManifest {
  const found = manifestOf(name);
  assert.ok(found, name);
  return found;
}

test('each component is named once, in kebab case, with its parts named once', () => {
  const names = MANIFEST.map((entry) => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const entry of MANIFEST) {
    assert.match(entry.name, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(new Set(entry.parts).size, entry.parts.length, entry.name);
    for (const part of Object.keys(entry.partClasses ?? {})) assert.ok(entry.parts.includes(part), `${entry.name}: ${part}`);
  }
});

test('every part has a class of the set, and no two parts of the set share one', () => {
  const classes = MANIFEST.flatMap((entry) => entry.parts.map((part) => partClass(entry, part)));
  assert.ok(classes.every((name) => /^keanu-[a-z-]+$/.test(name)));
  assert.equal(new Set(classes).size, classes.length);
  assert.equal(partClass(entry('pager'), 'root'), 'keanu-pager');
  assert.equal(partClass(entry('pager'), 'range'), 'keanu-pager-range');
  assert.equal(partClass(entry('messages'), 'region'), 'keanu-messages');
  assert.equal(manifestOf('nothing'), undefined);
});

test('every option has values, and a default among them, or none of its own', () => {
  for (const entry of MANIFEST) {
    for (const [name, option] of Object.entries(entry.options)) {
      assert.ok(option.values.length > 1, `${entry.name}.${name}`);
      assert.equal(new Set(option.values).size, option.values.length, `${entry.name}.${name}`);
      assert.ok(option.default === '' || option.values.includes(option.default), `${entry.name}.${name}: ${option.default}`);
      if (option.required) assert.equal(option.default, '', `${entry.name}.${name}`);
    }
  }
});

test('every text is in both catalogues, and every text of the catalogues belongs to a component or a format', () => {
  const used = new Set(MANIFEST.flatMap((entry) => entry.messages));
  for (const id of used) {
    assert.ok(MESSAGE_IDS.includes(id), id);
    assert.ok(CATALOGUES.it.translations[id], id);
  }
  // The formats (dates, references) are functions, not components: their texts are the only ones outside.
  assert.deepEqual(
    MESSAGE_IDS.filter((id) => !used.has(id)),
    ['keanu.format.missing', 'keanu.format.unavailableName', 'keanu.format.unnamedUser'],
  );
});

test('each component names the states the guards open for it, its tokens, and how far each framework has come', () => {
  for (const entry of MANIFEST) {
    assert.ok(entry.states.length > 0, entry.name);
    assert.ok(entry.tokens.every((token) => /^--keanu-[a-z-]+$/.test(token)), entry.name);
    assert.deepEqual(entry.status, { angular: 'stable', react: 'stable' }, entry.name);
  }
});

test('an option the stylesheet reads names the attribute of the root that shows it', () => {
  const shown = (name: string, option: string): string | undefined => entry(name).options[option]?.attribute;
  assert.deepEqual(
    [shown('notice', 'tone'), shown('notice', 'surface'), shown('status-chip', 'tone'), shown('page-header', 'layout'), shown('pager', 'layout')],
    ['data-tone', 'data-surface', 'data-tone', 'data-layout', 'data-layout'],
  );
  assert.deepEqual(
    [shown('page-header', 'phoneDetails'), shown('messages', 'width'), shown('flag', 'code'), shown('pager', 'icons'), shown('status-chip', 'icons')],
    ['data-phone-details', 'data-width', 'data-flag', 'data-icons', 'data-icons'],
  );
  for (const item of MANIFEST) {
    if (item.options['density']) assert.equal(item.options['density'].attribute, 'data-keanu-density', item.name);
    for (const option of Object.values(item.options)) if (option.attribute) assert.match(option.attribute, /^data-[a-z0-9-]+$/, item.name);
  }
});

test('the classes and attributes of a state are named by the component that takes them', () => {
  assert.ok(entry('notice').stateClasses?.['keanu-notice-leaving']);
  assert.ok(entry('messages').stateClasses?.['keanu-messages-leaving']);
  assert.ok(entry('support-code').stateClasses?.['keanu-support-code-short']);
  assert.deepEqual(Object.keys(entry('sheet').stateClasses ?? {}).sort(), ['keanu-backdrop-closing', 'keanu-sheet-closing', 'keanu-sheet-dragging']);
  assert.deepEqual(Object.keys(entry('scroll-row').stateAttributes ?? {}).sort(), ['data-direction', 'data-keanu-scroll-row', 'data-more-end', 'data-more-start', 'hidden']);
  for (const item of MANIFEST) {
    for (const name of Object.keys(item.stateClasses ?? {})) assert.match(name, /^keanu-[a-z-]+$/, item.name);
    for (const name of Object.keys(item.stateAttributes ?? {})) assert.match(name, /^(data-[a-z0-9-]+|hidden)$/, item.name);
  }
});

test('the overlay primitives, the button looks, the fields, the phone fold and the density region are components', () => {
  const classes = (name: string): string[] => entry(name).parts.map((part) => partClass(entry(name), part));
  assert.deepEqual(classes('sheet'), ['keanu-sheet', 'keanu-sheet-container', 'keanu-backdrop']);
  assert.ok(classes('tooltip').includes('keanu-tooltip-pane'));
  assert.deepEqual(Object.values(entry('button').modifiers ?? {}).sort(), ['keanu-button-danger', 'keanu-button-icon-only', 'keanu-button-plain', 'keanu-button-primary', 'keanu-icon-button', 'keanu-link-button']);
  assert.deepEqual(classes('field'), ['keanu-field', 'keanu-field-label', 'keanu-field-hint', 'keanu-input', 'keanu-select', 'keanu-textarea']);
  assert.equal(entry('field').markup, 'application');
  assert.ok(entry('phone-fold').states.includes('layout-fold-open'));
  assert.equal(entry('density').options['density']?.attribute, 'data-keanu-density');
});

test('the choices are fields too: a checkbox, a radio and a switch in their label, and the group that holds them', () => {
  const classes = (name: string): string[] => entry(name).parts.map((part) => partClass(entry(name), part));
  assert.deepEqual(classes('choice'), ['keanu-choice', 'keanu-checkbox', 'keanu-radio']);
  assert.deepEqual(classes('switch'), ['keanu-switch']);
  assert.deepEqual(classes('choices'), ['keanu-choices', 'keanu-choices-legend']);
  assert.deepEqual(['choice', 'switch', 'choices'].map((name) => entry(name).apg), ['checkbox', 'switch', 'radio']);
  for (const name of ['choice', 'switch', 'choices']) {
    assert.equal(entry(name).markup, 'application', name);
    assert.ok(entry(name).states.includes('lists'), name);
  }
});

test('the segmented control is a radio group of the adapter, with its options shown on the root', () => {
  const item = entry('segmented-control');
  assert.deepEqual(
    item.parts.map((part) => partClass(item, part)),
    ['keanu-segmented-control', 'keanu-segmented-control-legend', 'keanu-segmented-control-option', 'keanu-segmented-control-input', 'keanu-segmented-control-label', 'keanu-segmented-control-count'],
  );
  assert.equal(item.apg, 'radio');
  assert.equal(item.markup, undefined);
  assert.deepEqual(Object.keys(item.options).sort(), ['density', 'fill', 'icons', 'showLabel']);
  assert.deepEqual(item.options['icons']?.values, ['none', 'leading']);
  assert.equal(item.options['fill']?.attribute, 'data-fill');
  assert.equal(item.stateAttributes, undefined, 'the segment reads the state of its radio');
  assert.ok(item.states.includes('lists'));
});

test('the KPI tile is a group of the adapter: its figure, its change, its trend in words and a drawing of it', () => {
  const item = entry('kpi');
  assert.deepEqual(
    item.parts.map((part) => partClass(item, part)),
    ['keanu-kpi', 'keanu-kpi-label', 'keanu-kpi-value', 'keanu-kpi-delta', 'keanu-kpi-change', 'keanu-kpi-period', 'keanu-kpi-sparkline', 'keanu-kpi-summary', 'keanu-kpi-empty'],
  );
  assert.equal(item.markup, undefined);
  assert.deepEqual(Object.keys(item.options).sort(), ['format', 'state']);
  assert.deepEqual(item.options['format']?.values, ['number', 'percent', 'compact']);
  assert.deepEqual(item.options['state'], { values: ['ready', 'loading', 'empty'], default: 'ready', attribute: 'data-keanu-state' });
  // The tone of the change reuses the status chip's words, and so its colour roles.
  assert.deepEqual(Object.keys(item.stateAttributes ?? {}), ['data-tone']);
  assert.deepEqual([...item.messages].sort(), ['keanu.kpi.empty', 'keanu.kpi.loading', 'keanu.kpi.trend']);
  assert.deepEqual(item.holds, ['skeleton']);
  assert.ok(item.states.includes('status'));
  assert.ok(Object.keys(SHARED_CLASSES).includes('keanu-tile-grid'));
});

test('the table is a sortable table of the adapter, with a list of cards for a narrow column and its texts', () => {
  const item = entry('table');
  assert.equal(item.apg, 'table');
  assert.deepEqual(item.parts, [
    'root', 'selection', 'count', 'clear', 'scroll', 'grid', 'caption', 'header', 'sort', 'select', 'row', 'cell',
    'sorting', 'cards', 'card', 'card-title', 'card-details', 'retry',
  ]);
  assert.deepEqual(Object.keys(item.options), ['density']);
  assert.deepEqual(Object.keys(item.stateAttributes ?? {}).sort(), ['data-align', 'data-format']);
  assert.deepEqual([...item.messages].sort(), [
    'keanu.table.ascending', 'keanu.table.clear', 'keanu.table.descending', 'keanu.table.direction', 'keanu.table.failed',
    'keanu.table.loading', 'keanu.table.retry', 'keanu.table.selectPage', 'keanu.table.selectRow', 'keanu.table.selected',
    'keanu.table.sortBy', 'keanu.table.sorted',
  ]);
  assert.ok(item.states.includes('lists'));
});

test('the command palette is a combobox with a listbox of grouped options, in a dialog of the set', () => {
  const item = entry('command-palette');
  assert.equal(item.apg, 'combobox');
  assert.deepEqual(item.parts, ['root', 'input', 'list', 'group', 'heading', 'option', 'label', 'hint', 'empty']);
  assert.deepEqual(item.options, {});
  assert.deepEqual([...item.messages].sort(), ['keanu.commands.empty', 'keanu.commands.label', 'keanu.commands.placeholder', 'keanu.commands.results']);
  assert.ok(item.states.includes('sheets'));
});

test('the sidebar is a navigation of sections and links, a rail of icons when its labels are folded', () => {
  const item = entry('sidebar');
  assert.deepEqual(item.parts, ['root', 'toggle', 'sections', 'section', 'heading', 'list', 'item', 'label', 'count']);
  assert.deepEqual(Object.keys(item.options), ['collapsed']);
  assert.equal(item.options['collapsed']?.attribute, 'data-collapsed');
  assert.deepEqual([...item.messages], ['keanu.sidebar.labels']);
  assert.ok(item.states.includes('layout'));
});

test('no class of the set belongs to two places: parts, state classes, looks and the shared classes', () => {
  const all = [
    ...MANIFEST.flatMap((item) => [...item.parts.map((part) => partClass(item, part)), ...Object.keys(item.stateClasses ?? {}), ...Object.values(item.modifiers ?? {})]),
    ...Object.keys(SHARED_CLASSES),
  ];
  assert.deepEqual(all.filter((name, index) => all.indexOf(name) !== index), []);
  assert.ok(Object.keys(SHARED_CLASSES).includes('keanu-visually-hidden-phone'));
  for (const item of MANIFEST) {
    for (const part of item.unstyled ?? []) assert.ok(item.parts.includes(part), `${item.name}: ${part}`);
    for (const name of item.holds ?? []) assert.ok(manifestOf(name), `${item.name} holds ${name}`);
  }
});

test('the screens no component owns are named: the frame and the functions', () => {
  assert.deepEqual([...FRAME_SCREENS], ['overview', 'formats', 'playground']);
  const named = new Set(MANIFEST.flatMap((item) => item.states));
  assert.deepEqual(FRAME_SCREENS.filter((screen) => named.has(screen)), []);
});

test('a card has the same surface and padding options on either host', () => {
  assert.deepEqual(entry('card').options, {
    surface: { values: ['panel', 'raised', 'glass', 'floating'], default: 'panel', attribute: 'data-surface' },
    padding: { values: ['none', 'standard'], default: 'standard', attribute: 'data-padding' },
  });
  assert.ok(entry('assistant').holds?.includes('card'));
});

test('full pages and interactive patterns are built from shared controls in both adapters', () => {
  for (const id of ['login-page', 'courtesy-page', 'carousel', 'consent', 'assistant']) {
    const pattern = entry(id);
    for (const child of ['card', 'button']) assert.ok(pattern.holds?.includes(child), id);
    for (const child of pattern.holds ?? []) assert.ok(manifestOf(child), child);
  }
  assert.equal(entry('carousel').apg, 'carousel');
  assert.ok(entry('assistant').holds?.includes('progress'));
  assert.ok(entry('assistant').holds?.includes('status-chip'));
});

test('password visibility is independently reusable around a native field', () => {
  assert.deepEqual(entry('password-field').holds, ['button', 'field']);
});

test('a page is composed from a scene, a headline, steps and an area chart', () => {
  assert.deepEqual(entry('scene').parts, ['root', 'light', 'content']);
  assert.deepEqual(entry('scene').options['layout'], { values: ['well', 'opening', 'closing', 'screen'], default: 'well', attribute: 'data-layout' });
  assert.deepEqual(entry('headline').options['level']?.values, ['1', '2', '3']);
  assert.equal(entry('steps').apg, 'tabs');
  assert.ok(entry('area-chart').messages.includes('keanu.kpi.trend'));
  assert.ok(entry('card').options['surface']?.values.includes('floating'));
});
