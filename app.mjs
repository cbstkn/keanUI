/* global location, URLSearchParams, clearTimeout, setTimeout */
import data from './data.mjs';
import { components, setup, courtesyExample } from './components.mjs';
import { copy, screenNames, styleNotes } from './messages.mjs';
import { icon, miniature, desktopArt, styleArt } from './tiles.mjs';
import { rows, inventory, filterInventory } from './coverage.mjs';
import { navigation, isSaved, saveButton, updateSaved } from './navigation.mjs';
import { frameworkMark, glyph } from './icons.mjs';
import { guidance } from './guidance.mjs';
import { bindings } from './bindings.mjs';
import { recipes } from './recipes.mjs';
import { inventoryEntry } from './inventory.mjs';

const $ = selector => document.querySelector(selector);
const pages = ['overview', 'assistant', 'styles', 'screens', 'desktop'];
const groups = ['pages', 'actions', 'forms', 'data', 'layout', 'feedback', 'assistant'];
const featured = ['login-page','carousel','courtesy-page','consent','button','sidebar','kpi','page-header'];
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
  pageLayout: defaultFirst(manifest.carousel.options.layout),
  surface: defaultFirst(cardOptions.surface), padding: defaultFirst(cardOptions.padding),
  framework: ['angular','react'], lang: ['it','en'], theme: ['light','dark'],
  style: [...preferredStyles, ...data.styles.filter(style => !preferredStyles.includes(style))],
  density: ['standard','compact','comfortable'], brand: ['default','harbor','meadow'],
  recipe: ['install', ...Object.keys(recipes)],
  mode: ['preview','compare','code','api','setup'],
  against: ['lucid', ...data.styles.filter(style => style !== 'lucid')], layout: ['chat','inline','workbench','sidecar','floating'],
  display: ['grid','list'], stacked:['false','true'], collapsed:['false','true'],
  availability:['all',...new Set(rows.map(row=>row.status))],
  category:['all',...new Set(rows.map(row=>row.group))], find:[''],
  device: ['wide','phone'], disabled: ['false','true'], study: ['all', ...Object.keys(screenNames)],
  variant: ['quiet','lucid'], group: ['all',...groups],
};
const patterns = new Map(data.inventory.flatMap(([group,name])=>{
  const {it,pattern} = inventoryEntry(group,name);
  return pattern ? [[pattern,pattern === 'home-panel' ? copy.homePanel : [it,name]]] : [];
}));
const persistent = ['framework','lang','theme','brand','density','style','display'];
const styleNames = {'ai-native':'AI-native', editorial:'Editorial Luxury'};
const title = name => styleNames[name] ?? name[0].toUpperCase() + name.slice(1);
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let state, view, component, notification;
const local = pair => pair[Number(state.lang === 'en')];
const t = key => copy[key] ? local(copy[key]) : title(key);

// Parse only known names and values. Links contain all preferences without storing visitor data.
function readRoute() {
  const [id, search] = location.hash.slice(1).split('?');
  const params = new URLSearchParams(search);
  state = {};
  for (const [key, values] of Object.entries(options)) {
    state[key] = values.includes(params.get(key)) ? params.get(key) : values[0];
  }
  if (id === 'inventory') state.find = (params.get('find') || '').slice(0,120);
  component = components.find(entry => entry.id === id);
  view = component || patterns.has(id) || [...pages, 'inventory','saved','setup'].includes(id) ? id : 'overview';
}

function url(id, changes = {}) {
  const values = id === view ? { ...state } : Object.fromEntries(persistent.map(key => [key, state[key]]));
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...values, ...changes })) {
    if (value !== options[key][0]) params.set(key, value);
  }
  return '#' + id + (params.size ? '?' + params : '');
}
const link = (id, text) => `<a href="${url(id)}" data-id="${id}" ${id === view ? 'aria-current="page"' : ''}>${text}</a>`;
const tool = (action, symbol, label = action) => `<button type="button" id="${action}" title="${t(label)}" aria-label="${t(label)}">${icon(symbol)}</button>`;
const heading = (name, description) => `<h1>${name}</h1><p class="lead">${description}</p>`;
function picker(key, keys = options[key], id = key) {
  return `<label>${t(key)}<select id="${id}" data-option="${key}">${keys.map(value =>
    `<option value="${value}" ${value === state[key] ? 'selected' : ''}>${t(value)}</option>`).join('')}</select></label>`;
}

