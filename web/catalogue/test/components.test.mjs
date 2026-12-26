import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

import { MANIFEST, partClass } from '../../core/ui-core/src/manifest.ts';
import { components, setup, courtesyExample } from '../components.mjs';
import { bindings } from '../site/bindings.mjs';
import { angularFiles, canDisable, configuredExample } from '../site/example.mjs';
import { recipes } from '../site/recipes.mjs';
import { inventoryEntry } from '../site/inventory.mjs';

test('each component has one card, a group and copy in both languages', () => {
  const ids = MANIFEST.map(({ name }) => name);
  assert.deepEqual(components.map(({ id }) => id).sort(), ids.sort());
  const groups = ['pages', 'actions', 'forms', 'layout', 'feedback', 'data', 'assistant'];
  for (const { id, group, it, en } of components) {
    assert.ok(groups.includes(group), id);
    for (const copy of [it, en]) {
      assert.equal(copy.length, 2, id);
      for (const text of copy) assert.ok(text.trim(), id);
    }
    assert.notEqual(it[1], en[1], id);
  }
});

test('the MCP recipe connects both adapters to scoped client requests', () => {
  for (const framework of ['angular', 'react']) {
    assert.match(recipes.mcp[framework], /createMcpHost/);
    assert.match(recipes.mcp[framework], /mcp\.onElicit/);
    assert.match(recipes.mcp[framework], /mcp.openApp/);
  }
});

test('every component names its actual bindings and explains which side owns its behaviour', () => {
  assert.deepEqual(Object.keys(bindings).sort(), MANIFEST.map(item => item.name).sort());
  for (const component of components) {
    const row = bindings[component.id];
    for (const framework of ['angular', 'react']) {
      assert.ok(row[framework] && component[framework].includes(row[framework]), component.id + ' ' + framework);
    }
    for (const text of [row.automatic, row.host]) {
      assert.equal(text.length, 2);
      assert.notEqual(text[0], text[1]);
      assert.ok(text.every(sentence => sentence.trim().length > 8), component.id);
    }
  }
  for (const binding of Object.values(bindings)) {
    if (binding.recipe) assert.ok(recipes[binding.recipe], binding.recipe);
  }
  for (const feature of ['DataTable','Autocomplete','Filters','Upload','DragDrop','Preferences','Theme','Hotkeys']) {
    assert.ok(Object.values(recipes).some(({angular,react}) =>
      angular.includes('inject'+feature) && react.includes('use'+feature)), feature);
  }
});

test('inventory translations and links resolve for every row of the design study', () => {
  const study = new URL('../../../docs/research/2026-12/ui-2026/', import.meta.url);
  const matrix = readFileSync(new URL('inventory.md', study), 'utf8').split('## Totals')[0];
  let group;
  let count = 0;
  for (const line of matrix.split('\n')) {
    if (line.startsWith('## ')) group = line.slice(3);
    if (!line.startsWith('| ') || line.startsWith('| Component |')) continue;
    const name = line.split('|')[1].trim();
    const { it, component, screen } = inventoryEntry(group, name);
    assert.ok(it.trim(), name);
    if (component !== null) assert.ok(components.some(entry => entry.id === component), name);
    if (screen !== null) {
      for (const device of ['desktop', 'phone']) for (const theme of ['light', 'dark']) {
        assert.ok(existsSync(new URL(`screens/${screen}-${device}-${theme}.png`, study)), name);
      }
    }
    count++;
  }
  assert.equal(count, 116);
  assert.equal(inventoryEntry('Inputs', 'Combobox / autocomplete').component, 'combobox');
  assert.equal(inventoryEntry('Overlays', 'Bottom sheet').component, 'bottom-sheet');
  assert.equal(inventoryEntry('Screens', 'MFA').screen, 'screen-auth');
});

