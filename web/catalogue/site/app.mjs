/* global location, URLSearchParams, clearTimeout, setTimeout */
import data from './data.mjs';
import { components, setup, courtesyExample } from './components.mjs';
import { copy, styleNotes } from './messages.mjs';
import { icon, observeSamples, specimen } from './tiles.mjs';
import { angularFiles, canDisable, configuredExample, exampleUrl } from './example.mjs';
import { addToList, bindList, listCount, listView, watchList } from './list.mjs';
import { rows, inventory, filterInventory } from './coverage.mjs';
import { navigation, isSaved, saveButton, updateSaved } from './navigation.mjs';
import { frameworkMark, glyph } from './icons.mjs';
import { guidance, tags } from './guidance.mjs';
import { bindings } from './bindings.mjs';
import { recipes } from './recipes.mjs';
import { inventoryEntry } from './inventory.mjs';
import { inputs } from './inputs.mjs';

const $ = selector => document.querySelector(selector);
const pages = ['setup', 'overview', 'guides', 'ai'];
const groups = ['pages', 'actions', 'forms', 'data', 'layout', 'feedback', 'assistant'];
const essentials = ['button','switch','card','field','choice','notice','status-chip','page-header','dialog','skeleton','field-error','empty-state'];
const manifest = Object.fromEntries(data.manifest.map(item=>[item.name,item]));
const cardOptions = manifest.card.options;
// The router uses the first value for links with no explicit choice.
const defaultFirst = option => [option.default, ...option.values.filter(value=>value !== option.default)];
const comparisons = {
  expressive:'fluent', fluent:'expressive', linear:'ai-native', spatial:'editorial',
  editorial:'spatial', 'ai-native':'linear',
};
const preferredStyles = ['quiet','lucid','mac','tide','studio', ...Object.keys(comparisons)];
const options = {
  status: defaultFirst({...manifest['courtesy-page'].options.status, default:'404'}),
  sceneLayout: defaultFirst({...manifest.scene.options.layout, default:'opening'}),
  pageLayout: defaultFirst(manifest.carousel.options.layout),
  surface: defaultFirst(cardOptions.surface), padding: defaultFirst(cardOptions.padding),
  framework: ['angular','react'], lang: ['it','en'], theme: ['light','dark'],
  style: [...preferredStyles, ...data.styles.filter(style => !preferredStyles.includes(style))],
  density: ['standard','compact','comfortable'], brand: ['default','harbor','meadow'],
  recipe: ['', ...Object.keys(recipes)],
  mode: ['preview','compare','code','html','api'],
  against: ['lucid', ...data.styles.filter(style => style !== 'lucid')], layout: ['chat','inline','workbench','sidecar','floating'],
  display: ['grid','list'], stacked:['false','true'], collapsed:['false','true'],
  availability:['all',...new Set(rows.map(row=>row.status))],
  category:['all',...new Set(rows.map(row=>row.group))], find:[''],
  device: ['wide','phone'], disabled: ['false','true'],
  group: ['all','essentials',...groups],
};
const patterns = new Map(data.inventory.flatMap(([group,name])=>{
  const {it,pattern} = inventoryEntry(group,name);
  return pattern ? [[pattern,pattern === 'home-panel' ? copy.homePanel : [it,name]]] : [];
}));
const persistent = ['framework','lang','theme','brand','density','style','display'];
const styleNames = {'ai-native':'AI-native', editorial:'Editorial Luxury'};
const title = name => styleNames[name] ?? name[0].toUpperCase() + name.slice(1);
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let state, view, component, notification, returnTile;
const local = pair => pair[Number(state.lang === 'en')];
const t = key => {
  if (key === 'essentials') return local(['Essenziali','Essentials']);
  if (key === 'html') return 'Web Components';
  return copy[key] ? local(copy[key]) : title(key);
};