function toggles(key, keys = options[key]) {
  return `<div class="toggle">${keys.map(value => {
    const symbol = key === 'framework' ? frameworkMark(value) : '';
    return `<a data-${key}="${value}" ${symbol ? `aria-label="${t(value)}" title="${t(value)}"` : ''} href="${url(view, value==='compare' && state.style===state.against ? {mode:'compare',against:state.style==='quiet'?'lucid':'quiet'} : { [key]:value })}"  ${value === state[key] ? 'aria-current="true"' : ''}>${symbol}${t(value)}</a>`;
  }).join('')}</div>`;
}

function shell() {
  document.documentElement.lang = state.lang;
  document.documentElement.dataset.theme = state.theme;
  document.title = (patterns.has(view) ? local(patterns.get(view)) : component?.[state.lang][0] || t(view)) + ' · keanUI';
  $('.skip').textContent = t('skip');
  navigation({t,state,view,url,link,patterns,toggles,pages,groups,rows});
}

function catalogue() {
  const saved = view === 'saved';
  const ordered = [...featured, ...components.map(c=>c.id).filter(id=>!featured.includes(id))];
  const tiles = ordered.map(id=>components.find(c=>c.id === id)).filter(item=>
    saved ? isSaved(item.id) : state.group === 'all' || item.group === state.group);
  const feature = `<a class="feature" href="${url('assistant',{layout:'sidecar'})}">
      <div><small>${glyph('spark')}${t('assistantKicker')}</small><h2>${t('assistantTitle')}</h2>
      <p>${t('assistantLead')}</p><span>${t('try')} ${icon('arrow-forward')}</span></div>
      ${desktopArt(t)}
    </a>`;
  const display = `<div class="toggle display">${options.display.map(id=>
    `<a data-display="${id}" aria-label="${t(id)}" title="${t(id)}" ${state.display===id?'aria-current="true"':''}
       href="${url(view,{display:id})}">${glyph(id)}</a>`).join('')}</div>`;
  const preview = `<a href="anteprima/${state.lang==='en'?'?lang=en':''}">${local(['Prova i tre design e la lista della spesa','Try the three designs and the shopping list'])} ${icon('arrow-forward')}</a>`;
  return `${heading(t(view), saved ? t('savedLead') : components.length+' '+t('intro')+' · '+preview)}
    ${saved?'':feature}
    <div class="tools filters">${saved ? link('overview',icon('arrow-back') + t('overview')) : toggles('group')}${display}</div>
    ${!tiles.length?`<p>${t('savedEmpty')}</p>`:''}
    <div class="grid catalogue-${state.display}">${tiles.map(item=>`<article class="tile">
      <a href="${url(item.id)}" data-id="${item.id}">
        <div class="art" aria-hidden="true">${miniature(item.id,t)}</div>
        <div class="caption"><strong>${item[state.lang][0]}</strong><p>${item[state.lang][1]}</p></div>
      </a>${saveButton(item.id,t,item[state.lang][0])}
    </article>`).join('')}</div>`;
}


function codeBlock(text) {
  return `<section class="code"><div class="tools"><strong>${title(state.framework)}</strong>
    <button id="copy">${icon('copy')}${t('copy')}</button></div><pre tabindex="0"><code>${escape(text)}</code></pre></section>`;
}
function usage(snippet) {
  const row = bindings[view];
  const recipe = row.recipe;
  const next = recipe ? `<a data-connect="${recipe}" href="${url(view,{mode:'setup',recipe})}">
    ${t(recipe)} ${icon('arrow-forward')}</a>` : '';
  return `<dl class="ownership">
      <div><dt>${icon('check')}${t('automatic')}</dt><dd>${escape(local(row.automatic))}</dd></div>
      <div><dt>${glyph('code')}${t('host')}<code>${escape(row[state.framework])}</code></dt>
        <dd>${escape(local(row.host))}</dd></div>
    </dl>${next ? `<div class="connect">${next}</div>` : ''}${codeBlock(snippet)}`;
}

