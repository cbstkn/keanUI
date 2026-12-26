import { bindings } from './bindings.mjs';
import { components } from './components.mjs';
import data from './data.mjs';
import { angularFiles, canDisable } from './example.mjs';
import { glyph } from './icons.mjs';
import { copy } from './messages.mjs';
import { icon } from './tiles.mjs';

const tasks = {
  contact: ['Inviare una richiesta', 'Send a request', ['field', 'field-error', 'button', 'notice']],
  browse: ['Cercare in un elenco', 'Search a list', ['page-header', 'field', 'table', 'empty-state', 'skeleton', 'notice']],
  offers: ['Confrontare offerte', 'Compare offers', ['card', 'status-chip', 'button']],
  options: ['Scegliere servizi extra', 'Select extra services', ['choice', 'button']],
  edit: ['Modificare in un dialogo', 'Edit in a dialog', ['dialog', 'field', 'field-error', 'button', 'notice']],
  reports: ['Leggere indicatori', 'Read key figures', ['page-header', 'kpi', 'skeleton', 'notice']],
  upload: ['Allegare un file', 'Attach a file', ['button', 'progress', 'notice']],
  settings: ['Attivare una preferenza', 'Toggle a preference', ['switch', 'notice']],
  chat: ['Consultare un assistente', 'Ask an assistant', ['assistant']],
};
const names = new Map(components.map(item => [item.id, item]));
const labels = { angular: 'Angular', react: 'React', html: 'HTML' };
const storageKey = 'catalogue.list';
const temporary = ['Lista disponibile solo in questa scheda.', 'List available in this tab only.'];
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const translate = lang => (it, en) => lang === 'it' ? it : en;

// Keep only preview choices. Language and target framework follow the catalogue.
const manifest = Object.fromEntries(data.manifest.map(item => [item.name, item.options]));
const common = {
  style: data.styles, theme: ['light', 'dark'], brand: ['default', 'harbor', 'meadow'],
  density: manifest.button.density.values,
};
const flag = ['true', 'false'];
const variants = {
  'courtesy-page': {status: manifest['courtesy-page'].status.values},
  scene: {sceneLayout: manifest.scene.layout.values},
  carousel: {pageLayout: manifest.carousel.layout.values},
  card: {surface: manifest.card.surface.values, padding: manifest.card.padding.values},
  assistant: {layout: manifest.assistant.layout.values},
  sidebar: {collapsed: flag}, 'page-header': {stacked: flag},
};
function choices(id, state) {
  const allowed = {...common, ...variants[id]};
  if (canDisable.includes(id)) allowed.disabled = flag;
  return Object.fromEntries(Object.entries(allowed).filter(([key, values]) => values.includes(state?.[key]))
    .map(([key]) => [key, state[key]]));
}

let stored = true;
let selected = 0;
let use = 'code';
let htmlFor;
let rows = [];

// A position can change while another tab edits a repeated field.
const rowKey = () => window.crypto.getRandomValues(new Uint32Array(2)).join('-');

function readList() {
  // A failed write leaves a newer copy in memory.
  if (!stored) return false;
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(saved)) return false;
    const current = rows[selected]?.key;
    const keys = new Set();
    rows = saved.filter(item => names.has(item?.id)).map(item => {
      const key = typeof item.key === 'string' && /^\d{1,10}-\d{1,10}$/.test(item.key) && !keys.has(item.key) ? item.key : rowKey();
      keys.add(key);
      return {
        key, id: item.id, options: choices(item.id, item.options),
        task: typeof item.task === 'string' && Object.hasOwn(tasks, item.task) ? item.task : '',
        role: typeof item.role === 'string' ? item.role.slice(0, 80) : '',
      };
    });
    selected = Math.max(0, rows.findIndex(row => row.key === current));
    return true;
  } catch {
    stored = false;
    return false;
  }
}
readList();

export function watchList(callback) {
  window.addEventListener('storage', event => {
    if ((event.key === storageKey || event.key === null) && readList()) callback();
  });
}

function save() {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(rows));
    stored = true;
  } catch { stored = false; }
  return stored;
}

