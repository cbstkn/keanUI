import { availability } from './availability.mjs';
import data from './data.mjs';
import { extensions } from './extensions.mjs';
import { inventoryEntry } from './inventory.mjs';
import { categories } from './messages.mjs';
import { icon } from './tiles.mjs';

const original = data.inventory.map(([group,en])=>{
  const item = inventoryEntry(group,en);
  return {...item, group, en, status:availability(group,en,item)};
});

const aliases = {
  'reply-branches':'fork retry branch branch-picker regenerate rigenera rami',
  'turn-editor':'edit',
  'assistant-sidecar':'sidecar chat',
  'assistant-launcher':'floating modal',
  'activity-summary':'reasoning chain of thought',
};

export const rows = [...original,...extensions].map(row=>({
  ...row,
  keywords:[row.it,row.en,row.group,row.id,row.component,aliases[row.id],...categories[row.group]].join(' ').toLowerCase(),
}));

const labels = {all:'allEntries',angular:'angularOnly',react:'reactOnly',planned:'backlog'};
const layouts = {'assistant-sidecar':'sidecar','assistant-launcher':'floating','activity-summary':'workbench'};

// Export canonical fragments, never the visitor's preferences, query or storage.
function record({group,it,en,status,id,component,screen,pattern,source,evidence,recipe}) {
  const layout = layouts[id];
  return {
    group, it, en, status, id:id ?? null, component:component ?? null,
    example:component ? '#' + component + (layout ? '?layout=' + layout : '') : null,
    pattern:pattern ? '#' + pattern : null,
    integration:recipe ? '#setup?recipe=' + recipe : null,
    study:screen ? '#screens?study=' + screen : null,
    source:source ?? null, evidence:evidence ?? null,
  };
}

function csv(records,separator) {
  const line = fields=>fields.map(field=>'"' + (field ?? '').replaceAll('"','""') + '"').join(separator);
  return '\uFEFF' + [line(Object.keys(records[0])),...records.map(item=>line(Object.values(item)))].join('\r\n') + '\r\n';
}

function download(visible,format,lang) {
  const items = visible.map(record);
  if (!items.length) return;
  const json = format === 'json';
  const content = json ? JSON.stringify(items,null,2) : csv(items, lang==='it' ? ';' : ',');
  const type = json ? 'application/json' : 'text/csv;charset=utf-8';
  const href = URL.createObjectURL(new window.Blob([content],{type}));
  const anchor = document.createElement('a');
  anchor.download = 'keanui.' + format;
  anchor.href = href;
  anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(href),30000);
}

export function inventory({t,url,local,escape,state}) {
  const values = ['all',...new Set(rows.map(item=>item.status))];
  const options = values.map(value=>{
    const label = t(labels[value]||value);
    return `<option value="${value}" data-label="${label}" ${value===state.availability?'selected':''}>${label}</option>`;
  }).join('');
  const groups = Object.entries(categories).map(([group,names])=>
    `<option value="${group}" ${state.category===group?'selected':''}>${local(names)}</option>`).join('');
  const content = rows.map(row=>{
    const {pattern,component,status,screen,source,group,id,recipe} = row;
    const link = component ? url(component, layouts[id] ? {layout:layouts[id]} : {}) : null;
    return `<article ${id?`data-extension="${id}"`:'data-inventory'} data-coverage="${status}">
      <div><small>${local(categories[group])} · ${t(id?'extra':'historical')}</small>
      <h2>${escape(row[state.lang])}</h2></div>
      <span class="availability">${t(labels[status]||status)}</span>
      <div class="destinations">
        ${pattern?`<a data-pattern="${pattern}" href="${url(pattern,{framework:'angular'})}">${component?'Angular':t('live')}${icon('arrow-forward')}</a>`:''}
        ${link?`<a href="${link}">${t('live')}${icon('arrow-forward')}</a>`:''}
        ${recipe?`<a href="${url('setup',{recipe})}">${t('code')}${icon('arrow-forward')}</a>`:''}
        ${screen?`<a href="${url('screens',{study:screen})}">${t('study')}${icon('image')}</a>`:''}
        ${source?`<a rel="noopener noreferrer" target="_blank" href="${escape(source)}">${t('source')}${icon('open-in-new')}</a>`:''}
      </div>
    </article>`;
  }).join('');
  return `<h1>${t('inventory')}</h1><p class="lead">${t('indexIntro')} ${t('auditHint')}</p>
    <div class="inventory-tools">
      <input type="search" id="filter" maxlength="120" placeholder="${t('filter')}" aria-label="${t('filter')}">
      <select id="category" aria-label="${t('category')}"><option value="all">${t('category')}</option>${groups}</select>
      <select id="availability" aria-label="${t('coverage')}">${options}</select>
    </div>
    <div class="exports">
      <p role="status"><span id="matches"></span> <span id="unit" data-one="${t('entry')}" data-many="${t('items')}"></span></p>
      ${['csv','json'].map(format=>`<button type="button" data-export="${format}" aria-label="${t('exportResults')} ${format.toUpperCase()}" title="${t('exportResults')} ${format.toUpperCase()}">${format.toUpperCase()}</button>`).join('')}
    </div>
    <div class="inventory">${content}</div><p id="empty" hidden>${t('empty')}</p>`;
}

export function filterInventory(state, url) {
  const search = document.querySelector('#filter');
  const group = document.querySelector('#category');
  const coverage = document.querySelector('#availability');
  const entries = document.querySelectorAll('.inventory article');
  const buttons = document.querySelectorAll('[data-export]');
  for (const button of buttons) {
    button.onclick = ()=>download(rows.filter((_,index)=>!entries[index].hidden),button.dataset.export,state.lang);
  }
  const normalize = value=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  search.value = state.find || '';
  function filter() {
    const term = normalize(search.value.trim());
    const counts = {all:0};
    entries.forEach((element,index)=>{
      const row = rows[index];
      const match = (group.value==='all' || group.value===row.group) && normalize(row.keywords).includes(term);
      if (match) {
        counts.all++;
        counts[row.status] = (counts[row.status] ?? 0) + 1;
      }
      element.hidden = !match || (coverage.value!=='all' && coverage.value!==row.status);
    });
    for (const option of coverage.options) {
      option.textContent = `${option.dataset.label} (${counts[option.value] ?? 0})`;
    }
    const count = counts[coverage.value] ?? 0;
    const unit = document.querySelector('#unit');
    unit.textContent = count===1 ? unit.dataset.one : unit.dataset.many;
    for (const button of buttons) button.disabled = !count;
    document.querySelector('#matches').textContent = count;
    document.querySelector('#empty').hidden = count>0;
  }
  function change() {
    Object.assign(state,{find:search.value,category:group.value,availability:coverage.value});
    window.history.replaceState(null,'',url('inventory'));
    for (const anchor of document.querySelectorAll('#bar .actions a, #quick > [data-id=inventory]')) {
      const current = new URL(anchor.href);
      const params = new window.URLSearchParams(current.hash.split('?')[1]);
      for (const key of ['find','category','availability']) {
        if (!state[key] || state[key]==='all') params.delete(key);
        else params.set(key,state[key]);
      }
      anchor.hash = '#inventory' + (params.size?'?'+params:'');
    }
    filter();
  }
  search.oninput = change;
  group.onchange = change;
  coverage.onchange = change;
  filter();
}