// Parse only known names and values. Links contain all preferences without storing visitor data.
function readRoute() {
  const [route, search] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(search);
  // Preserve old bookmarks without offering an image as a live example.
  const id = route === 'screens'
    ? params.has('study') && params.get('study') !== 'catalogue-inputs' ? 'inventory' : 'inputs'
    : route;
  state = {};
  for (const [key, values] of Object.entries(options)) {
    state[key] = values.includes(params.get(key)) ? params.get(key) : values[0];
  }
  if (id === 'inventory') state.find = (params.get('find') || '').slice(0,120);
  component = components.find(entry => entry.id === id);
  // Old links nested installation and every application recipe under a component.
  const legacy = (component && params.get('mode') === 'setup') || (id === 'setup' && params.has('recipe'));
  if (legacy) {
    component = undefined;
    view = state.recipe ? 'guides' : 'setup';
    window.history.replaceState(null, '', url(view));
  } else {
    view = component || patterns.has(id) || [...pages,'styles','inputs','desktop','inventory','saved','list'].includes(id) ? id : 'overview';
  }
  if (view !== 'guides') state.recipe = '';
  if (!component) {
    for (const key of ['disabled','layout','stacked','collapsed','surface','padding','status','pageLayout','sceneLayout']) {
      state[key] = options[key][0];
    }
  }
  if (state.mode === 'html' && !tags[view]) state.mode = 'preview';
}

function url(id, changes = {}) {
  // List and inventory entries also use the historical setup + recipe contract.
  if (id === 'setup' && Object.hasOwn(recipes, changes.recipe)) id = 'guides';
  const globalPage = ['guides','setup','ai'].includes(id);
  const values = id === view ? state : Object.fromEntries(persistent.map(key => [key, state[key]]));
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...values, ...changes })) {
    if (globalPage && !persistent.includes(key) && !(id === 'guides' && key === 'recipe')) continue;
    if (value !== options[key][0]) params.set(key, value);
  }
  return '#' + id + (params.size ? '?' + params : '');
}
function link(id, text, section) {
  const href = url(id, id === 'guides' ? {recipe:''} : {});
  const current = id === view && !state.recipe ? 'page' : id === section ? 'true' : '';
  return `<a href="${href}" data-id="${id}" ${current ? `aria-current="${current}"` : ''}>${text}</a>`;
}
const tool = (action, symbol, label = action) => `<button type="button" id="${action}" title="${t(label)}" aria-label="${t(label)}">${icon(symbol)}</button>`;
const heading = (name, description) => `<h1>${name}</h1><p class="lead">${description}</p>`;
function picker(key, keys = options[key], id = key) {
  return `<label>${t(key)}<select id="${id}" data-option="${key}">${keys.map(value =>
    `<option value="${value}" ${value === state[key] ? 'selected' : ''}>${t(value)}</option>`).join('')}</select></label>`;
}

function toggles(key, keys = options[key]) {
  const fromHtml = key === 'framework' && state.mode === 'html';
  return `<div class="toggle">${keys.map(value => {
    const symbol = key === 'framework' ? frameworkMark(value) : '';
    const changes = {[key]:value};
    if (fromHtml) changes.mode = 'code';
    if (value === 'compare' && state.style === state.against) changes.against = state.style === 'quiet' ? 'lucid' : 'quiet';
    return `<a data-${key}="${value}" ${symbol ? `aria-label="${t(value)}" title="${t(value)}"` : ''} href="${url(view,changes)}"  ${value === state[key] && !fromHtml ? 'aria-current="true"' : ''}>${symbol}${t(value)}</a>`;
  }).join('')}</div>`;
}

function shell() {
  document.documentElement.lang = state.lang;
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.dataset.density = state.density;
  const name = state.recipe || (view === 'list' ? 'myList' : view);
  document.title = (patterns.has(view) ? local(patterns.get(view)) : component?.[state.lang][0] || t(name)) + ' · keanUI';
  $('.skip').textContent = t('skip');
  const section = component || view === 'inputs' ? 'overview' : view === 'styles' ? 'setup' : view;
  navigation({t,state,view,url,link,section,patterns,toggles,pages,groups,rows});
}

function addButton(id, label, full = false) {
  const action = local(['Aggiungi alla lista','Add to list']);
  return `<button type="button" class="add${full ? ' cta' : ''}" data-add="${id}" title="${action}" aria-label="${action} · ${label}">${icon('add')}${full ? action : ''}</button>`;
}

