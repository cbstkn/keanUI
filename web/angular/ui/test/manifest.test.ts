// The contract of the Angular adapter with the component manifest, read from its sources: every part of a component
// is a class its code writes, every text is a message of its code, every option an input (or the density of its host
// directive). The defaults and the values are held by src/manifest.spec.ts, which renders each component.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { MANIFEST, partClass } from '@keanui/ui-core/manifest';

/** The sources of each component of the manifest in the adapter. */
const SOURCES: Record<string, string[]> = {
  'select': ['forms/select.ts', 'forms/control.ts'],
  'combobox': ['forms/combobox.ts', 'forms/control.ts'],
  'multiselect': ['forms/multiselect.ts', 'forms/control.ts'],
  'tag-input': ['forms/tag-input.ts', 'forms/control.ts'],
  'number-input': ['forms/number-input.ts', 'forms/control.ts'],
  'otp-input': ['forms/otp-input.ts', 'forms/control.ts'],
  'date-picker': ['forms/date-picker.ts', 'forms/control.ts'],
  'date-range-picker': ['forms/date-range-picker.ts', 'forms/control.ts'],
  'time-picker': ['forms/time-picker.ts', 'forms/control.ts'],
  'slider': ['forms/slider.ts', 'forms/control.ts'],
  'range-slider': ['forms/range-slider.ts', 'forms/control.ts'],
  'toggle': ['forms/toggle.ts', 'forms/control.ts'],
  'toggle-group': ['forms/toggle-group.ts', 'forms/control.ts'],
  assistant: ['assistant/assistant.ts'],
  button: ['button/button.ts'],
  scene: ['scene/scene.ts', '../../../core/ui-inputs/src/scene-light.ts'],
  headline: ['headline/headline.ts'],
  steps: ['steps/steps.ts'],
  'area-chart': ['area-chart/area-chart.ts'],
  carousel: ['carousel/carousel.ts'],
  'password-field': ['forms/password-field.ts'],
  'login-page': ['pages/login-page.ts'],
  'courtesy-page': ['pages/courtesy-page.ts'],
  consent: ['consent/consent.ts'],
  card: ['card/card.ts'],
  tooltip: ['variants/tooltip.ts'],
  icon: ['icon/icon.ts'],
  'page-header': ['layout/page-header.ts'],
  'scroll-row': ['layout/scroll-row.ts'],
  dialog: ['sheet/sheets.ts', 'sheet/dialog-parts.ts'],
  'side-sheet': ['sheet/sheets.ts'],
  'bottom-sheet': ['sheet/sheets.ts', 'sheet/swipe.ts'],
  confirmation: ['sheet/confirmation.ts'],
  messages: ['feedback/messages.ts'],
  question: ['feedback/question.ts'],
  notice: ['feedback/notice.ts'],
  countdown: ['feedback/countdown.ts'],
  'support-code': ['feedback/support-code.ts'],
  'copy-feedback': ['feedback/copy-feedback.ts'],
  'empty-state': ['states/empty-state.ts'],
  skeleton: ['states/skeleton.ts'],
  progress: ['states/progress.ts'],
  'field-error': ['states/field-error.ts'],
  kpi: ['kpi/kpi.ts'],
  pager: ['pagination/pager.ts'],
  'status-chip': ['status/status-chip.ts'],
  'language-menu': ['i18n/language-menu.ts'],
  flag: ['i18n/flag.ts'],
  sheet: ['sheet/sheets.ts', 'sheet/motion.ts', 'sheet/swipe.ts'],
  'phone-fold': ['layout/phone-fold.ts'],
  density: ['variants/density.ts'],
  field: [],
  'segmented-control': ['choices/segmented-control.ts'],
  table: ['table/table.ts'],
  'command-palette': ['commands/commands.ts'],
  sidebar: ['sidebar/sidebar.ts'],
  choice: [],
  switch: [],
  choices: [],
};
const source = (name: string): string =>
  (SOURCES[name] ?? []).map((file) => {
    const source = new URL(`../src/${file}`, import.meta.url);
    const code = readFileSync(source, 'utf8');
    const templates = [...code.matchAll(/templateUrl: '([^']+)'/g)].map(([, path]) => readFileSync(new URL(path!, source), 'utf8'));
    return [code, ...templates].join('\n');
  }).join('\n');

test('every component of the manifest is in the adapter', () => {
  assert.deepEqual(MANIFEST.map((entry) => entry.name).filter((name) => !SOURCES[name]), []);
});

/** The entries whose classes the adapter writes; the others (the fields) are the application's own markup. */
const written = MANIFEST.filter((entry) => entry.markup !== 'application');

const writesClass = (code: string, name: string): boolean => new RegExp(`['"\\s.]${name}(?![\\w-])`).test(code);

test('every part of a component is a class its code writes', () => {
  for (const entry of written) {
    const code = source(entry.name);
    for (const part of entry.parts) assert.ok(writesClass(code, partClass(entry, part)), `${entry.name}: ${part} (${partClass(entry, part)})`);
  }
});

test('every class of its states is written by its code, or by the code of a component that holds it', () => {
  for (const entry of written) {
    const holders = MANIFEST.filter((item) => item.holds?.includes(entry.name)).map((item) => source(item.name));
    const code = [source(entry.name), ...holders].join('\n');
    for (const name of Object.keys(entry.stateClasses ?? {})) assert.ok(writesClass(code, name), `${entry.name}: ${name}`);
  }
});
test('every attribute of its states and of its options is an attribute its code writes', () => {
  /** An attribute as Angular's host binding, the DOM's dataset or a plain attribute name in the code. */
  const writes = (code: string, attribute: string): boolean => {
    const camel = attribute.replace(/^data-/, '').replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    if (new RegExp(`<[^<>]+\\s${attribute}(?=[\\s=>])`).test(code)) return true;
    return code.includes(`'${attribute}'`) || code.includes(`attr.${attribute}]`) || code.includes(`dataset['${camel}']`) || code.includes(`.${attribute} =`);
  };
  for (const entry of written) {
    const code = source(entry.name);
    const options = Object.entries(entry.options).flatMap(([name, option]) => (option.attribute && name !== 'density' ? [option.attribute] : []));
    for (const attribute of [...options, ...Object.keys(entry.stateAttributes ?? {})]) assert.ok(writes(code, attribute), `${entry.name}: ${attribute}`);
  }
});

test('every text of a component is a message of its code', () => {
  for (const entry of MANIFEST) {
    const code = source(entry.name);
    for (const id of entry.messages) assert.ok(code.includes(`@@${id}`), `${entry.name}: ${id}`);
  }
});

test('every option of a component is an input, or the density its host directive takes', () => {
  // Dialogs and sheets take their options when they open (`SheetConfig`), not as inputs.
  const opened = new Set(['dialog', 'side-sheet', 'bottom-sheet']);
  for (const entry of MANIFEST) {
    const code = source(entry.name);
    for (const name of Object.keys(entry.options)) {
      if (opened.has(entry.name)) {
        assert.match(code, new RegExp(`\\b${name}\\b`), `${entry.name}.${name}`);
      } else if (entry.name === 'density' && name === 'density') {
        assert.match(code, /readonly kDensity = input\b/);
        assert.match(code, /readonly keanuDensity = input\b/);
      } else if (name === 'density') {
        assert.match(code, /inputs: \['keanuDensity: density'\]/, `${entry.name}.density`);
      } else {
        assert.match(code, new RegExp(`readonly ${name} = (input|model)\\b`), `${entry.name}.${name}`);
      }
    }
  }
});