const guideFile = () => `<a href="guide.json" download>${icon('download')}${t('guideFile')}</a>`;
function selectionGuide() {
  const {related, when} = guidance[view];
  const alternative = components.find(item=>item.id === related);
  const binding = bindings[view];
  return `<details data-guide>
    <summary>${t('chooseGuide')} <code>${escape(binding[state.framework])}</code></summary>
    <p>${escape(local(when))}</p>
    <p>${escape(local(binding.automatic))} ${escape(local(binding.host))}</p>
    <div><a data-related="${related}" href="${url(related)}">${t('alternative')} · ${alternative[state.lang][0]}${icon('arrow-forward')}</a>
      ${binding.recipe ? `<a href="${url(view,{mode:'setup',recipe:binding.recipe})}">${glyph('code')}${t(binding.recipe)}</a>` : ''}
      ${(manifest[view].holds ?? []).filter(id=>bindings[id]).map(id=>link(id,bindings[id][state.framework])).join('')}
      ${guideFile()}</div>
  </details>`;
}

function integration() {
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
  const example = recipes[state.recipe];
  return `<div class="tools downloads">
      <a data-elements href="elements/?lang=${lang}&amp;style=${style}&amp;theme=${theme}" target="_blank" rel="noopener">
        ${glyph('code')}${t('elements')}${icon('open-in-new')}
      </a>
      ${guideFile()}
      <a href="privacy.html">${icon('lock')}${t('privacyNotice')}</a>
      <a class="cta" href="SKILL.md" download>${icon('download')}${t('skill')}</a>
      <a href="skills/keanu-refactor/SKILL.md" download>${icon('download')}${t('refactorSkill')}</a>
    </div>
    ${state.recipe === 'install' ? `<p class="recipe-lead">${t('refactorLead')}</p>` : ''}
    <nav class="tools recipes" aria-label="${t('examples')}">${toggles('recipe')}</nav>
    ${example ? `<p class="recipe-lead">${escape(local(example.lead))}</p>` : ''}
    ${codeBlock(example ? example[framework] : source)}`;
}
function api() {
  const entry = manifest[view];
  const tags = values => values.map(value=>`<code>${escape(String(value))}</code>`).join(' ');
  return entry ? `<section class="api"><h2>${t('options')}</h2>
    ${Object.entries(entry.options).map(([name, option])=>`<p>${name}&emsp;${tags(option.values)}</p>`).join('') || t('noOptions')}
    <h2>${t('part')}</h2>${tags(entry.parts)}</section>` : `<p>${t('noOptions')}</p>`;
}

function frame(src, phone = false) {
  return `<section class="stage"><div class="tools">${phone ? t('phone') : toggles('device')}
    <div class="actions"><a href="${src}" target="_blank" rel="noopener" title="${t('open')}" aria-label="${t('open')}">${icon('open-in-new')}</a>
    ${tool('screen','visibility')}</div></div>
    <iframe id="preview" title="${document.title}" src="${src}" class="${phone || state.device === 'phone' ? 'phone':''}"></iframe></section>`;
}