function catalogue() {
  const saved = view === 'saved';
  const ordered = [...essentials, ...components.map(c=>c.id).filter(id=>!essentials.includes(id))];
  const tiles = ordered.map(id=>components.find(c=>c.id === id)).filter(item=>{
    if (saved) return isSaved(item.id);
    if (state.group === 'essentials') return essentials.includes(item.id);
    return state.group === 'all' || item.group === state.group;
  });
  const display = `<div class="toggle display">${options.display.map(id=>
    `<a data-display="${id}" aria-label="${t(id)}" title="${t(id)}" ${state.display===id?'aria-current="true"':''}
       href="${url(view,{display:id})}">${glyph(id)}</a>`).join('')}</div>`;
  const lead = saved ? t('savedLead') : local([
    'Apri un esempio per provarlo. Usa il + per aggiungerlo alla lista.',
    'Open an example to try it. Use + to add it to your list.',
  ]);
  return `<div class="overview-heading">
      <div><h1>${t(view)} <span>${tiles.length}</span></h1><p class="lead">${lead}</p></div>
      <a class="cta" href="${url('list')}">${glyph('list')}${t('myList')} <span data-count>${listCount()}</span></a>
    </div>
    <div class="tools filters">
      ${saved ? link('overview',icon('arrow-back') + t('overview')) : picker('group')}
      ${picker('density')}${display}
    </div>
    ${!tiles.length?`<p>${t('savedEmpty')}</p>`:''}
    <div class="grid catalogue-${state.display}">${tiles.map(item=>{
      const [name, description] = item[state.lang];
      const id = item.id;
      return `<article class="tile">
        ${state.display === 'grid' ? specimen(id,exampleUrl(id,state)) : ''}
        <div class="caption">
          <a href="${url(id)}" data-id="${id}"><strong>${name}</strong><p>${description}</p></a>
          ${saveButton(id,t,name)}${addButton(id,name)}
        </div>
      </article>`;
    }).join('')}</div>`;
}

function codeFor(id, selection) {
  const item = components.find(entry=>entry.id === id);
  if (!item) return '';
  if (id === 'courtesy-page' && selection.framework !== 'html') {
    return courtesyExample(selection.framework, selection.status);
  }
  return configuredExample(item, selection);
}

function codeBlock(text, label, file = '') {
  const output = file || 'source';
  const action = file ? t('copyFile') : t('copy');
  return `<section class="code"><div class="tools"><strong>${label}</strong>
    <button type="button" ${file ? `aria-label="${action} ${file}"` : 'id="copy"'} data-copy aria-controls="${output}">${icon('copy')}${action}</button>
    </div><pre id="${output}" tabindex="0"><code>${escape(text)}</code></pre></section>`;
}

function exampleCode(source) {
  if (state.framework === 'react') return codeBlock(source, 'React · TSX');
  const files = angularFiles(source);
  if (!files) return codeBlock(source, 'Angular');
  return `<div class="tools source-heading"><strong>Angular</strong>
      <button type="button" id="copy" data-copy aria-controls="source">${icon('copy')}${t('copyExample')}</button>
    </div>
    <pre id="source" tabindex="0" hidden>${escape(source)}</pre>
    ${codeBlock(files.html,'example.html','example.html')}
    ${codeBlock(files.ts,'example.ts · TypeScript','example.ts')}`;
}

function usage(snippet) {
  const row = bindings[view];
  const recipe = row.recipe;
  const next = recipe ? `<a data-connect="${recipe}" href="${url('guides',{recipe})}">
    ${t(recipe)} ${icon('arrow-forward')}</a>` : '';
  return `<dl class="ownership">
      <div><dt>${icon('check')}${t('automatic')}</dt><dd>${escape(local(row.automatic))}</dd></div>
      <div><dt>${glyph('code')}${t('host')}<code>${escape(row[state.framework])}</code></dt>
        <dd>${escape(local(row.host))}</dd></div>
    </dl>${next ? `<div class="connect">${next}</div>` : ''}${exampleCode(snippet)}`;
}

