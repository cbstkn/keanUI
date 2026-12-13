/* global URLSearchParams, location, Option, Blob, setTimeout */
import { glyph } from './catalogue/icons.mjs';
import proposal from './proposal.mjs';
import { components } from './catalogue/components.mjs';

const text = {
  it:{
    revision:'Proposta', intro:'Prova le alternative. Scegline una o suggerisci una modifica.',
    language:'English', framework:'Framework', theme:'Tema', size:'Larghezza',
    light:'Chiaro', dark:'Scuro', auto:'Adattiva', phone:'Telefono',
    choose:'Scegli',clear:'Annulla scelta',code:'Codice',full:'Espandi',collapse:'Riduci',
    save:'Salva preferenza',download:'Scarica preferenza', saved:'Preferenza salvata.',done:'Invia il file scaricato nella conversazione.',
    prompt:'Cosa conserveresti o cambieresti?', hint:'Scrivi un commento anche se nessuna opzione ti convince.',
    error:'Salvataggio non riuscito. Riprova o scarica il file.',
  },
  en:{
    revision:'Proposal', intro:'Try the alternatives. Choose one or suggest a change.',
    language:'Italiano', framework:'Framework', theme:'Theme', size:'Width',
    light:'Light', dark:'Dark', auto:'Auto', phone:'Phone',
    choose:'Choose',clear:'Clear choice',code:'Code',full:'Expand',collapse:'Collapse',
    save:'Save preference',download:'Download preference', saved:'Preference saved.',done:'Share the downloaded file in the conversation.',
    prompt:'What would you keep or change?', hint:'Leave a note even if neither option feels right.',
    error:'Could not save your preference. Retry or download the file.',
  },
};

const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const local = params.get('session') === 'local' && location.hostname === '127.0.0.1';
let lang = params.get('lang') === 'en' ? 'en' : 'it';
const read = value => typeof value === 'string' ? value : value[lang];
const t = key => text[lang][key];
const select = id => $('#' + id).value;
const choice = () => $('input[name=pick]:checked')?.value ?? null;
const letters = 'ABCD';
const controls = { framework:['angular','react'],theme:['light','dark'],size:['auto','phone'] };
const option = (parent, tag, value, className) => {
  const item = document.createElement(tag);
  if (value) item.textContent = value;
  if (className) item.className = className;
  parent.append(item);
  return item;
};
function valid() {
  $('#save').disabled = busy || !(choice() || $('#notes').value.trim());
}
let busy = false;

function card(spec, key, selected) {
  const card = option($('#options'), 'article');
  const head = option(card, 'div', '', 'heading');
  const pick = option(head, 'label');
  const input = option(pick, 'input');
  Object.assign(input,{ type:'radio', name:'pick', value:key, checked:selected === key });
  option(pick, 'strong', key);
  const title = option(pick,'span');
  option(title, 'span', read(spec.title), 'title');
  const caption = [spec.style, spec.brand, spec.density].filter(Boolean).join(' · ');
  option(title, 'small', caption);
  const expand = option(head, 'button', t('full'));
  expand.setAttribute('aria-expanded','false');
  expand.onclick = () => {
    const wide = card.classList.toggle('expanded');
    expand.textContent = t(wide ? 'collapse' : 'full');
    expand.setAttribute('aria-expanded',String(wide));
    if (wide) card.scrollIntoView({block:'start'});
  };
  if (spec.detail) option(card, 'p', read(spec.detail), 'detail');
  const stage = option(card,'div','','examples');
  const foot = option(card, 'div', '', 'links');
  for (const { id, ...variant } of spec.components) {
    const name = components.find(entry => entry.id === id)[lang][0];
    const query = new URLSearchParams({
      ...variant, style:spec.style, theme:select('theme'),
      brand:spec.brand ?? 'default', density:spec.density ?? 'standard',
    });
    const frame = option(stage, 'iframe');
    frame.title = key + ' · ' + name;
    frame.src = 'catalogue/examples/' + select('framework') + '/' + lang + '/?embed=' + id + '&' + query;
    frame.className = ['assistant','table','sidebar'].includes(id) ? 'tall' :
      ['dialog','sheet','bottom-sheet','side-sheet','command-palette','confirmation','messages'].includes(id) ? 'medium' : 'short';
    const link = option(foot, 'a', t('code') + ' · ' + name);
    link.insertAdjacentHTML('afterbegin',glyph('code'));
    link.href = 'catalogue/#' + id + '?' + query + '&lang=' + lang + '&framework=' + select('framework') + '&mode=code';
    link.target = '_blank';
    link.rel = 'noopener';
  }
  const choose = option(foot,'button',t('choose') + ' ' + key,'choose');
  choose.onclick = () => {
    input.click();
    clear.focus({ preventScroll:true });
  };
  const clear = option(foot,'button',t('clear'),'clear');
  clear.onclick = () => {
    input.checked = false;
    choose.focus({ preventScroll:true });
    $('#status').textContent = '';
    valid();
  };
}

function draw() {
  const selected = choice();
  document.documentElement.lang = lang;
  document.title = $('h1').textContent = read(proposal.question);
  $('#intro').textContent = t('intro');
  $('#revision').textContent = t('revision') + ' ' + String(proposal.revision).padStart(2,'0');
  $('#language').textContent = t('language');
  $('#language').lang = lang === 'it' ? 'en' : 'it';
  $('#prompt').textContent = t('prompt');
  $('#notes').placeholder = t('hint');
  $('#save').textContent = t(local ? 'save' : 'download');
  $('#status').textContent = '';
  for (const [id, values] of Object.entries(controls)) {
    const control = $('#' + id);
    control.setAttribute('aria-label', t(id));
    const previous = control.value || (values.includes(params.get(id)) ? params.get(id) : values[0]);
    control.replaceChildren();
    for (const value of values) {
      const title = id === 'framework' ? value[0].toUpperCase() + value.slice(1) : t(value);
      control.add(new Option(title,value));
    }
    control.value = previous;
  }
  $('#library').href = 'catalogue/#overview?lang=' + lang + '&framework=' + select('framework');
  document.documentElement.dataset.theme = select('theme');
  $('#options').dataset.size = select('size');
  $('#options').replaceChildren();
  proposal.options.forEach((value,i) => card(value,letters[i],selected));
  valid();
}

$('#language').onclick = () => { lang = lang === 'it' ? 'en' : 'it'; draw(); };
$('.settings').onchange = draw;
document.addEventListener('input', () => { $('#status').textContent = ''; valid(); });

function download(result) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([result],{type:'application/json'}));
  link.download = proposal.id + '-v' + proposal.revision + '.feedback.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
}
$('form').onsubmit = async event => {
  event.preventDefault();
  if ($('#save').disabled) return;
  const { id, revision, digest } = proposal;
  const body = JSON.stringify({id,revision,digest,lang,choice:choice(),notes:$('#notes').value.trim(),
    framework:select('framework'),theme:select('theme'),size:select('size')},null,2);
  if (!local) {
    download(body);
    $('#status').textContent = t('done');
    return;
  }
  busy = true;
  valid();
  try {
    const response = await fetch('feedback',{method:'POST',headers:{'Content-Type':'application/json'},body});
    if (response.status !== 204) throw Error();
    $('#status').textContent = t('saved');
  } catch {
    $('#status').textContent = t('error');
    const retry = option($('#status'),'button',t('download'));
    retry.type = 'button';
    retry.onclick = () => download(body);
  } finally {
    busy = false;
    valid();
  }
};

draw();