function patternDemo() {
  const {style,brand,theme,lang} = state;
  const query = new URLSearchParams({pattern:view,style,brand,theme});
  if (view === 'home-confirmation') query.set('confirmation','pending');
  return `<a class="crumb" href="${url('inventory')}">${icon('arrow-back')}${t('inventory')}</a>
    ${heading(local(patterns.get(view)),t('patternLead'))}
    <div class="tools settings">${picker('style')}${picker('brand')}</div>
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
  const {style,brand,theme,layout,density,disabled,framework,lang,mode,stacked,collapsed} = state;
  const query = new URLSearchParams({embed:view,style,brand,theme,layout,density,disabled,stacked,collapsed});
  if (view === 'courtesy-page') query.set('status', state.status);
  if (view === 'carousel') query.set('pageLayout', state.pageLayout);
  if (view === 'card') {
    query.set('surface', state.surface);
    query.set('padding', state.padding);
  }
  const src = `examples/${framework}/${lang}/?` + query;
  const controls = `<div class="tools settings">
    ${view === 'courtesy-page' ? picker('status', options.status, 'courtesy-status') : ''}
    ${view === 'carousel' ? picker('pageLayout') : ''}
    ${view === 'assistant' ? picker('layout') : ''}
    ${view === 'card' ? picker('surface') + picker('padding') : ''}
    ${picker('style')}${mode === 'compare' ? picker('against') : ''}${picker('brand')}${picker('density')}
    ${view === 'sidebar' ? checkBox('collapsed') : ''}
    ${view === 'page-header' ? checkBox('stacked') : ''}
    ${['button','switch','field','password-field','choices','choice','segmented-control'].includes(view) ? checkBox('disabled') : ''}</div>`;
  let snippet = component[framework];
  if (view === 'courtesy-page') snippet = courtesyExample(framework, state.status);
  if (view === 'carousel') snippet = snippet.replace('layout="feature"', `layout="${state.pageLayout}"`);
  if (view === 'card') snippet = snippet.replace('surface="panel"', `surface="${state.surface}"`)
    .replace('padding="standard"', `padding="${state.padding}"`);
  if (view === 'assistant') snippet = snippet.replace('layout="chat"', `layout="${layout}"`);
  if (view === 'page-header' && stacked === 'true') snippet = snippet.replace('layout="inline"','layout="stacked"');
  if (view === 'sidebar' && collapsed === 'true') {
    snippet = snippet.replace('collapsed = false;', 'collapsed = true;')
      .replace('setCollapsed] = useState(false)', 'setCollapsed] = useState(true)');
  }
  const body = mode === 'code' ? usage(snippet) : mode === 'setup' ? integration() :
    mode === 'api' ? api() : controls + (mode === 'compare' ? compare(src) : frame(src,view === 'bottom-sheet'));
  return `<div class="trail">
      <a href="${url('overview')}">${t('overview')}</a>${icon('chevron-right')}
      <a href="${url('overview',{group:component.group})}">${t(component.group)}</a>
      <div class="actions">${saveButton(view,t,component[lang][0])}${tool('link','copy')}</div>
    </div>${heading(...component[lang])}${selectionGuide()}<div class="tools mode">${toggles('mode')}</div>${body}`;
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
    <a class="art preset ${style}" aria-label="${t('preview')} ${title(style)} · ${t(preview)}" href="${url(preview,{style,layout})}">
      ${styleArt(style,t)}
    </a>
    <h2>${title(style)}</h2><p>${local(styleNotes[style])}</p>
    <div class="tools"><a href="${url('styles',{style})}" class="cta">${style === state.style ? icon('check')+t('selected') : t('select')}</a>
      <a href="${url('assistant',{style,layout})}">${t('assistant')} ${icon('arrow-forward')}</a>
      ${against ? `<a class="style-pair" href="${compareUrl}" aria-label="${t('compare')} ${title(style)} / ${title(against)}">
        ${glyph(compareAssistant ? 'spark' : 'panel')}${t('compare')} · ${title(against)}</a>` : ''}
    </div></article>`;
}

function styles() {
  return `${heading(t('styles'),t('stylesLead'))}
    <div class="style-comparisons">${styleComparison('mac','lucid')}${styleComparison('tide','studio')}</div>
    <div class="grid styles">${options.style.map(styleTile).join('')}</div>`;
}