export function listCount() {
  return rows.length;
}

export function addToList(id, state) {
  if (!names.has(id)) return false;
  readList();
  if (state.mode === 'html') htmlFor = state.framework;
  selected = rows.length;
  rows.push({ key: rowKey(), id, options: choices(id, state), task: '', role: '' });
  return save();
}

function target(state) {
  return htmlFor === state.framework ? 'html' : state.framework;
}

function snippets(state, codeFor) {
  return rows.map(({id, options}) => codeFor(id, { ...state, ...options, framework: target(state) }));
}

function htmlNote(id, t) {
  return id === 'field-error'
    ? t('HTML · Errore incluso nel campo keanu-web-field, senza tag autonomo.', 'HTML · Error included in the field keanu-web-field, no separate tag.')
    : t('Senza adattatore HTML', 'No HTML adapter');
}

function instructions(state, code) {
  const t = translate(state.lang);
  const framework = target(state);
  const lines = rows.map(({id, options, task, role}, i) => {
    const goal = task ? tasks[task][Number(state.lang === 'en')] : '';
    const variant = Object.entries(options).map(([key, value]) => key + '=' + value).join(', ');
    const recipe = bindings[id].recipe;
    return [i + 1 + '. ' + id, framework === 'angular' && bindings[id].angular, goal, role && JSON.stringify(role), variant,
      recipe && framework !== 'html' && 'recipes.' + recipe,
      code[i] ? t(...bindings[id].host) : htmlNote(id, t)].filter(Boolean).join(' · ');
  });
  return [
    use === 'refactor'
      ? t('Usa $keanu-refactor. Prima di cambiare il frontend, censisci percorsi, controlli e test. Conserva selettori, permessi, dati, stato e callback. Confronta prima e dopo in una copia privata e attendi l’approvazione della revisione.',
        'Use $keanu-refactor. Inventory routes, controls and tests first. Preserve selectors, permissions, data, state and callbacks. Compare before and after in a private copy and wait for approval of the revision.')
      : t('Usa $keanu-ui per creare una pagina con questi componenti.', 'Use $keanu-ui to build a page with these components.'),
    t('Destinazione', 'Target') + ' · ' + labels[framework] + '. ' +
      t('Verifica gli export e leggi setup e components[id].adapters.', 'Check exports and read setup and components[id].adapters.') +
      framework + (framework === 'angular' ? '.files' : '.code') +
      t(' in web/catalogue/dist/guide.json. Carica lo stile globale una sola volta.', ' in web/catalogue/dist/guide.json. Load global styles once.'),
    t('Mantieni ogni ruolo separato. I testi tra virgolette sono etichette. Evita di duplicare i controlli già inclusi nelle pagine.',
      'Keep each role separate. Quoted text is a label. Avoid duplicating controls already included in pages.'),
    framework === 'angular' && t('Per ogni esempio separa il template HTML dal TypeScript. Mantieni gli import Keanu e gli attributi indicati nella lista.',
      'Keep each HTML template separate from its TypeScript. Preserve the Keanu imports and the attributes listed below.'),
    framework === 'html' && t('Usa solo i tag documentati. Segnala le lacune HTML e includi elements.css ed elements.mjs una sola volta.',
      'Use only documented tags. Flag HTML gaps and include elements.css and elements.mjs once.'),
    rows.some(row => row.id === 'table') && t('Filtra localmente solo dati completi. Per pagine remote mantieni ricerca e totale sul server.',
      'Only filter complete datasets locally. Keep search and totals on the server for remote pages.'),
    '', ...lines, '',
    t('Verifica italiano e inglese, tastiera, 320 px, tema chiaro e scuro.', 'Check Italian and English, keyboard, 320 px, light and dark themes.'),
  ].filter(line => line !== false).join('\n');
}

