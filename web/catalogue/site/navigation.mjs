import { guidance, tags } from './guidance.mjs';
import { bindings } from './bindings.mjs';
import { copy, styleNotes } from './messages.mjs';
import { recipes } from './recipes.mjs';
import { components } from './components.mjs';
import { componentIcon } from './tiles.mjs';
import { glyph } from './icons.mjs';

const $ = selector => document.querySelector(selector);
const narrow = window.matchMedia('(max-width:920px)');
const savedKey = 'catalogue.saved';
const collapsed = new Set();
const saved = new Set();
let hiddenRail = false;
let storageAvailable = true;
try {
  const values = JSON.parse(window.localStorage.getItem(savedKey) || '[]');
  for (const {id} of components) if (Array.isArray(values) && values.includes(id)) saved.add(id);
} catch {
  storageAvailable = false;
}

export const isSaved = id => saved.has(id);
export function saveButton(id, t, label) {
  const name = t(saved.has(id) ? 'unsave' : 'save');
  return `<button type="button" class="save" data-save="${id}" aria-label="${name} · ${label}" title="${name}" aria-pressed="${saved.has(id)}">${glyph('star')}</button>`;
}

export function updateSaved(id, t, label) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try {
    if (saved.size) window.localStorage.setItem(savedKey, JSON.stringify([...saved]));
    else window.localStorage.removeItem(savedKey);
  }
  catch { storageAvailable = false; }
  $('#saved-count').textContent = saved.size;
  document.querySelectorAll(`[data-save="${id}"]`).forEach(button=>{
    button.title = t(saved.has(id) ? 'unsave' : 'save');
    button.setAttribute('aria-label', button.title + ' · ' + label);
    button.setAttribute('aria-pressed',String(saved.has(id)));
  });
  return storageAvailable;
}

function drawer(open, focus = false) {
  const mobile = narrow.matches;
  if (!mobile) hiddenRail = !open;
  document.body.classList.toggle('menu',mobile && open);
  document.body.classList.toggle('retracted',!mobile && !open);
  $('#menu').setAttribute('aria-expanded',String(open));
  $('#menu').title = open ? $('#menu').dataset.close : $('#menu').dataset.open;
  $('#menu').setAttribute('aria-label',$('#menu').title);
  $('#content').inert = mobile && open;
  $('#shade').hidden = !(mobile && open);
  if (focus) $(open ? '#search' : '#menu').focus();
}

const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const tasks = {
  'login-page': ['accesso con password', 'accedere con password', 'sign in with password'],
  'password-field': ['mostrare la password', 'show password', 'hide password'],
  field: ['modulo di contatto', 'inviare una richiesta', 'contact form', 'send a request', 'email', 'textarea'],
  'field-error': ['errore di validazione', 'validation error'],
  choice: ['salvare una preferenza', 'save a preference', 'scegliere servizi extra', 'select extra services'],
  switch: ['attivare una preferenza', 'toggle a preference', 'applicare subito una preferenza', 'apply a setting immediately'],
  table: ['cercare in un elenco', 'search a list', 'cercare tra le righe', 'search rows', 'ordinare righe', 'sort rows'],
  card: ['confrontare offerte', 'compare offers'],
  dialog: ['modificare in un dialogo', 'edit in a dialog'],
  kpi: ['leggere indicatori', 'read key figures', 'mostrare una metrica', 'show a metric', 'dashboard'],
  assistant: ['consultare un assistente', 'ask an assistant', 'chiedere aiuto', 'ask for help', 'chat'],
  upload: ['allegare un file', 'attach a file'],
};

// These helpers belong to snippets rather than individual catalogue entries.
const legacySelectors = {
  kCell:'keanuCell', kField:'keanuField', kDataTable:'keanu-data-table', kAgentAssistant:'keanu-agent-assistant',
};

function apiNames(source) {
  const imports = [...source.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]@keanui\//g)]
    .flatMap(([,names]) => names.split(',').map(name => name.trim()));
  const selectors = source.match(/\b(?:keanu-[\w-]+|k(?:eanu)?[A-Z]\w*)/g) ?? [];
  const aliases = selectors.map(selector => legacySelectors[selector]).filter(Boolean);
  return [...imports, ...selectors, ...aliases].map(normalize);
}

const componentIndex = components.map(item => {
  const {id,it,en} = item;
  const {angular,angularAliases = [],react} = bindings[id];
  const names = [id,it[0],en[0],angular,...angularAliases,react,...(tasks[id] ?? [])].map(normalize);
  if (tags[id]) names.push('keanu-web-' + tags[id]);
  const apis = [...apiNames(item.angular), ...apiNames(item.react)];
  // Login imports Carousel, but a search for KeanuCarousel should open Carousel itself.
  names.push(...apis.filter(api => api.replace(/^keanu/,'').replaceAll('-','') === id.replaceAll('-','')));
  const keywords = normalize([...names,...apis,it[1],en[1],...guidance[id].when].join(' '));
  return {id,it,en,group:item.group,names,keywords};
});

