import { createTheme } from './elements.mjs';
import styles from './styles.mjs';

const root = document.documentElement;
const params = new window.URLSearchParams(window.location.search);
const english = params.get('lang') === 'en';
root.lang = english ? 'en' : 'it';
const appearance = createTheme({
  style: styles.includes(params.get('style')) ? params.get('style') : 'lucid',
  theme: ['light', 'dark'].includes(params.get('theme')) ? params.get('theme') : 'system',
});
appearance.connect(root);

const template = document.querySelector('template').content;
if (english) {
  for (const element of template.querySelectorAll('[data-en]')) element.textContent = element.dataset.en;
  for (const attribute of ['label','hint','error','heading','search','value','config','placeholder']) {
    const key = 'data-en-' + attribute;
    for (const element of template.querySelectorAll('[' + key + ']')) element.setAttribute(attribute, element.getAttribute(key));
  }
}
document.querySelector('main').append(template);

const selector = document.querySelector('#style');
const language = document.querySelector('#language');
language.textContent = english ? 'IT' : 'EN';
language.setAttribute('aria-label', english ? 'IT · Italiano' : 'EN · English');
function syncLinks() {
  params.set('style', selector.value);
  params.set('lang', english ? 'it' : 'en');
  language.href = '?' + params;
}
const labels = {'ai-native':'AI-native', editorial:'Editorial Luxury'};
for (const name of styles) selector.add(new window.Option(labels[name] ?? name[0].toUpperCase() + name.slice(1), name));
selector.value = root.dataset.keanuStyle;
syncLinks();
selector.addEventListener('change', () => {
  appearance.patch({ style: selector.value });
  syncLinks();
  const url = new URL(window.location.href);
  url.searchParams.set('style', selector.value);
  window.history.replaceState(null, '', url);
});

const form = document.querySelector('form');
const notice = document.querySelector('keanu-web-notice');
form.addEventListener('submit', event => {
  event.preventDefault();
  notice.setAttribute('message', english ? 'Preferences saved for this demo.' : 'Preferenze salvate per questa demo.');
});
for (const event of ['input', 'reset']) form.addEventListener(event, () => notice.removeAttribute('message'));

const table = document.querySelector('keanu-web-table');
table.options = {
  columns: [
    { key: 'name', header: english ? 'Project' : 'Progetto', sortable: true, phone: 'title' },
    { key: 'tasks', header: english ? 'Tasks' : 'Attività', sortable: true, format: 'number', align: 'end' },
  ],
  key: row => row.name,
  rows: ['Orion', 'Delta', 'Nova', 'Halo', 'Atlas', 'Echo', 'Wave', 'Lumen']
    .map((name, i) => ({ name, tasks: [16, 5, 10, 4, 13, 12, 9, 3][i] })),
  size: 4,
};