export function listView({state, url, codeFor}) {
  const t = translate(state.lang);
  const framework = target(state);
  const code = snippets(state, codeFor);
  const name = id => names.get(id)[state.lang][0];
  const options = (values, active) => Object.entries(values).map(([key, label]) =>
    `<option value="${key}" ${key === active ? 'selected' : ''}>${label}</option>`).join('');
  const tasksMenu = `<details class="list-tasks" ${rows.length ? '' : 'open'}>
    <summary>${t('Aggiungi per attività', 'Add by task')}${glyph('chevron')}</summary>
    <div>${Object.entries(tasks).map(([key, task]) => `<button type="button" data-task="${key}">${t(...task)}${icon('add')}</button>`).join('')}</div>
  </details>`;
  const header = `<div class="list-heading"><h1>${t('La mia lista', 'My list')}</h1>
    <a href="${url('overview')}">${icon('add')}${t('Sfoglia il catalogo', 'Browse catalogue')}</a></div>
    <p class="lead">${rows.length ? t('Seleziona un componente per copiarne il codice. I ruoli aiutano l’AI a distinguere gli utilizzi.', 'Select a component to copy its code. Roles help AI distinguish repeated uses.')
      : t('Scegli un’attività per iniziare o aggiungi singoli componenti dal catalogo.', 'Start with a task or add individual components from the catalogue.')}</p>`;
  if (!rows.length) return header + tasksMenu;
  const current = rows[selected];
  const recipe = bindings[current.id].recipe;
  const available = code.filter(Boolean).length;
  const output = use === 'code' ? code[selected] : instructions(state, code);
  const files = use === 'code' && framework === 'angular' && angularFiles(output);
  const copyButton = (id, name = '') => `<button type="button" class="list-copy" id="${id}" aria-controls="${id.replace('copy', 'output')}"
    aria-label="${t('Copia', 'Copy')}${name && ' ' + name}">${icon('copy')}${t('Copia', 'Copy')}</button>`;
  const block = (text, id = 'list-output') => `<pre id="${id}" tabindex="0">${escape(text)}</pre>`;
  return header + `<div class="list-work">
    <section aria-label="${t('Componenti scelti', 'Selected components')}">
      ${tasksMenu}
      <ol>${rows.map(({key, id, options, task, role}, index) => {
        const label = (index + 1) + ' · ' + name(id);
        const context = [task && t(...tasks[task]), options.style, options.layout, options.disabled === 'true' && t('Disabilitato', 'Disabled')].filter(Boolean).join(' · ');
        return `<li data-list-row="${id}" ${selected === index ? 'data-current' : ''}>
          <div class="list-line">
            <button type="button" data-show aria-pressed="${selected === index}">${label}</button>
            <a href="${url(id, { ...options, mode: framework === 'html' && code[index] ? 'html' : 'preview' })}" aria-label="${t('Apri', 'Open')} · ${label}">${t('Apri', 'Open')}${icon('arrow-forward')}</a>
          </div>
          ${context ? `<small>${context}</small>` : ''}
          ${!code[index] ? `<p class="list-gap">${htmlNote(id, t)}</p>` : ''}
          <div class="list-line">
            <input id="list-role-${key}" maxlength="80" autocomplete="off" placeholder="${t('Ruolo facoltativo', 'Optional role')}" aria-label="${t('Ruolo', 'Role')} · ${label}" value="${escape(role)}">
            <button type="button" data-duplicate title="${t('Duplica', 'Duplicate')}" aria-label="${t('Duplica', 'Duplicate')} · ${label}">${icon('copy')}</button>
            <button type="button" data-remove title="${t('Rimuovi', 'Remove')}" aria-label="${t('Rimuovi', 'Remove')} · ${label}">${glyph('close')}</button>
          </div>
        </li>`;
      }).join('')}</ol>
      <p class="list-note">${stored ? t('Lista salvata in questo browser. Usa solo etichette senza dati personali.', 'Saved in this browser. Keep personal data out of labels.') : t(...temporary)}</p>
    </section>
    <section class="list-panel" aria-label="${t('Usa la lista', 'Use the list')}">
      <div class="list-controls">
        <label>${t('Tecnologia', 'Technology')}<select id="list-framework">${options(labels, framework)}</select></label>
        <label>${t('Uso', 'Use')}<select id="list-use">${options({code: t('A mano', 'By hand'), new: t('AI · Da zero', 'AI · New page'), refactor: 'AI · Refactoring'}, use)}</select></label>
      </div>
      <p id="list-coverage" role="status">${available} / ${rows.length} ${t('esempi disponibili per', 'examples available for')} ${labels[framework]}</p>
      <div class="list-line"><h2>${use === 'code' ? (selected + 1) + ' · ' + name(current.id) : t('Istruzioni per l’AI', 'AI instructions')}</h2>
        ${output && !files ? copyButton('list-copy') : ''}</div>
      ${use === 'code' && output ? `<p>${framework === 'html' ? t('Carica elements.css ed elements.mjs una sola volta.', 'Load elements.css and elements.mjs once.')
        : t(...bindings[current.id].host)}</p>` : ''}
      ${files ? `<div class="list-line"><strong>Angular · example.html</strong>${copyButton('list-copy', 'example.html')}</div>
        ${block(files.html)}
        <div class="list-line"><strong>Angular · example.ts</strong>${copyButton('list-copy-ts', 'example.ts')}</div>
        ${block(files.ts, 'list-output-ts')}` : output ? block(output)
        : `<p class="list-gap">${htmlNote(current.id, t)}</p>`}
      ${use === 'code' && framework !== 'html' ? `<div class="list-line"><a href="${url('setup', {...current.options, recipe: 'install'})}">${t('Configurazione', 'Setup')}</a>
        ${recipe ? `<a href="${url('setup', {...current.options, recipe})}">${t(...copy[recipe])}${icon('arrow-forward')}</a>` : ''}</div>` : ''}
    </section>
  </div>`;
}