function selectionGuide() {
  const {related, when} = guidance[view];
  const alternative = components.find(item=>item.id === related);
  const binding = bindings[view];
  const selector = state.mode === 'html' ? 'keanu-web-' + tags[view] : binding[state.framework];
  return `<details data-guide>
    <summary>${t('chooseGuide')} <code>${escape(selector)}</code></summary>
    <p>${escape(local(when))}</p>
    <p>${escape(local(binding.automatic))} ${escape(local(binding.host))}</p>
    <div><a data-related="${related}" href="${url(related)}">${t('alternative')} · ${alternative[state.lang][0]}${icon('arrow-forward')}</a>
      ${binding.recipe ? `<a href="${url('guides',{recipe:binding.recipe})}">${glyph('code')}${t(binding.recipe)}</a>` : ''}
      ${(manifest[view].holds ?? []).filter(id=>bindings[id] && id!==related).map(id=>link(id,components.find(entry=>entry.id===id)[state.lang][0])).join('')}
      <a href="${url(view,{mode:'compare',against:state.style==='lucid'?'quiet':'lucid'})}">${t('compare')}</a>
    </div>
  </details>`;
}

function elementsUrl() {
  return `elements/?lang=${state.lang}&amp;style=${state.style}&amp;theme=${state.theme}`;
}

function gettingStarted() {
  const {style,brand,theme,density,framework,lang} = state;
  const attributes = [
    `lang="${lang}"`, `data-keanu-theme="${theme}"`,
    ...(brand === 'default' ? [] : [`data-keanu-brand="${brand}"`]),
    ...(style === 'classic' ? [] : [`data-keanu-style="${style}"`]),
  ];
  let source = setup[framework]
    .replace(/<html [^>]+>/, '<html ' + attributes.join(' ') + '>')
    .replace("density: 'standard'", `density: '${density}'`)
    .replace('locale="en"', `locale="${lang}" options={{ density: '${density}' }}`);
  if (brand !== 'default') {
    source = source
      .replace('# @use', `# @use '@keanui/design/scss/brands/${brand}';\n# @use`)
      .replace('# @include presets.tokens();',
        `# @include ${brand}.tokens($selector: ":root[data-keanu-brand='${brand}']");\n# @include presets.tokens();`);
  }
  return `${heading(t('setup'), t('setupLead'))}
    <div class="tools downloads">
      <a href="${url('styles')}">${glyph('panel')}${t('customize')}${icon('arrow-forward')}</a>
      <a data-elements href="${elementsUrl()}" target="_blank" rel="noopener">
        ${glyph('code')}${t('elements')}${icon('open-in-new')}
      </a>
    </div>
    ${codeBlock(source, t('install') + ' · ' + title(framework))}`;
}

function aiResources() {
  return `${heading(t('ai'), t('aiLead'))}
    <div class="tools downloads">
      <a class="cta" href="SKILL.md" download>${icon('download')}${t('skill')}</a>
      <a href="guide.json" download>${icon('download')}${t('guideFile')}</a>
      <a href="skills/keanu-refactor/SKILL.md" download>${icon('download')}${t('refactorSkill')}</a>
    </div>
    <p class="recipe-lead">${t('refactorLead')}</p>
    <a class="cta" href="${url('list')}">${glyph('list')}${t('myList')} <span data-count>${listCount()}</span></a>`;
}

function guides() {
  const example = recipes[state.recipe];
  if (!example) {
    return `${heading(t('guides'), t('guidesLead'))}
      <nav class="guides" aria-label="${t('guides')}">${Object.keys(recipes).map(recipe=>
        `<a href="${url('guides',{recipe})}" data-recipe="${recipe}">${t(recipe)}${icon('arrow-forward')}</a>`
      ).join('')}</nav>`;
  }
  return `<div class="trail">${link('guides', icon('arrow-back') + t('guides'))}</div>
    ${heading(t(state.recipe),escape(local(example.lead)))}
    ${exampleCode(example[state.framework])}`;
}

function api() {
  const entry = manifest[view];
  const tags = values => values.map(value=>`<code>${escape(String(value))}</code>`).join(' ');
  if (inputs[view]) {
    const angular = state.framework === 'angular';
    const binding = angular ? ['valueChange'] : ['defaultValue','onValueChange'];
    const config = ['hint','error',...Object.keys(inputs[view].config)];
    const fields = [...new Set(config)].map(key => angular ? 'config.' + key : key);
    return `<section class="api"><h2>${t('options')}</h2>
      <p>${tags(['label','name','disabled','value',...binding])}</p>
      <p>${tags(fields)}</p></section>`;
  }
  return entry ? `<section class="api"><h2>${t('options')}</h2>
    ${Object.entries(entry.options).map(([name, option])=>`<p>${name}&emsp;${tags(option.values)}</p>`).join('') || t('noOptions')}
    <h2>${t('part')}</h2>${tags(entry.parts)}</section>` : `<p>${t('noOptions')}</p>`;
}

