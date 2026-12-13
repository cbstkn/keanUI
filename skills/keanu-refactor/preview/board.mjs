/* global Blob, setTimeout */
const words = {
  it:{
    review:'Revisione UI', language:'English', screen:'Schermata', desktop:'Desktop', phone:'Mobile',
    pair:'Affianca', overlay:'Sovrapponi', before:'Prima', after:'Proposta', zoom:'Ingrandisci',
    scrub:'Divisore', close:'Chiudi', why:'Perché cambiare', notes:'Note sulla schermata',
    privacy:'Le note restano in questa scheda. Esportale prima di chiuderla. Il file raccoglie i commenti su tutte le schermate e non autorizza modifiche.',
    save:'Esporta note', exported:'Esportazione avviata', identity:'Dettagli della revisione',
    revision:'Modifiche', digest:'Anteprima',
  },
  en:{
    review:'UI review', language:'Italiano', screen:'Screen', desktop:'Desktop', phone:'Mobile',
    pair:'Side by side', overlay:'Overlay', before:'Before', after:'Proposal', zoom:'Enlarge',
    scrub:'Divider', close:'Close', why:'Why change this', notes:'Notes on this screen',
    privacy:'Notes stay in this tab. Export them before closing it. The file includes comments on all screens and does not authorize changes.',
    save:'Export notes', exported:'Export started', identity:'Review details',
    revision:'Changes', digest:'Preview',
  },
};

const el = id => document.getElementById(id);
const captures = document.querySelector('.captures');
const dialog = document.querySelector('dialog');
const {title, revision, digest, screens, files} = JSON.parse(el('spec').textContent);
const notes = screens.map(()=>'');
let language = 'it';
let index = 0;
let device = 'desktop';

const local = field => typeof field === 'string' ? field : field[language];
const display = (id, value) => { el(id).textContent = value; };
const pressed = (id, active) => el(id).setAttribute('aria-pressed',String(active));

function renderImages() {
  const screen = screens[index];
  el('phone').disabled = !screen.phone;
  if (!screen[device]) device = 'desktop';
  const capture = screen[device];
  for (const id of ['phone','desktop']) pressed(id,device === id);
  captures.classList.toggle('phone',device === 'phone');
  display('dimensions',capture.width + ' × ' + capture.height + ' px');
  for (const id of ['before','after']) {
    const image = el(id);
    image.alt = [local(screen.title),screen.state,words[language][id]].join(' · ');
    image.src = files[capture[id]];
    el('zoom-'+id).setAttribute('aria-label',words[language].zoom + ' · ' + words[language][id]);
  }
}

function renderScreen() {
  const screen = screens[index];
  display('counter',words[language].screen + ' ' + (index + 1) + ' / ' + screens.length);
  display('screen-title',local(screen.title));
  display('route',screen.route);
  display('state',screen.state);
  display('why',local(screen.why));
  el('changes').replaceChildren(...screen.changes.map(change=>{
    const item = document.createElement('li');
    item.textContent = local(change);
    return item;
  }));
  el('notes').value = notes[index];
  display('status','');
  renderImages();
}

function translate() {
  document.documentElement.lang = language;
  document.title = local(title) + ' · ' + words[language].review;
  display('project',local(title));
  for (const label of document.querySelectorAll('[data-word]')) {
    label.textContent = words[language][label.dataset.word];
  }
  el('screen').replaceChildren(...screens.map((screen,i)=>{
    const option = document.createElement('option');
    option.value = String(i);
    option.textContent = [local(screen.title), screen.state, screen.route].join(' · ');
    option.selected = i === index;
    return option;
  }));
  renderScreen();
}

function compare(overlay) {
  pressed('pair',!overlay);
  pressed('overlay',overlay);
  captures.classList.toggle('overlay',overlay);
  el('scrub').hidden = !overlay;
}
function divide() {
  const split = el('slider').value + '%';
  captures.style.setProperty('--split', split);
  document.querySelector('output').value = split;
}

el('language').onclick = () => {
  language = language === 'it' ? 'en' : 'it';
  translate();
};
el('screen').onchange = event => {
  index = Number(event.target.value);
  renderScreen();
};
for (const id of ['phone','desktop']) {
  el(id).onclick = () => { device = id; renderImages(); };
}
el('overlay').onclick = () => compare(true);
el('pair').onclick = () => compare(false);
el('slider').oninput = divide;
for (const id of ['before','after']) {
  el('zoom-'+id).onclick = () => {
    display('modal-title',el(id).alt);
    dialog.querySelector('img').src = el(id).src;
    dialog.querySelector('img').alt = el(id).alt;
    dialog.showModal();
    dialog.scrollTo(0,0);
  };
}
el('close').onclick = () => dialog.close();

el('notes').oninput = event => {
  notes[index] = event.target.value;
  el('export').disabled = !notes.some(note=>note.trim());
  display('status','');
};
el('export').onclick = () => {
  const feedback = screens.map(({route,state},i)=>({route,state,text:notes[i].trim()})).filter(note=>note.text);
  const json = JSON.stringify({revision,digest,notes:feedback},null,2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([json],{type:'application/json'}));
  link.download = 'review-' + digest.slice(0,12) + '.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  display('status',words[language].exported);
};

document.querySelector('.hash').textContent = '#' + revision.slice(0,10);
display('revision',revision);
display('digest',digest);
translate();
compare(false);
divide();