export function bindList({state, url, codeFor, refresh, notify}) {
  const t = translate(state.lang);
  const root = document.querySelector('[data-view="list"]');
  const focus = selector => {
    refresh();
    root.querySelector(selector)?.focus();
  };
  for (const button of root.querySelectorAll('[data-task]')) button.onclick = () => {
    const task = button.dataset.task;
    readList();
    selected = rows.length;
    for (const id of tasks[task][2]) rows.push({key: rowKey(), id, task, options: choices(id, state), role: ''});
    save();
    focus('[data-current] input');
  };
  if (!rows.length) return;
  root.querySelector('#list-framework').onchange = ({target: select}) => {
    htmlFor = select.value === 'html' ? state.framework : undefined;
    if (!htmlFor && select.value !== state.framework) window.location.hash = url('list', {framework: select.value});
    else focus('#list-framework');
  };
  root.querySelector('#list-use').onchange = ({target: select}) => {
    use = select.value;
    focus('#list-use');
  };
  const output = root.querySelector('#list-output');
  root.querySelectorAll('[data-list-row]').forEach((row, i) => {
    row.querySelector('input').oninput = ({target}) => {
      rows[i].role = target.value;
      if (!save()) root.querySelector('.list-note').textContent = t(...temporary);
      if (use !== 'code') output.textContent = instructions(state, snippets(state, codeFor));
    };
    row.querySelector('[data-show]').onclick = () => {
      selected = i;
      use = 'code';
      focus('#list-output');
      if (!root.querySelector('#list-output')) root.querySelector('#list-framework').focus();
    };
    row.querySelector('[data-duplicate]').onclick = () => {
      rows.splice(i + 1, 0, {...rows[i], key: rowKey(), role: ''});
      selected = i + 1;
      save();
      focus('[data-current] input');
    };
    row.querySelector('[data-remove]').onclick = () => {
      rows.splice(i, 1);
      selected = Math.max(0, Math.min(selected - Number(i < selected), rows.length - 1));
      save();
      focus(rows.length ? `[data-list-row]:nth-child(${Math.min(i + 1, rows.length)}) [data-remove]` : 'summary');
    };
  });
  for (const button of root.querySelectorAll('.list-copy')) button.onclick = async () => {
    const target = root.querySelector('#' + button.getAttribute('aria-controls'));
    try {
      await navigator.clipboard.writeText(target.textContent);
      notify(t(...copy.done));
    } catch {
      target.focus();
      window.getSelection().selectAllChildren(target);
      notify(t(...copy.manual));
    }
  };
}