function frame(src, phone = false, modes = '') {
  return `<section class="stage"><div class="tools">${modes}
    <div class="devices">${phone ? t('phone') : toggles('device')}</div>
    <div class="actions"><a href="${src}" target="_blank" rel="noopener" title="${t('open')}" aria-label="${t('open')}">${icon('open-in-new')}</a>
    <button id="screen" type="button" title="${t('screen')}" aria-label="${t('screen')}">${glyph('expand')}</button></div></div>
    <iframe id="preview" title="${document.title}" src="${src}" class="${phone || state.device === 'phone' ? 'phone':''}"></iframe></section>`;
}

function patternDemo() {
  const {style,brand,theme,lang} = state;
  const query = new URLSearchParams({pattern:view,style,brand,theme});
  if (view === 'home-confirmation') query.set('confirmation','pending');
  return `<a class="crumb" href="${url('inventory')}">${icon('arrow-back')}${t('inventory')}</a>
    ${heading(local(patterns.get(view)),t('patternLead'))}
    ${frame('examples/angular/' + lang + '/?' + query)}`;
}

function compare(src) {
  function sample(id, style) {
    const path = new URL(src, location.href);
    path.searchParams.set('style',style);
    return `<section class="stage"><div class="tools"><strong>${title(style)}</strong>
      <a target="_blank" rel="noopener" href="${escape(path.href)}" aria-label="${t('open')} · ${title(style)}">${icon('open-in-new')}</a></div>
      <iframe id="${id}" title="${document.title} · ${title(style)}" src="${escape(path.href)}"></iframe></section>`;
  }
  return `<div class="comparison">${sample('preview',state.style)}${sample('comparison',state.against)}</div>`;
}

function checkBox(key) {
  return `<label><input type="checkbox" data-option="${key}" id="${key}" ${state[key]==='true'?'checked':''}>${t(key)}</label>`;
}

function detail() {
  const {lang, mode} = state;
  const src = exampleUrl(view, state);
  const controls = `
    ${view === 'courtesy-page' ? picker('status', options.status, 'courtesy-status') : ''}
    ${view === 'scene' ? picker('sceneLayout') : ''}
    ${view === 'carousel' ? picker('pageLayout') : ''}
    ${view === 'assistant' ? picker('layout') : ''}
    ${view === 'card' ? picker('surface') + picker('padding') : ''}
    ${mode === 'compare' ? picker('style') + picker('against') : ''}
    ${view === 'sidebar' ? checkBox('collapsed') : ''}
    ${view === 'page-header' ? checkBox('stacked') : ''}
    ${canDisable.includes(view) ? checkBox('disabled') : ''}`.trim();
  const preview = mode === 'preview' || mode === 'compare';
  const modes = ['preview','code'];
  if (mode === 'compare') modes.push('compare');
  if (!preview) modes.push(...(tags[view] ? ['html'] : []),'api');
  const tabs = `<div class="mode">${toggles('mode',modes)}</div>${preview && controls ? `<div class="settings">${controls}</div>` : ''}`;
  const body = mode === 'preview' ? frame(src,view === 'bottom-sheet',tabs) :
    `<div class="tools reference">${tabs}</div>` + (
    mode === 'code' ? usage(codeFor(view, state)) :
    mode === 'html' ? `<p class="recipe-lead">${local(['Carica elements.css ed elements.mjs una sola volta.','Load elements.css and elements.mjs once.'])}
      <a href="${elementsUrl()}">${t('elements')}${icon('arrow-forward')}</a></p>${codeBlock(codeFor(view,{...state,framework:'html'}),'Web Components · HTML')}` :
    mode === 'api' ? api() : compare(src));
  return `<div class="trail">
      <a href="${url('overview')}">${t('overview')}</a>${icon('chevron-right')}
      <a href="${url('overview',{group:component.group})}">${t(component.group)}</a>
      <div class="actions"><a class="open-list" href="${url('list')}" title="${t('myList')}">${glyph('list')}<span class="sr-only">${t('myList')}</span><span data-count>${listCount()}</span></a>
        ${saveButton(view,t,component[lang][0])}${tool('link','copy')}</div>
    </div>
    <div class="overview-heading"><div>${heading(...component[lang])}</div>${addButton(view,component[lang][0],true)}</div>
    ${body}${selectionGuide()}`;
}


