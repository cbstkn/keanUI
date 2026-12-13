// The same initial values drive the live gallery, code examples and the HTML guide.
export function inputExamples(lang = 'en') {
  const t = (it, en) => lang === 'it' ? it : en;
  const today = '2026-12-11';
  const project = t('Progetto', 'Project');
  const crew = t('Dimensione squadra', 'Crew size');
  const clients = [
    {value:'hc', label:'Harbour Council', meta:'12'},
    {value:'he', label:'Harrow Estates', meta:'3'},
    {value:'lh', label:'Lakehart Housing', meta:'1'},
    {value:'nw', label:'Northwind'},
    {value:'wm', label:'West Mill'},
    ...['Abbey', 'Brookfield', 'Cedar', 'Dale', 'Eastgate', 'Elm', 'Fox', 'Grove', 'Haven', 'Hill', 'Ivy', 'Juniper']
      .flatMap(place => ['Studios', 'Group', 'Works'].map(type => ({value:place+'-'+type,label:place+' '+type}))),
  ];
  const staff = [
    ['AR', 'Ada Rossi', t('Capocantiere','Site manager')],
    ['GC', 'Gio Conti', t('Geometra','Surveyor')],
    ['LB', 'Lia Bassi', t('Architetta','Architect')],
    ['ML', 'Mara Lind', t('Acquisti','Buyer')],
    ['TL', 'Teo Lind', t('Caposquadra','Foreman')],
  ].map(([value,label,meta]) => ({value, label, avatar:value, meta}));
  const active = t('Attivi','Active');
  const code = t('Codice di accesso','Sign-in code');
  const example = (id, label, value, config = {}) => ({id, label, value, config});
  const rows = [
    example('select', project, 'HF-04', {open:true, activeIndex:2, options:[
      {label:'North yard extension', value:'NY-12', meta:'NY-12', group:active, tone:'success'},
      {label:'Harbour front offices', value:'HF-04', meta:'HF-04', group:active, tone:'success'},
      {label:'Old mill conversion', value:'OM-07', meta:'OM-07', group:active, tone:'warning'},
      {label:'West school annex', value:'WS-02', meta:'WS-02', group:t('Chiusi','Closed'), tone:'muted', disabled:true},
    ]}),
    example('combobox', t('Cliente','Client'), '', {open:true, query:'Har', allowCreate:true, optionName:t('clienti','clients'), options:clients}),
    example('multiselect', t('Assegnatari','Assignees'), ['AR','TL'], {open:true, activeIndex:1, placeholder:t('Aggiungi persone','Add people'), options:staff}),
    example('tag-input', t('Etichette','Labels'), ['concrete','permits','phase 2','night#shift'], {
      query:'scaff', hint:t('Premi Invio o virgola per aggiungere, Backspace per rimuovere l’ultima etichetta','Press ↵ or comma to add a label, ⌫ to remove the last one'),
    }),
    example('number-input', crew, 12, {min:1, max:40, unit:t('persone','people'), hint:t('Da 1 a 40','Between 1 and 40')}),
    example('otp-input', code, '481', {length:6, hint:t('Inviato a a••••@northwind.example','We sent it to a••••@northwind.example')}),
    example('date-range-picker', t('Periodo','Period'), ['2026-11-24','2026-12-09'], {today, open:true}),
    example('date-picker', t('Data di inizio','Start date'), '2026-12-14', {today, open:true, activeIndex:16}),
    example('time-picker', t('Arrivo in cantiere','Arrival on site'), '08:30', {open:true, activeIndex:33, step:15}),
    example('slider', t('Imprevisti','Contingency'), 8, {min:0, max:20, unit:'%', marks:[0,5,10,15,20]}),
    example('range-slider', t('Budget','Budget band'), [40,120], {min:0, max:200, unit:'€k', marks:[0,100,200]}),
    example('toggle', t('Filtri','Filters'), true, {icon:'filter', count:3}),
    example('toggle-group', t('Densità','Density'), ['default'], {options:[
      {value:'compact',label:t('Compatta','Compact')}, {value:'default',label:t('Normale','Default')}, {value:'roomy',label:t('Ampia','Roomy')},
    ]}),
  ];
  return Object.fromEntries(rows.map(row => [row.id, row]));
}

export const inputs = inputExamples();
export const names = Object.fromEntries(Object.keys(inputs).map(id => [id, id.split('-').map(x => x[0].toUpperCase()+x.slice(1)).join('')]));

