/* global location, URLSearchParams, getComputedStyle */
import { messages } from './messages.mjs';
import { landscapes } from './landscapes.mjs';

const $ = (selector) => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'it' ? 'it' : 'en';
const text = messages[lang];
document.documentElement.lang = lang;
document.documentElement.dataset.keanuTheme = params.get('theme') === 'dark' ? 'dark' : 'light';
document.title = 'Vista — ' + text.all;
for (const el of document.querySelectorAll('[data-copy]')) el.textContent = text[el.dataset.copy];
for (const el of document.querySelectorAll('[data-label]')) {
  el.title = text[el.dataset.label];
  el.setAttribute('aria-label', el.title);
}
const localPaths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list: 'M3 5h2 M9 5h12 M3 12h2 M9 12h12 M3 19h2 M9 19h12',
  heart: 'M12 21C7 17 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-5 9-10 13Z',
};
function icon(name) {
  const shape = localPaths[name]
    ? `<path d="${localPaths[name]}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
    : `<use href="../sprite.svg#keanu-icon-${name}" width="24" height="24"/>`;
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${shape}</svg>`;
}
for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);

const items = $('#items');
const search = $('input');
const dialog = $('dialog');
const saved = new Set([0, 5]);
let filter = 'all';
let sorted = false;
let list = false;
let visible = [];
let index = 0;
search.placeholder = text.search;

function render() {
  const query = search.value.toLocaleLowerCase(lang).trim();
  visible = landscapes.filter(({ id, group }) =>
    (filter === 'all' || filter === group || (filter === 'saved' && saved.has(id))) &&
    text.titles[id].toLocaleLowerCase(lang).includes(query));
  if (sorted) visible.sort((a, b) => text.titles[a.id].localeCompare(text.titles[b.id], lang));
  $('h1').textContent = text[filter];
  for (const el of document.querySelectorAll('[data-filter]')) el.setAttribute('aria-pressed', String(el.dataset.filter === filter));
  $('#saved small').textContent = saved.size;
  $('#list').setAttribute('aria-pressed', String(list));
  $('#grid').setAttribute('aria-pressed', String(!list));
  $('#sort span').textContent = sorted ? text.byName : text.curated;
  $('#empty').hidden = visible.length > 0;
  $('footer [role=status]').textContent = text.count(visible.length);
  items.classList.toggle('list', list);
  items.replaceChildren(...visible.map(({ id, src, group }, i) => {
    const button = document.createElement('button');
    button.innerHTML = `<span class="art"><img src="${src}" alt="">${saved.has(id) ? '<i>' + icon('heart') + '</i>' : ''}</span>
      <span class="title">${text.titles[id]}</span><span class="group">${text[group]}</span><small>SVG</small>`;
    button.setAttribute('aria-label', text.titles[id] + (saved.has(id) ? ', ' + text.saved : ''));
    button.onclick = () => { index = i; preview(); dialog.showModal(); };
    return button;
  }));
}

function preview() {
  const { id, src } = visible[index];
  $('#name').textContent = text.titles[id];
  $('#image').innerHTML = `<img alt="${text.titles[id]}" src="${src}">`;
  $('#download').href = src;
  $('#download').download = text.titles[id] + '.svg';
  $('#star').setAttribute('aria-pressed', String(saved.has(id)));
  $('#position').textContent = (index + 1) + ' / ' + visible.length;
  $('#previous').disabled = $('#next').disabled = visible.length < 2;
}

function move(step) {
  index = (index + step + visible.length) % visible.length;
  preview();
}

for (const el of document.querySelectorAll('[data-filter]')) el.onclick = () => {
  filter = el.dataset.filter;
  search.value = '';
  render();
  $('.content').scrollTop = 0;
};
$('#reset').onclick = () => { $('#all').click(); search.focus(); };
$('#list').onclick = () => { list = true; render(); };
$('#grid').onclick = () => { list = false; render(); };
$('#sort').onclick = () => { sorted = !sorted; render(); };
search.oninput = render;
$('#close').onclick = () => dialog.close();
dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
$('#previous').onclick = () => move(-1);
$('#next').onclick = () => move(1);
$('#star').onclick = () => {
  const { id } = visible[index];
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  preview();
};
// Keep the preview sequence stable while someone removes favourites. Reconcile on return.
dialog.onclose = () => {
  render();
  (items.children[Math.min(index, visible.length - 1)] ?? $('#reset')).focus();
};

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (dialog.open) {
    if (key === 'ArrowRight' || key === 'ArrowLeft') move(key === 'ArrowRight' ? 1 : -1);
  } else if ((key === '/' && event.target !== search) || (key === 'f' && (event.ctrlKey || event.metaKey))) {
    event.preventDefault();
    search.focus();
    search.select();
  } else if (event.target === search && key === 'Escape') {
    search.value = '';
    render();
  } else if (event.target.parentElement === items && key.startsWith('Arrow')) {
    const columns = list ? 1 : getComputedStyle(items).gridTemplateColumns.split(' ').length;
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns };
    const position = Array.from(items.children).indexOf(event.target);
    items.children[position + steps[key]]?.focus();
    event.preventDefault();
  }
});
render();