function styleComparison(style, against) {
  const pair = {style, mode:'compare', against};
  const label = t('compare') + ' ' + title(style) + ' / ' + title(against);
  return `<div data-pair="${style}" role="group" aria-label="${label}">
    <strong>${label}</strong>
    <a href="${url('sidebar',pair)}" aria-label="${t('sidebar')} · ${label}">${icon('menu')}${t('sidebar')}</a>
    <a href="${url('assistant',pair)}" aria-label="${t('assistant')} · ${label}">${glyph('spark')}${t('assistant')}</a>
  </div>`;
}

function styleTile(style) {
  const assistant = style === 'ai-native';
  const against = comparisons[style];
  const preview = assistant ? 'assistant' : 'sidebar';
  const layout = assistant ? 'sidecar' : 'chat';
  const pair = {style, mode:'compare', against};
  const compareAssistant = assistant || against === 'ai-native';
  const compareUrl = !against ? '' : compareAssistant ? url('assistant',{...pair,layout:'sidecar'}) : url('sidebar',pair);
  return `<article class="tile">
    <div class="style-example">
      ${specimen(preview,exampleUrl(preview,{...state,style,layout}))}
      <a class="preset ${style}" aria-label="${t('preview')} ${title(style)} · ${t(preview)}" href="${url(preview,{style,layout})}"></a>
    </div>
    <h2>${title(style)}</h2><p>${local(styleNotes[style])}</p>
    <div class="tools"><a href="${url('styles',{style})}" class="cta">${style === state.style ? icon('check')+t('selected') : t('select')}</a>
      <a href="${url('assistant',{style,layout})}">${t('assistant')} ${icon('arrow-forward')}</a>
      ${against ? `<a class="style-pair" href="${compareUrl}" aria-label="${title(style)} · ${t('compare')} · ${title(against)}">
        ${glyph(compareAssistant ? 'spark' : 'panel')}${t('compare')} · ${title(against)}</a>` : ''}
    </div></article>`;
}

function styles() {
  return `${heading(t('styles'),t('stylesLead'))}
    <div class="tools settings">${picker('style')}${picker('brand')}
      <a class="cta" href="${url('overview')}">${t('browseStyled')}</a>
    </div>
    <div class="style-comparisons">${styleComparison('mac','lucid')}${styleComparison('tide','studio')}</div>
    <div class="grid styles">${options.style.map(styleTile).join('')}</div>`;
}

function inputGallery() {
  return `${heading(t('inputs'),t('inputsLead'))}
    <div class="tools settings">
      <a href="${url('overview',{group:'forms'})}">${t('inputCards')}${icon('arrow-forward')}</a>
    </div>
    ${frame(exampleUrl('inputs',state))}`;
}

const routes = {
  overview: catalogue, saved: catalogue, styles, inputs: inputGallery,
  list: () => listView({state,url,codeFor}),
  inventory: () => inventory({t,url,local,escape,state}),
  setup: gettingStarted, guides, ai: aiResources,
  desktop: () => heading('Vista · '+t('desktop'),t('desktopLead')) + frame(`desktop/?lang=${state.lang}&theme=${state.theme}`),
};

function notify(text) {
  clearTimeout(notification);
  $('#status').textContent = text;
  notification = setTimeout(()=>$('#status').textContent='',3500);
}

async function clipboard(text, output) {
  try {
    await navigator.clipboard.writeText(text);
    notify(t('done'));
  } catch {
    if (!output) return notify(text);
    if (!output.isConnected) return;
    output.hidden = false;
    output.focus();
    window.getSelection().selectAllChildren(output);
    notify(t('manual'));
  }
}

function updateListCount() {
  for (const badge of document.querySelectorAll('#list-count,[data-count]')) badge.textContent = listCount();
}

