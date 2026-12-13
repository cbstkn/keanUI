import { guidance, tags } from './guidance.mjs';
import { bindings } from './bindings.mjs';
import { styleNotes } from './messages.mjs';
import { recipes } from './recipes.mjs';
import { components } from './components.mjs';
import { componentIcon, icon } from './tiles.mjs';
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

function searchBox({groups,t,state,view,url,link,rows}) {
  const search = $('#search');
  const results = $('#results');
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const art = {button:'button',sidebar:'panel',table:'table',switch:'switch',assistant:'spark'};
  function keywords(item) {
    const binding = bindings[item.id];
    const tag = tags[item.id];
    return normalize([item.id, ...item.en, ...item.it, ...guidance[item.id].when,
      binding.angular, binding.react, tag ? 'keanu-web-' + tag : ''].join(' '));
  }
  function filter() {
    const term = normalize(search.value.trim());
    $('#quick').hidden = Boolean(term);
    $('#rail-links').scrollTop = 0;
    // A neighbouring guide might mention this name. Keep Enter on the requested component.
    const exact = term && components.find(item =>
      [item.id, item.en[0], item.it[0]].some(name=>normalize(name) === term));
    const ordered = exact ? [exact.group, ...groups.filter(group=>group !== exact.group)] : groups;
    results.innerHTML = ordered.map(group=>{
      const items = components.filter(item=>item.group === group &&
        keywords(item).includes(term));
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
      // Search the API names that actually appear in the compiled integrations.
      for (const [recipe,sources] of Object.entries(recipes)) {
        const match = [state.framework, state.framework==='react'?'angular':'react'].find(framework =>
          [...sources[framework].matchAll(/import\s*\{([^}]+)\}\s*from '@keanui\//g)]
            .some(([,apis])=>apis.split(',').some(api=>normalize(api.trim()).includes(term))));
        if (!match && (term.length < 3 || !sources.lead.some(text=>normalize(text).includes(term)))) continue;
        const framework = match ?? state.framework;
        const href = url('setup',{framework,recipe});
        results.insertAdjacentHTML('beforeend',`<a class="to-index" href="${href}">
          ${glyph('code')}${t(recipe)}<small>${t(framework)}</small></a>`);
      }
      if (term.length >= 3 && 'keanu-refactor refactoring frontend'.includes(term)) {
        results.insertAdjacentHTML('beforeend',`<a class="to-index" href="${url('setup',{recipe:'install'})}">${glyph('code')}${t('refactorSkill')}</a>`);
      }
      const matches = rows.filter(row=>normalize(row.keywords).includes(term));
      if (matches.length) {
        results.insertAdjacentHTML('beforeend',`<a class="to-index" href="${url('inventory',{find:search.value.trim().slice(0,120),category:'all',availability:'all'})}">${glyph('inventory')}${t('inventory')}<small>${matches.length}</small></a>`);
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
  const {t,view,url,link,state,patterns,toggles,pages,rows} = context;
  const logo = `<a class="wordmark" aria-label="keanUI" href="${url('overview')}"><img src="mark.svg" alt="" width="34" height="34"><span>kean<b>UI</b></span></a>`;
  const nav = `<nav aria-label="${t('primary')}">${pages.map(name=>link(name,(name==='assistant'?glyph('spark'):'')+t(name))).join('')}</nav>`;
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
      ${initials}
      <a id="theme" title="${t('theme')}" aria-label="${t('theme')}" href="${url(view,{theme})}">${glyph(theme==='dark'?'moon':'sun')}</a>
    </div>`;
  $('#rail').setAttribute('aria-label',t('browse'));
  $('#rail').innerHTML = `<div class="search">${glyph('search')}
    <input type="search" id="search" autocomplete="off" placeholder="${t('search')}" aria-label="${t('search')}" aria-controls="results" aria-keyshortcuts="Control+k Meta+k">
    <kbd>${/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></div>
    <div id="rail-links"><div id="quick">
      ${nav}
      ${link('overview',glyph('grid')+t('overview')+`<small>${components.length}</small>`)}
      ${link('saved',glyph('star')+t('saved')+`<small id="saved-count">${saved.size}</small>`)}
      ${link('inventory',glyph('inventory')+t('inventory')+`<small>${rows.length}</small>`)}
    </div><div id="results"></div></div>
    <div class="rail-end">${link('setup',glyph('code')+t('setup')+icon('chevron-right'))}</div>`;
  $('#quick nav [data-id=overview]').remove();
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