const integrations = Object.entries(recipes).map(([recipe,sources]) => ({
  recipe, lead:[...copy[recipe],...sources.lead,...(tasks[recipe] ?? [])].map(normalize),
  angular:apiNames(sources.angular), react:apiNames(sources.react),
}));

// Treat pasted markup as text and keep attribute values out of the inventory URL.
function searchTerm(input) {
  const tag = input.match(/^<([\w-]+)\b([^>]*)/);
  if (tag) {
    if (/^keanu-|^[A-Z]/.test(tag[1])) return tag[1];
    return tag[2].match(/\bk(?:eanu)?[A-Z]\w*/)?.[0] ?? tag[2].match(/\bkeanu-[\w-]+/)?.[0] ?? tag[1];
  }
  return input.match(/^\w*\[(k\w+)\]$/i)?.[1] ??
    input.match(/^import\s*\{\s*(\w+)/)?.[1] ?? input.replace(/\(\)$/,'');
}

function searchBox({groups,t,state,view,url,link,rows}) {
  const search = $('#search');
  const results = $('#results');
  const art = {button:'button',sidebar:'panel',table:'table',switch:'switch',assistant:'spark'};
  function filter() {
    const query = searchTerm(search.value.trim());
    const term = normalize(query);
    const words = term.split(/\s+/);
    $('#quick').hidden = Boolean(term);
    $('#rail-links').scrollTop = 0;
    // A neighbouring guide might mention this name. Keep Enter on the requested component.
    const exact = term && componentIndex.find(item => item.names.includes(term));
    const ordered = exact ? [exact.group, ...groups.filter(group=>group !== exact.group)] : groups;
    results.innerHTML = ordered.map(group=>{
      const items = componentIndex.filter(item=>item.group === group &&
        words.every(word => item.keywords.includes(word)));
      if (!items.length) return '';
      if (exact && exact.group === group) items.unshift(...items.splice(items.indexOf(exact), 1));
      const open = term || !collapsed.has(group) || items.some(item=>item.id===view);
      return `<details data-folder="${group}" ${open?'open':''}>
        <summary>${t(group)}${glyph('chevron')}</summary>
        ${items.map(item => link(item.id,(art[item.id]?glyph(art[item.id]):componentIcon(item.id)) + item[state.lang][0])).join('')}
      </details>`;
    }).join('');
    for (const details of results.querySelectorAll('details')) {
      details.ontoggle = () => {
        if (term) return;
        if (details.open) collapsed.delete(details.dataset.folder);
        else collapsed.add(details.dataset.folder);
      };
    }
    if (term) {
      const aliases = {
        tide:['iphone','ios'], studio:['swiss','svizzero'], mac:['macos'],
        expressive:['material 3 expressive','material design','m3 expressive','android'],
        fluent:['windows','microsoft fluent'], spatial:['spaziale','visionos'],
        editorial:['editorial luxury','lusso','luxury'], 'ai-native':['ai native','ai nativa'],
      };
      for (const style of Object.keys(styleNotes)) {
        const match = [style, ...(aliases[style] ?? [])].some(name=>name.startsWith(term));
        if (term.length < 3 || !match) continue;
        const assistant = style === 'ai-native';
        const destination = assistant ? url('assistant',{style,mode:'preview',layout:'sidecar'}) : url('sidebar',{style,mode:'preview'});
        results.insertAdjacentHTML(exact ? 'beforeend' : 'afterbegin',`<a class="to-index" href="${destination}">
          ${glyph(assistant ? 'spark' : 'panel')}${t(style)}<small>${t('style')}</small></a>`);
      }
      const frameworks = [state.framework, state.framework==='react'?'angular':'react'];
      for (const sources of integrations) {
        const {recipe} = sources;
        const api = frameworks.find(framework => sources[framework].includes(term));
        const match = api ?? frameworks.find(framework => sources[framework].some(name=>name.includes(term)));
        if (!match && (term.length < 3 || !sources.lead.some(text=>text.includes(term)))) continue;
        const framework = match ?? state.framework;
        const href = url('guides',{framework,recipe});
        // The MCP recipe also imports the assistant hooks. Prefer the general integration.
        const first = !exact && (api && recipe !== 'mcp' || sources.lead.includes(term));
        results.insertAdjacentHTML(first ? 'afterbegin' : 'beforeend',`<a class="to-index" href="${href}">
          ${glyph('code')}${t(recipe)}<small>${t(framework)}</small></a>`);
      }
      const resources = [
        ['setup','setup',...copy.install], ['styles','styles',...copy.customize],
        ['guides','guides'], ['ai','ai'], ['ai','skill','keanu-ui'],
        ['ai','refactorSkill','keanu-refactor'], ['ai','guideFile','guide.json'],
      ];
      for (const [id,label,...aliases] of resources) {
        if (term.length < 3 || ![...aliases,...copy[label]].some(name=>normalize(name).includes(term))) continue;
        results.insertAdjacentHTML('beforeend',link(id, glyph('code') + t(label)));
      }
      const matches = rows.filter(row=>normalize(row.keywords).includes(term));
      if (matches.length) {
        results.insertAdjacentHTML('beforeend',`<a class="to-index" href="${url('inventory',{find:query.slice(0,120),category:'all',availability:'all'})}">${glyph('inventory')}${t('inventory')}<small>${matches.length}</small></a>`);
      }
    }
    if (!results.childElementCount) results.textContent = t('empty');
  }
  search.oninput = filter;
  $('#rail').onkeydown = event=>{
    const links = [...results.querySelectorAll('a')].filter(el=>el.offsetWidth);
    const index = links.indexOf(event.target);
    if (event.key === 'Enter' && event.target === search) {
      event.preventDefault();
      links[0]?.click();
    }
    if (['ArrowDown','ArrowUp'].includes(event.key) && (index>=0 || event.target === search)) {
      event.preventDefault();
      const next = index + (event.key === 'ArrowDown' ? 1 : -1);
      (links[next] || search).focus();
    }
    if (event.key === 'Escape' && search.value) {
      event.preventDefault();
      event.stopPropagation();
      search.value = '';
      filter();
      search.focus();
    }
  };
  filter();
}

export function navigation(context) {
  const {t,view,url,link,section,state,patterns,toggles,pages} = context;
  const logo = `<a class="wordmark" aria-label="keanUI" href="${url('overview')}"><img src="mark.svg" alt="" width="34" height="34"><span>kean<b>UI</b></span></a>`;
  const nav = `<nav aria-label="${t('primary')}">${pages.map(name=>link(name,t(name),section)).join('')}</nav>`;
  const language = state.lang === 'it'?'en':'it';
  const theme = state.theme === 'light'?'dark':'light';
  const initials = `<a class="lang" id="language" title="${t('lang')}" aria-label="${language.toUpperCase()} · ${t('lang')}" href="${url(view,{lang:language})}">${glyph('globe')}${language.toUpperCase()}</a>`;
  $('#bar').innerHTML = `<div class="brand">${logo}
    <button id="menu" type="button" aria-controls="rail" data-open="${t('expand')}" data-close="${t('collapse')}">
      ${glyph('panel')}${glyph('menu')}${glyph('close')}
    </button></div>
    ${nav}
    <div class="actions">
      ${patterns.has(view) ? '<span>Angular</span>' : toggles('framework')}
      <a class="open-list" href="${url('list')}" title="${t('myList')}">${glyph('list')}<span class="sr-only">${t('myList')}</span><span data-count>0</span></a>
      ${initials}
      <a id="theme" title="${t('theme')}" aria-label="${t('theme')}" href="${url(view,{theme})}">${glyph(theme==='dark'?'moon':'sun')}</a>
    </div>`;
  $('#rail').setAttribute('aria-label',t('browse'));
  $('#rail').innerHTML = `<div class="search">${glyph('search')}
    <input type="search" id="search" autocomplete="off" placeholder="${t('search')}" aria-label="${t('searchLabel')}" aria-controls="results" aria-keyshortcuts="Control+k Meta+k">
    <kbd>${/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></div>
    <div id="rail-links"><div id="quick">
      ${nav}
      ${link('list',glyph('list')+t('myList')+'<small><span id="list-count">0</span></small>')}
      ${link('saved',glyph('star')+t('saved')+`<small id="saved-count">${saved.size}</small>`)}
      ${link('inputs',glyph('grid')+t('inputs'))}
      ${link('styles',glyph('panel')+t('styles'))}
    </div><div id="results"></div></div>
    <details class="rail-end" ${['inventory','desktop'].includes(view) ? 'open' : ''}>
      <summary>${t('resources')}${glyph('chevron')}</summary>
      ${link('inventory',glyph('inventory')+t('inventory'))}
      ${link('desktop',glyph('panel')+t('desktop'))}
      <a href="privacy.html">${glyph('globe')}${t('privacyNotice')}</a>
    </details>`;
  $('#menu').onclick = () => drawer($('#menu').getAttribute('aria-expanded')!=='true',narrow.matches);
  $('#shade').setAttribute('aria-label',t('close'));
  $('#shade').onclick = ()=>drawer(false,true);
  searchBox(context);
  drawer(!narrow.matches && !hiddenRail);
}

narrow.addEventListener('change',()=>drawer(!narrow.matches && !hiddenRail));
document.addEventListener('click', event=>{
  if (document.body.classList.contains('menu') && event.target.closest('a')) drawer(false,true);
});
document.addEventListener('keydown', event=>{
  if (event.key==='Escape') {
    if (document.body.classList.contains('full')) $('#screen').click();
    if (document.body.classList.contains('menu')) drawer(false,true);
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
    event.preventDefault();
    if (document.body.classList.contains('full')) $('#screen').click();
    drawer(true,true);
    $('#search').select();
  }
});