export function inputGroups(lang) {
  const t = (it,en) => lang === 'it' ? it : en;
  const rows = inputExamples(lang);
  const variant = (id, value, config = {}, label = rows[id].label) => ({id, label, value, config});
  const crew = rows['number-input'].config;
  const today = rows['date-picker'].config.today;
  const disabled = t('Disabilitato','Disabled');
  const error = t('Errore','Error');
  const group = (id, name, note, ...others) => ({
    id, name, note, items:[rows[id], ...others],
    related: id === 'slider' ? ['range-slider', t('Intervallo','Range slider')]
      : id === 'toggle' ? ['toggle-group', t('Gruppo','Toggle group')] : null,
  });
  return [
    group('select', t('Selezione','Select'), t('gruppi e stato delle opzioni','open, selected and active option')),
    group('combobox', 'Combobox', t('ricerca e creazione','typed text, matches, create row'),
      variant('combobox', '', {...rows.combobox.config, query:'Hartwell', detail:t('Nessun risultato','No match')})),
    group('multiselect', t('Selezione multipla','Multiselect'), t('persone e caselle di controllo','chips in the field, list with checkboxes')),
    group('tag-input', t('Etichette','Tag input'), t('aggiunta, rimozione ed errore','tags, caret, one invalid'),
      variant('tag-input', ['concrete','permits'], {placeholder:t('Aggiungi etichetta','Add a label'), detail:t('A riposo','At rest')})),
    group('number-input', t('Campo numerico','Number input'), t('incrementi e limiti','stepper, limits, disabled'),
      variant('number-input', 40, {...crew, detail:t('Massimo','At maximum'), hint:t('Il permesso consente fino a 40 persone','40 is the most a site permit allows')}),
      variant('number-input', 7.5, {unit:'%', step:0.5, hint:t('Incrementi di 0,5','Steps of 0.5')}, rows.slider.label),
      variant('number-input', 8, {...crew, detail:disabled, disabled:true, hint:t('Definito dal contratto','Set by the contract')})),
    group('otp-input', t('Codice monouso','One-time code'), t('parziale, completo, scaduto','focus on the 4th, filled, expired'),
      variant('otp-input', '481039', {detail:t('Completo','Filled'), hint:t('Verifica del codice','Checking the code'), loading:true}),
      variant('otp-input', '481039', {detail:error, error:t('Il codice è scaduto','The code has expired')})),
    group('date-range-picker', t('Intervallo di date','Date range picker'), t('periodi rapidi e due mesi','presets, two months, range band'),
      variant('date-range-picker', ['2026-07-01','2026-09-30'], {today, detail:t('Predefinito','Preset')}, t('Periodo del rapporto','Report period')),
      variant('date-range-picker', ['2026-12-22','2026-12-04'], {today, detail:error, error:t('La data finale precede quella iniziale','The end comes before the start')}, t('Chiusura','Site closure')),
      variant('date-range-picker', ['2027-02-01','2028-07-31'], {today, detail:disabled, disabled:true, hint:t('Definito dal contratto firmato','Set by the signed contract')}, t('Durata del contratto','Contract term'))),
    group('date-picker', t('Selettore di data','Date picker'), t('settimana da lunedì','Monday first, today, selected')),
    group('time-picker', t('Selettore di orario','Time picker'), t('intervalli di 15 minuti','every 15 minutes, selected'),
      variant('time-picker', '17:00', {step:15, hint:t('8 h 30 min in cantiere','8 h 30 min on site')}, t('Uscita','Leave'))),
    group('slider', t('Cursori','Slider'), t('valore e intervallo','value, steps, range, disabled'),
      rows['range-slider'], variant('slider',70,{unit:' dB',disabled:true,hint:t('Definito dal permesso comunale','Fixed by the council permit')}, t('Limite acustico','Noise limit'))),
    group('toggle', t('Pulsanti a due stati','Toggle'), t('singoli e in gruppo','pressed, rest, hover, disabled'),
      variant('toggle',false,{icon:'visibility'},t('Mostra archiviati','Show archived')),
      variant('toggle',false,{icon:'notifications'},t('Segui','Watch')),
      variant('toggle',false,{icon:'lock',disabled:true},t('Blocca','Lock')),
      variant('toggle-group',['list'],{options:[
        {label:t('Lista','List'),value:'list',icon:'list'}, {label:t('Bacheca','Board'),value:'board',icon:'board'}, {label:t('Calendario','Calendar'),value:'calendar',icon:'calendar'},
      ]},t('Vista','View')), rows['toggle-group']),
  ];
}