function screens() {
  const {study, variant, theme, device} = state;
  const list = Object.entries(screenNames).flatMap(([name, label]) => {
    const file = name + (variant === 'lucid' ? '-lucid' : '') + '-' + (device === 'wide' ? 'desktop':'phone') + '-' + theme + '.png';
    if (!data.screens.includes(file) || (study !== 'all' && study !== name)) return [];
    return [`<a class="tile" target="_blank" rel="noopener" href="screens/${file}">
      <img loading="lazy" src="screens/${file}" alt="${local(label)}"><div class="caption">${local(label)}${icon('open-in-new')}</div></a>`];
  });
  return `${heading(t('screens'),t('screensLead'))}<div class="tools">${toggles('variant')}${toggles('device')}
    ${study !== 'all' ? `<a href="${url('screens',{study:'all'})}">${t('all')}${icon('close')}</a>` : ''}</div>
    <div class="grid studies ${device} ${study !== 'all'?'single':''}">${list.join('') || t('empty')}</div>`;
}

const routes = {
  overview: catalogue, saved: catalogue, styles, screens,
  inventory: () => inventory({t,url,local,escape,state}),
  setup: () => heading(t('setup'),t('setupLead')) + integration(),
  desktop: () => heading('Vista · '+t('desktop'),t('desktopLead')) + frame(`desktop/?lang=${state.lang}&theme=${state.theme}`),
};

async function clipboard(text, isLink = false) {
  try {
    await navigator.clipboard.writeText(text);
    $('#status').textContent = t('done');
  } catch {
    $('#status').textContent = isLink ? text : t('manual');
  }
  clearTimeout(notification);
  notification = setTimeout(()=>$('#status').textContent='',3500);
}

function render() {
  const previous = view;
  const focus = document.activeElement.id;
  const selection = Object.keys(options).find(key=>document.activeElement.closest('.toggle') && document.activeElement.dataset[key]);
  const railScroll = $('#rail-links')?.scrollTop ?? 0;
  readRoute();
  document.body.classList.remove('full');
  $('#rail').inert = $('#bar').inert = false;
  shell();
  $('#content').innerHTML = component ? detail() : patterns.has(view) ? patternDemo() : routes[view]();
  $('#content').dataset.view = view;
  // Keep the selected tab within the horizontal scroller on narrow screens.
  for (const active of document.querySelectorAll('.mode [aria-current], .filters>.toggle [aria-current]')) {
    const strip = active.parentElement;
    if (strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft = active.getBoundingClientRect().left - strip.getBoundingClientRect().left - 10;
    }
  }
  const rail = $('#rail-links');
  rail.scrollTop = railScroll;
  if (previous !== view && !window.matchMedia('(max-width:920px)').matches) {
    const current = $('#results a[aria-current]') || $('#quick > a[aria-current]');
    if (current) current.scrollIntoView({block:'nearest'});
  }
  if (previous !== view) {
    window.scrollTo(0,0);
    if (previous) $('#content').focus({preventScroll:true});
  } else if (selection) {
    $(`[data-${selection}][aria-current]`)?.focus({preventScroll:true});
  } else if (focus) document.getElementById(focus)?.focus({preventScroll:true});
  if ($('#copy')) $('#copy').onclick = () => clipboard($('pre').textContent);
  if ($('#link')) $('#link').onclick = () => clipboard(location.origin + location.pathname + url(view), true);
  if ($('#screen')) $('#screen').onclick = () => {
    const full = document.body.classList.toggle('full');
    $('#screen').title = t(full?'leave':'screen');
    $('#screen').setAttribute('aria-label',$('#screen').title);
    $('#rail').inert = $('#bar').inert = full;
  };
  if ($('#filter')) filterInventory(state,url);
}

document.addEventListener('click', event=>{
  const button = event.target.closest('[data-save]');
  if (!button) return;
  const item = components.find(entry=>entry.id===button.dataset.save);
  const retained = updateSaved(item.id, t, item[state.lang][0]);
  if (view==='saved') {
    const buttons = [...document.querySelectorAll('main [data-save]')];
    const index = buttons.indexOf(button);
    $('#content').innerHTML = catalogue();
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
render();