let gallerySize;
function render() {
  const previous = view;
  const previousRecipe = state?.recipe;
  const focus = document.activeElement.id;
  const selection = Object.keys(options).find(key=>document.activeElement.closest('.toggle') && document.activeElement.dataset[key]);
  const railScroll = $('#rail-links')?.scrollTop ?? 0;
  readRoute();
  document.body.classList.remove('full');
  $('#rail').inert = $('#bar').inert = false;
  shell();
  $('#content').innerHTML = component ? detail() : patterns.has(view) ? patternDemo() : routes[view]();
  $('#content').dataset.view = view;
  observeSamples();
  gallerySize?.disconnect();
  if (view === 'inputs') {
    const preview = $('#preview');
    preview.addEventListener('load', () => {
      const doc = preview.contentDocument;
      if (!doc || !preview.isConnected) return;
      // The framework can mount after the iframe load event. Observe the document from the start.
      gallerySize = new window.ResizeObserver(([entry]) => {
        const content = doc.querySelector('.gallery-example-content');
        if (!content) return;
        if (entry.target === doc.body) {
          gallerySize.unobserve(doc.body);
          gallerySize.observe(content);
        }
        // Updating the iframe during resize delivery can trigger a loop in WebKit.
        window.requestAnimationFrame(() => {
          if (preview.isConnected) preview.style.height = Math.ceil(content.getBoundingClientRect().height + 52) + 'px';
        });
      });
      gallerySize.observe(doc.body);
    });
  }
  updateListCount();
  if (view === 'list') bindList({state,url,codeFor,refresh:render,notify});
  const rail = $('#rail-links');
  rail.scrollTop = railScroll;
  if (previous !== view && !window.matchMedia('(max-width:920px)').matches) {
    const current = $('#results a[aria-current]') || $('#quick > a[aria-current]');
    if (current) current.scrollIntoView({block:'nearest'});
  }
  if (previous !== view || previousRecipe !== state.recipe) {
    const tile = returnTile?.route === url(view) && returnTile.id === previous
      ? $(`.grid [data-id="${previous}"]`) : null;
    window.scrollTo(0,tile ? returnTile.top : 0);
    if (previous) (tile || $('#content')).focus({preventScroll:true});
    if (!component) returnTile = undefined;
  } else if (selection) {
    $(`[data-${selection}][aria-current]`)?.focus({preventScroll:true});
  } else if (focus) document.getElementById(focus)?.focus({preventScroll:true});
  for (const button of document.querySelectorAll('[data-copy]')) {
    const output = document.getElementById(button.getAttribute('aria-controls'));
    button.onclick = () => clipboard(output.textContent, output);
  }
  if ($('#link')) $('#link').onclick = () => clipboard(location.origin + location.pathname + url(view));
  if ($('#screen')) $('#screen').onclick = () => {
    const full = document.body.classList.toggle('full');
    $('#screen').title = t(full?'leave':'screen');
    $('#screen').setAttribute('aria-label',$('#screen').title);
    $('#rail').inert = $('#bar').inert = full;
  };
  if ($('#filter')) filterInventory(state,url);
}

document.addEventListener('click', event=>{
  const tile = event.target.closest('.grid [data-id]');
  if (tile) returnTile = {route:url(view), id:tile.dataset.id, top:window.scrollY};
  const add = event.target.closest('[data-add]');
  if (add) {
    const stored = addToList(add.dataset.add,state);
    updateListCount();
    notify(local(stored ? ['Aggiunto alla lista','Added to your list'] :
      ['Aggiunto alla lista solo in questa scheda','Added to the list in this tab only']));
    return;
  }
  const button = event.target.closest('[data-save]');
  if (!button) return;
  const item = components.find(entry=>entry.id===button.dataset.save);
  const retained = updateSaved(item.id, t, item[state.lang][0]);
  if (view==='saved') {
    const buttons = [...document.querySelectorAll('main [data-save]')];
    const index = buttons.indexOf(button);
    $('#content').innerHTML = catalogue();
    observeSamples();
    const next = document.querySelectorAll('main [data-save]');
    (next[index] || next[index-1] || $('main a')).focus();
  }
  if (!retained) $('#status').textContent = t('storageBlocked');
});

document.addEventListener('change', ({target}) => {
  const key = target.dataset.option;
  if (key) location.hash = url(view,{[key]:target.type==='checkbox' ? String(target.checked):target.value});
});
$('.skip').onclick = event => { event.preventDefault(); $('#content').focus(); };
window.addEventListener('hashchange',render);
watchList(() => view === 'list' ? render() : updateListCount());
render();