test('copying a control keeps the example selections and disabled year', () => {
  for (const framework of ['angular', 'react', 'html']) {
    const example = id => configuredExample(components.find(item => item.id === id), {framework});
    for (const id of ['choice','switch', ...framework === 'html' ? [] : ['choices']]) {
      assert.match(example(id), framework === 'react' ? /defaultChecked/ : /\bchecked\b/);
    }
    assert.match(example('choice'), /Notification on the phone/);
    assert.match(example('switch'), /Read the answers aloud/);
    const period = example('segmented-control');
    assert.match(period, /Day[\s\S]*Week[\s\S]*Month[\s\S]*Year/);
    assert.match(period, framework === 'html' ? /"week" checked/ : /(?:= |useState\()'week'/);
    assert.match(period, /year.*disabled|disabled.*year/);
  }
});

for (const framework of ['angular', 'react']) {
  const snippet = id => components.find(entry => entry.id === id)[framework];

  test(`${framework} assistant connects the host to each branch, source and suggestion`, () => {
    const example = snippet('assistant');
    assert.equal(example.match(/layout="chat"/g)?.length, 1);
    for (const field of ['summary', 'tools', 'sources', 'detail', 'suggestions', 'branch', 'position', 'total']) {
      assert.ok(example.includes(field), field);
    }
    for (const action of ['edit', 'fork', 'retry', 'previous', 'next', 'feedback']) {
      assert.ok(example.includes(`'${action}'`), action);
    }
    for (const event of ['send', 'action']) {
      const handler = framework === 'angular' ? `(${event})` : 'on' + event[0].toUpperCase() + event.slice(1);
      assert.ok(example.includes(handler + '='), handler);
    }
  });

  test(`${framework} layout examples connect the header actions and sidebar navigation`, () => {
    const header = snippet('page-header');
    assert.match(header, /phoneDetails/);
    assert.match(header, /icon="filter"/);
    assert.match(header, /icon="add"/);
    assert.match(header, /keanu-select/);
    assert.match(header, /keanu-input/);
    const sidebar = snippet('sidebar');
    assert.match(sidebar, framework === 'angular' ? /\(navigate\)=/ : /onNavigate=/);
    assert.match(sidebar, /preventDefault\(\)/);
    assert.match(sidebar, /collapsed/);
    assert.match(sidebar, /current/);
    assert.match(sidebar, /"keanu-workspace"/);
    assert.match(sidebar, /"keanu-workspace-body"/);
    assert.match(sidebar, framework === 'angular' ? /<div kPageHeader/ : /<PageHeader/);
  });

  test(`${framework} setup uses the workspace, a theme and provider`, () => {
    const code = setup[framework];
    assert.match(code, /pnpm install --frozen-lockfile/);
    assert.ok(code.includes(`./web/${framework}/gallery`));
    assert.match(code, /@keanui\/design\/scss\/brands/);
    assert.match(code, /@include presets\.tokens\(\)/);
    assert.match(code, /data-keanu-style="quiet"/);
    assert.match(code, framework === 'angular' ? /provideKeanuUi/ : /UiProvider/);
  });

  test(`${framework} examples use the public package or the native control's class`, () => {
    const pkg = framework === 'angular' ? '@keanui/ui' : '@keanui/ui-react';
    for (const component of components) {
      const entry = MANIFEST.find(({ name }) => name === component.id);
      const expected = entry?.markup === 'application' ? partClass(entry, 'root') : `from '${pkg}'`;
      assert.ok(component[framework].includes(expected), component.id);
    }
  });

  test(`${framework} snippets compile against the same libraries as the gallery`, async () => {
    // Serve each snippet as an in-memory source file under the gallery, so package resolution
    // uses its own framework and the actual built public API without changing the gallery.
    const gallery = fileURLToPath(new URL(`../../${framework}/gallery/`, import.meta.url));
    const angular = framework === 'angular';
    const sources = new Map(components.map((entry) => [
      join(gallery, 'src', `example-${entry.id}.${angular ? 'ts' : 'tsx'}`), entry[framework],
    ]));
    for (const item of components.filter(item => canDisable.includes(item.id))) {
      sources.set(join(gallery, 'src', `disabled-${item.id}.${angular ? 'ts' : 'tsx'}`),
        configuredExample(item, {framework, disabled: 'true'}));
    }
    for (const [id, recipe] of Object.entries(recipes)) {
      sources.set(join(gallery, 'src', `recipe-${id}.${angular ? 'ts' : 'tsx'}`), recipe[framework]);
    }
    // The catalogue changes the layout attribute when a developer selects a different example.
    for (const layout of MANIFEST.find(entry => entry.name === 'assistant').options.layout.values) {
      if (layout === 'chat') continue;
      sources.set(join(gallery, 'src', `assistant-${layout}.${angular ? 'ts' : 'tsx'}`),
        snippet('assistant').replace('layout="chat"', `layout="${layout}"`));
    }
    for (const status of MANIFEST.find(entry => entry.name === 'courtesy-page').options.status.values) {
      sources.set(join(gallery, 'src', `courtesy-${status}.${angular ? 'ts' : 'tsx'}`), courtesyExample(framework, status));
    }
    const options = {
      strict: true, exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true, noUnusedLocals: true,
      noEmit: true, skipLibCheck: true, target: ts.ScriptTarget.ES2023, types: [],
      module: ts.ModuleKind.Preserve, jsx: ts.JsxEmit.ReactJSX,
      experimentalDecorators: true, strictTemplates: true, basePath: gallery,
      // Resolve the optional packages the galleries themselves do not import.
      paths: {
        '@keanui/agent-core/mcp': [join(gallery, '../../core/agent-core/dist/mcp/index.d.ts')],
        ...(angular
        ? { '@angular/forms': [join(gallery, '../ui/node_modules/@angular/forms/types/forms.d.ts')] }
        : { '@keanui/agent-ui-react': [join(gallery, '../agent-ui/dist/index.d.ts')] }),
      },
    };
    // Compile the actual files people copy, with each pair in its own directory.
    const templates = new Map();
    if (angular) {
      for (const [path, source] of [...sources]) {
        const {html, ts} = angularFiles(source);
        const folder = path.slice(0, -3);
        sources.set(join(folder, 'example.ts'), ts);
        templates.set(join(folder, 'example.html'), html);
      }
    }
    const host = ts.createCompilerHost(options);
    const exists = host.fileExists;
    host.fileExists = file => templates.has(file) || sources.has(file) || exists(file);
    const read = host.readFile;
    host.readFile = (file) => sources.get(file) ?? templates.get(file) ?? read(file);
    const rootNames = [...sources.keys()];
    let diagnostics;
    if (angular) {
      const { createProgram } = await import(createRequire(join(gallery, 'package.json')).resolve('@angular/compiler-cli'));
      const program = createProgram({ rootNames, options, host });
      diagnostics = [...program.getTsSyntacticDiagnostics(), ...program.getTsSemanticDiagnostics(),
        ...program.getNgStructuralDiagnostics(), ...program.getNgSemanticDiagnostics()];
    } else {
      diagnostics = ts.getPreEmitDiagnostics(ts.createProgram({ rootNames, options, host }));
    }
    assert.equal(ts.formatDiagnostics(diagnostics, host), '');
  });
}

test('each added topic has a reference, a unique ID and evidence matching its status',async()=>{
  const { extensions } = await import('../site/extensions.mjs');
  const { categories } = await import('../site/messages.mjs');
  const root = new URL('../../../',import.meta.url);
  const ids = new Set();
  for (const {id,group,it,en,source,evidence,status,component} of extensions) {
    assert.ok(!ids.has(id) && /^[a-z0-9-]+$/.test(id),id);
    ids.add(id);
    assert.ok(categories[group] && it.trim() && en.trim(), id);
    assert.equal(new URL(source).protocol,'https:',id);
    assert.ok(['shared','angular','react','core','planned'].includes(status),id);
    if (status==='planned') assert.equal(evidence,null,id);
    else assert.ok(evidence && existsSync(new URL(evidence,root)),id);
    if (component) assert.ok(components.some(entry=>entry.id===component),id);
  }
  assert.ok(ids.size>0);
});

test('the design study links Card to both reusable surfaces in the offline guide', async () => {
  const { buildGuide } = await import('../guide.mjs');
  const { availability } = await import('../site/availability.mjs');
  const row = inventoryEntry('Data display', 'Card');
  assert.equal(row.component, 'card');
  assert.equal(availability('Data display', 'Card', row), 'shared');
  const { card, assistant } = buildGuide(MANIFEST).components;
  assert.equal(card.adapters.angular.binding, 'kCard');
  assert.equal(card.adapters.react.binding, 'Card');
  for (const adapter of Object.values(card.adapters)) {
    assert.match(adapter.code, /surface="panel" padding="standard"/);
  }
  for (const locale of ['it', 'en']) {
    assert.match(assistant[locale].automatic, /Card/);
    assert.match(assistant[locale].automatic, /Button/);
  }
});

test('page compositions, consent and carousel map real tasks to both adapters', async () => {
  const { extensions } = await import('../site/extensions.mjs');
  const { buildGuide } = await import('../guide.mjs');
  assert.equal(inventoryEntry('Screens', 'Sign in').component, 'login-page');
  assert.equal(inventoryEntry('Data display', 'Carousel').component, 'carousel');
  for (const [id,component] of [
    ['password-reveal','password-field'],['cookie-consent','consent'],['courtesy-page','courtesy-page'],
  ]) {
    const row = extensions.find(item=>item.id === id);
    assert.equal(row.status, 'shared');
    assert.equal(row.component, component);
  }
  const guide = buildGuide(MANIFEST).components;
  for (const framework of ['angular','react']) {
    const code = id=>guide[id].adapters[framework].code;
    assert.equal(guide['password-field'].recipe, 'validation');
    assert.match(code('password-field'), /type="password"/);
    assert.match(code('password-field'), /showLabel=/);
    assert.match(code('password-field'), /hideLabel=/);
    assert.match(code('login-page'), /signIn|onSignIn/);
    assert.match(code('login-page'), /layout="poster"/);
    assert.match(code('courtesy-page'), /keanu-carousel|Carousel/);
    assert.match(courtesyExample(framework, '500'), /keanu-support-code|SupportCode/);
    assert.doesNotMatch(code('login-page'), /localStorage|sessionStorage|console\.|fetch\(/);
    assert.match(code('consent'), /createConsent/);
    assert.match(code('carousel'), /layout="feature"/);
    assert.match(code('courtesy-page'), /404/);
  }
});

test('the inventory distinguishes missing controls from partial and working equivalents', async () => {
  const { extensions } = await import('../site/extensions.mjs');
  for (const id of ['selection-list', 'inline-edit', 'tree-select', 'image-compare', 'input-mask', 'rich-text']) {
    const row = extensions.find(item => item.id === id);
    assert.equal(row?.status, 'planned', id);
    assert.equal(row.component, null);
  }
  assert.equal(extensions.find(item => item.id === 'list-panel')?.status, 'core');
});

test('angularFiles separates the template from each complete example and recipe and keeps configuration', () => {
  for (const {angular} of [...components, ...Object.values(recipes)]) {
    const files = angularFiles(angular);
    assert.ok(files?.html.startsWith('<') || files?.html.startsWith('@'), angular);
    assert.match(files.ts, /templateUrl: '\.\/example\.html'/);
    assert.doesNotMatch(files.ts, /\btemplate:/);
    assert.match(files.ts, /export class/);
  }
  const button = components.find(item => item.id === 'button');
  const disabled = configuredExample(button, {framework: 'angular', disabled: 'true'});
  assert.match(angularFiles(disabled).html, /<button [^>]*disabled/);
  for (const code of [setup.angular, button.react, '<keanu-web-button></keanu-web-button>', '', null]) {
    assert.equal(angularFiles(code), null);
  }
});

test('Angular examples expose short selectors, host markup and copyable files in the AI guide', async () => {
  const { buildGuide } = await import('../guide.mjs');
  const catalogue = buildGuide(MANIFEST).components;
  for (const [id, selector] of Object.entries({
    button: 'kButton', table: 'kTable', card: 'kCard', pager: 'kPager', 'page-header': 'kPageHeader',
    sidebar: 'kSidebar', assistant: 'kAssistant', 'date-picker': 'kDatePicker',
  })) {
    const { angular, react, html } = catalogue[id].adapters;
    assert.equal(angular.binding, selector);
    assert.ok(angular.files.html.includes(selector));
    assert.match(angular.files.ts, /templateUrl: '\.\/example\.html'/);
    assert.ok(!react.files && !html?.files);
  }
  const button = catalogue.button.adapters.angular;
  assert.match(button.files.html, /kButton variant="primary" icon="add">New project<\/button>/);
  assert.doesNotMatch(button.files.html, /keanu-button/);
  const table = catalogue.table.adapters.angular.files.html;
  assert.match(table, /<div kTable /);
  assert.match(table, /<ng-template kCell=/);
  for (const {id, angular} of components) {
    assert.doesNotMatch(angular, /<keanu-|\bkeanu[A-Z]\w*\b|class="keanu-button(?:[ "-])/, id);
    if (canDisable.includes(id)) {
      const configured = configuredExample({id, angular}, { framework: 'angular', disabled: 'true' });
      assert.notEqual(configured, angular, id);
    }
  }
});
