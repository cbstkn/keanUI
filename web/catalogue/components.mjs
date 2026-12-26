// Keep the workspace commands executable when the entire setup block is copied.
function start(framework, provider) {
  const gallery = `./web/${framework}/gallery`;
  const styles = framework === 'angular' ? 'ui' : 'ui-css';
  return `# From the workspace root
pnpm install --frozen-lockfile
pnpm --filter '{${gallery}}^...' run --if-present build
pnpm --filter ${gallery} start

# Global styles.scss in your own app
# @use '@keanui/design/scss/brands/default' as brand;
# @use '@keanui/design/scss/brands/styles' as presets;
# @use '@keanui/design/scss' as design;
# @use '@keanui/${styles}/scss' as ui;
# @include brand.tokens();
# @include presets.tokens();
# @include design.base();
# @include ui.styles();
#
# Set the style on the page root so dialogs inherit it too
# <html lang="en" data-keanu-style="quiet">

${provider}`;
}

export const setup = {
  angular: start('angular', `# angular.json → styles
# ["@angular/cdk/overlay-prebuilt.css", "src/styles.scss"]
#
# main.ts
# import '@angular/localize/init';
# import { bootstrapApplication } from '@angular/platform-browser';
# import { provideKeanuUi } from '@keanui/ui';
# import { App } from './app';
# bootstrapApplication(App, {
#   providers: [provideKeanuUi({ density: 'standard' })]
# });`),
  react: start('react', `# main.tsx
# import './styles.scss';
# import { createRoot } from 'react-dom/client';
# import { UiProvider } from '@keanui/ui-react';
# import { App } from './app';
# createRoot(document.getElementById('root')!).render(
#   <UiProvider locale="en"><App /></UiProvider>
# );`),
};

function indent(code, spaces) {
  return code.replace(/^./gm, (first) => ' '.repeat(spaces) + first);
}

// Each example is one importable component. Only template dependencies belong in Angular's imports.
function angular(imports, template, fields = '', extra = '') {
  const core = ['Component', fields.includes('input.required') && 'input', fields.includes('inject(') && 'inject', /\bsignal[<(]/.test(fields) && 'signal'].filter(Boolean).join(', ');
  const names = [imports, extra].filter(Boolean).join(', ');
  return `import { ${core} } from '@angular/core';
${names ? `import { ${names} } from '@keanui/ui';\n` : ''}
@Component({
  selector: 'app-example',
${imports ? `  imports: [${imports}],\n` : ''}  template: \`
${indent(template, 4)}
  \`
})
export class Example {${fields ? `\n${indent(fields, 2)}\n` : ''}}`;
}

function react(imports, jsx, body = '', params = '') {
  const hooks = ['useEffect', 'useState'].filter(name=>body.includes(name));
  return `${hooks.length ? `import { ${hooks.join(', ')} } from 'react';\n` : ''}${imports ? `import { ${imports} } from '@keanui/ui-react';\n` : ''}
export function Example(${params}) {
${body ? `${indent(body, 2)}\n` : ''}  return (
${indent(jsx, 4)}
  );
}`.trim();
}

// These four form controls are native elements styled with the shared classes in both adapters.
function native(markup) {
  return { angular: angular('', markup), react: react('', markup.replaceAll('class=', 'className=').replaceAll(' checked', ' defaultChecked')) };
}

function sheet(method, title, content, options = '') {
  const config = options ? `, { ${options} }` : '';
  const args = method === 'open' ? '' : ', null';
  return {
    angular: angular('KeanuButton, KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent',
      `<button type="button" kButton
  (click)="sheets.${method}(panel${args}${config})">
  ${title}
</button>
<ng-template #panel>
  <header kDialogHeader>
    <h2 kDialogTitle>${title}</h2>
  </header>
  <div kDialogContent>${content}</div>
</ng-template>`, 'readonly sheets = inject(KeanuSheets);', 'KeanuSheets'),
    react: react('DialogHeader, DialogTitle, DialogContent, useSheets',
      `<button type="button" className="keanu-button"
  onClick={() => sheets.${method}(Panel, null${config})}>
  ${title}
</button>`, 'const sheets = useSheets();') + `

function Panel() {
  return (
    <>
      <DialogHeader>
        <DialogTitle>${title}</DialogTitle>
      </DialogHeader>
      <DialogContent>${content}</DialogContent>
    </>
  );
}`,
  };
}

const confirmOptions = `{
  title: 'Archive project?',
  message: 'You can restore it later.',
  confirmLabel: 'Archive'
}`;
const question = `{
  message: 'Open the latest version?',
  accept: 'Open', decline: 'Later'
}`;
const periods = `[
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { disabled: true, value: 'year', label: 'Year' }
]`;
const rows = `[{ id: 'a', name: 'North' }, { id: 'b', name: 'West' }]`;
const projectHint = 'Use a short name.';
const columns = `[
  { key: 'name', header: 'Project', sortable: true, phone: 'title' }
] as const`;
const commands = `[
  { id: 'new', label: 'New project', icon: 'add' },
  { id: 'export', label: 'Export list', icon: 'download' }
]`;
const sections = `[
  { label: 'Work', items: [
    { id: 'inbox', label: 'Inbox', icon: 'inbox', href: '#inbox', count: 12 },
    { id: 'projects', label: 'Projects', icon: 'document', href: '#projects' },
    { id: 'calendar', label: 'Calendar', icon: 'calendar', href: '#calendar', count: 3 }
  ] },
  { label: 'Team', items: [
    { id: 'people', label: 'People', icon: 'people', href: '#people' },
    { id: 'places', label: 'Places', icon: 'location', href: '#places' }
  ] },
  { items: [
    { id: 'settings', label: 'Settings', icon: 'settings', href: '#settings' }
  ] }
] as const`;
const projects = `[
  { id: 1, name: 'North', open: true },
  { id: 0, name: 'West', open: false }
]`;
const localePaths = '\n\n// Serve the same page under /en/ and /it/ or pass a custom href function.';

// Keep both examples self-contained. Their small, synchronous host uses local sample replies.
const conversation = `

// Each message owns a choice of replies. A new version keeps the other replies intact.
type Chat = Map<string, { replies: AssistantMessage[]; selected: number }>;

function visible(chat: Chat) {
  const messages: AssistantMessage[] = [];
  let parent = 'root';
  while (chat.has(parent)) {
    const { replies, selected } = chat.get(parent)!;
    const branch = { position: selected + 1, total: replies.length };
    const message = replies[selected]!;
    messages.push({ ...message, branch });
    parent = message.id;
  }
  return messages;
}

function update(chat: Chat, event: string | AssistantAction): Chat {
  const next = new Map(chat);
  const path = visible(chat);
  const add = (parent: string, message: Omit<AssistantMessage, 'id'>) => {
    const siblings = chat.get(parent)?.replies ?? [];
    const id = parent + '/' + siblings.length;
    next.set(parent, { replies: [...siblings, { ...message, id }], selected: siblings.length });
    return id;
  };
  const answer = (parent: string, text: string) => add(parent, {
    role: 'assistant', text,
    summary: 'Checked the schedule',
    tools: [{ label: 'Project lookup', status: 'done' }],
    sources: [{ id: 'plan', label: 'Schedule', detail: 'North · Friday at 16:00' }]
  });
  const ask = (parent: string, text: string) => {
    const id = add(parent, { role: 'user', text });
    answer(id, /review/i.test(text) ? 'The review is still open.' : 'North is due on Friday.');
  };

  if (typeof event === 'string') {
    ask(path.at(-1)?.id ?? 'root', event);
    return next;
  }
  const index = path.findIndex(item => item.id === event.id);
  if (index < 0) return chat;
  const parent = path[index - 1]?.id ?? 'root';
  const { replies, selected } = chat.get(parent)!;
  const message = replies[selected]!;
  switch (event.type) {
    case 'edit': ask(parent, event.text); break;
    case 'retry': answer(parent, 'The next deadline is Friday at 16:00.'); break;
    case 'fork':
      if (message.role === 'user') ask(parent, message.text);
      else answer(parent, message.text);
      break;
    case 'previous':
    case 'next': {
      const target = selected + (event.type === 'next' ? 1 : -1);
      if (replies[target]) next.set(parent, { replies, selected: target });
      break;
    }
    case 'feedback': {
      const voted = { ...message, feedback: event.value };
      next.set(parent, { replies: replies.with(selected, voted), selected });
    }
  }
  return next;
}`;

const initialChat = "update(new Map(), 'Which project is due next?')";
const prompts = "['Show the deadline', 'Check the review']";
const messageTypes = 'type AssistantMessage, type AssistantAction';

const loginCopy = `{
  brand: 'Atlas', heading: 'Sign in', description: 'Open your workspace.',
  username: 'Account', password: 'Password', signIn: 'Continue', busy: 'Signing in…',
  showPassword: 'Show password', hidePassword: 'Hide password', required: 'Required'
}`;
const slides = `[
  { title: 'North', description: 'Design review', icon: 'document' },
  { title: 'West', description: 'Site visit', icon: 'location' },
  { title: 'East', description: 'Team meeting', icon: 'people' }
] as const`;
const storySteps = `[
  { id: 'gather', title: 'Gathers', description: 'Every order enters the same list.' },
  { id: 'queue', title: 'Puts in order', description: 'On top is what waits for you.' }
]`;
const storyPoints = `[
  { label: '1 Dec', value: 0 },
  { label: '8 Dec', value: 1010 },
  { label: '15 Dec', value: 2186 },
  { label: '24 Dec', value: 2916 }
]`;
const consentLabels = `{
  title: 'Privacy settings', description: 'Choose optional services.',
  necessary: 'Essential services are always active.',
  analytics: 'Usage statistics', media: 'Embedded videos',
  accept: 'Accept all', reject: 'Reject all', save: 'Save choices', manage: 'Manage choices'
}`;
const consentSetup = "createConsent({ version: 'v1', purposes: ['analytics', 'media'] })";
const recovery = {
  403: ['Access denied', 'Ask your administrator for access.'],
  404: ['Page not found', 'Check the address or return home.'],
  500: ['Something went wrong', 'Try again in a few minutes.'],
  503: ['Service unavailable', 'We are carrying out maintenance. Try again later.'],
  offline: ['Connection lost', 'Check your connection and try again.'],
};

export function courtesyExample(framework, status = '404') {
  const [heading, description] = recovery[status];
  const retry = status === 'offline' || status === '500' || status === '503';
  const action = retry ? 'Try again' : 'Go home';
  const command = retry ? 'window.location.reload()' : "window.location.assign('/')";
  const copy = `{
  brand: 'Atlas', heading: '${heading}', offline: 'Offline',
  description: '${description}', action: '${action}'
}`;
  const value = status === 'offline' ? "'offline'" : status;
  const collection = status === '404' || status === 'offline';
  const support = status === '500';
  const extra = collection ? 'Carousel' : support ? 'SupportCode' : '';
  const angularChild = collection ? '<div kCarousel label="Projects" [slides]="slides"></div>'
    : support ? '<span kSupportCode code="ST-4827"></span>' : '';
  const reactChild = collection ? '<Carousel label="Projects" slides={slides} />'
    : support ? '<SupportCode code="ST-4827" />' : '';
  return framework === 'angular'
    ? angular(collection ? 'KeanuCourtesyPage, KeanuCarousel' : support ? 'KeanuCourtesyPage, KeanuSupportCode' : 'KeanuCourtesyPage',
      `<div kCourtesyPage [copy]="copy" [status]="${value}" (action)="recover()">
  ${angularChild}
</div>`,
      `readonly copy = ${copy};
${collection ? 'readonly slides = ' + slides + ';\n' : ''}recover() { ${command}; }`)
    : react('CourtesyPage' + (extra ? ', ' + extra : ''),
      `<CourtesyPage copy={copy} status={${value}} onAction={() => ${command}}>
  ${reactChild}
</CourtesyPage>`,
      `const copy = ${copy};${collection ? '\nconst slides = ' + slides + ';' : ''}`);

}

import { inputs, names } from './site/inputs.mjs';

function inputExample(id, it, en) {
  const {label, value, config} = inputs[id];
  const type = Array.isArray(value)
    ? id === 'date-range-picker' ? 'readonly [string, string]' : id === 'range-slider' ? 'readonly [number, number]' : 'readonly string[]'
    : id === 'number-input' ? 'number | null' : typeof value;
  const name = names[id];
  const options = JSON.stringify(config, null, 2).replace(/"([a-zA-Z]+)":/g, '$1:');
  const initial = JSON.stringify(value);
  return {
    id, group:'forms', it, en,
    angular: angular('Keanu' + name,
      `<div k${name} label="${label}" name="${id}" [config]="config" [(value)]="value"></div>`,
      `value: ${type} = ${initial};\nreadonly config = ${options} as const;`),
    react: react(name, `<${name} label="${label}" name="${id}" {...config} value={value} onValueChange={setValue} />`,
      `const [value, setValue] = useState<${type}>(${initial});\nconst config = ${options} as const;`),
  };
}

export const components = [
  inputExample('select', ['Elenco a discesa', 'Scegli un progetto da un elenco raggruppato.'], ['Select', 'Choose a project from a grouped list.']),
  inputExample('combobox', ['Ricerca con suggerimenti', 'Cerca un cliente e aggiungilo se manca.'], ['Combobox', 'Find a client and add a missing name.']),
  inputExample('multiselect', ['Selezione multipla', 'Assegna più persone e rimuovile singolarmente.'], ['Multiselect', 'Assign several people and remove them individually.']),
  inputExample('tag-input', ['Campo etichette', 'Crea, convalida e rimuovi etichette.'], ['Tag input', 'Create, validate and remove tags.']),
  inputExample('number-input', ['Campo numerico', 'Regola una quantità con unità e limiti.'], ['Number input', 'Adjust a quantity with units and bounds.']),
  inputExample('otp-input', ['Codice monouso', 'Digita o incolla le cifre di un codice.'], ['OTP input', 'Type or paste a one-time code.']),
  inputExample('date-picker', ['Selettore di data', 'Scegli un giorno dal calendario.'], ['Date picker', 'Pick a single day on a calendar.']),
  inputExample('date-range-picker', ['Intervallo di date', 'Confronta due mesi e conferma un periodo.'], ['Date range picker', 'Compare two months and confirm a period.']),
  inputExample('time-picker', ['Selettore di orario', 'Scegli un orario a intervalli regolari.'], ['Time picker', 'Choose a time at regular intervals.']),
  inputExample('slider', ['Cursore', 'Trascina un valore lungo una scala graduata.'], ['Slider', 'Drag a value along a graduated scale.']),
  inputExample('range-slider', ['Cursore per intervalli', 'Imposta un budget minimo e massimo.'], ['Range slider', 'Set a minimum and maximum budget.']),
  inputExample('toggle', ['Pulsante a due stati', 'Attiva o disattiva un filtro.'], ['Toggle', 'Turn a filter on or off.']),
  inputExample('toggle-group', ['Gruppo di pulsanti', 'Cambia vista o densità in una barra di pulsanti.'], ['Toggle group', 'Change view or density in a row of buttons.']),

  {
    id: 'login-page', group: 'pages',
    it: ['Pagina di accesso', 'Accedi con nome utente e password. Nella demo usa solo dati inventati.'],
    en: ['Login page', 'Sign in with a username and password. Use only fictional credentials in the demo.'],
    angular: angular('KeanuLoginPage, KeanuCarousel', `<div kLoginPage [copy]="copy" [busy]="busy()" [error]="error()"
  (signIn)="submit($event)">
  <div kCarousel layout="poster" label="Projects" [slides]="slides"></div>
</div>`, `readonly copy = ${loginCopy};
readonly slides = ${slides};
readonly authenticate = input.required<(data: LoginCredentials) => Promise<void>>();
readonly busy = signal(false);
readonly error = signal('');

async submit(data: LoginCredentials) {
  this.busy.set(true);
  this.error.set('');
  try { await this.authenticate()(data); }
  catch { this.error.set('Sign-in failed. Try again.'); }
  finally { this.busy.set(false); }
}`, 'type LoginCredentials'),
    react: react('LoginPage, Carousel, type LoginCredentials', `<LoginPage copy={copy} busy={busy} error={error} onSignIn={submit}>
  <Carousel layout="poster" label="Projects" slides={slides} />
</LoginPage>`,
      `const copy = ${loginCopy};
const slides = ${slides};
const [busy, setBusy] = useState(false);
const [error, setError] = useState('');

async function submit(data: LoginCredentials) {
  setBusy(true);
  setError('');
  try { await authenticate(data); }
  catch { setError('Sign-in failed. Try again.'); }
  finally { setBusy(false); }
}`, '{ authenticate }: { authenticate: (data: LoginCredentials) => Promise<void> }'),
  },
  {
    id: 'courtesy-page', group: 'pages',
    it: ['Pagina di cortesia', 'Spiega un errore 403, 404, 500, 503 o una connessione assente e offri un modo per proseguire.'],
    en: ['Courtesy page', 'Explain a 403, 404, 500, 503 or offline state and offer a way forward.'],
    angular: courtesyExample('angular'),
    react: courtesyExample('react'),
  },
  {
    id: 'scene', group: 'pages',
    it: ['Scena', 'Dai a una pagina o a un’intera app un campo di luce su cui poggiare titoli e schede.'],
    en: ['Scene', 'Give a page or a whole app a field of light for its headlines and cards to lie on.'],
    angular: angular('KeanuButton, KeanuCard, KeanuHeadline, KeanuScene', `<section kScene layout="opening" live>
  <div kHeadline size="display" align="center" [level]="1"
    heading="Every order in one place." quiet="And you always know the next.">
    <button type="button" kButton variant="primary">Open the orders</button>
  </div>
  <article kCard surface="floating">Hardware North · Ready to send</article>
</section>`),
    react: react('Button, Card, Headline, Scene', `<Scene layout="opening" live>
  <Headline size="display" align="center" level={1}
    heading="Every order in one place." quiet="And you always know the next.">
    <Button type="button" className="keanu-button-primary">Open the orders</Button>
  </Headline>
  <Card surface="floating">Hardware North · Ready to send</Card>
</Scene>`),
  },
  {
    id: 'headline', group: 'pages',
    it: ['Titolo grande', 'Apri una pagina o una sezione con un’idea sola, in due frasi di peso diverso.'],
    en: ['Headline', 'Open a page or a section with one thought, in two sentences of different weight.'],
    angular: angular('KeanuButton, KeanuHeadline', `<div kHeadline heading="It comes in, it queues, it leaves." quiet="You only look at the first."
  lead="What waits for you is always on top.">
  <button type="button" kButton variant="primary">Open the orders</button>
</div>`),
    react: react('Button, Headline', `<Headline heading="It comes in, it queues, it leaves." quiet="You only look at the first."
  lead="What waits for you is always on top.">
  <Button type="button" className="keanu-button-primary">Open the orders</Button>
</Headline>`),
  },
  {
    id: 'steps', group: 'pages',
    it: ['Passaggi', 'Racconta come funziona qualcosa un passaggio alla volta, accanto alla scena che cambia.'],
    en: ['Steps', 'Tell how something works one step at a time, beside a scene that changes.'],
    angular: angular('KeanuCard, KeanuScene, KeanuSteps', `<div kSteps label="How it works" [items]="items" [(value)]="step"><section kScene>
  <article kCard surface="floating">{{ step() === 'queue' ? 'One payment to chase' : 'Three new orders' }}</article>
</section></div>`, `readonly items = ${storySteps};
readonly step = signal<string | undefined>('gather');`),
    react: react('Card, Scene, Steps', `<Steps label="How it works" items={items} value={step} onValueChange={setStep}>
  <Scene>
    <Card surface="floating">{step === 'queue' ? 'One payment to chase' : 'Three new orders'}</Card>
  </Scene>
</Steps>`, `const items = ${storySteps};
const [step, setStep] = useState('gather');`),
  },
  {
    id: 'area-chart', group: 'data',
    it: ['Andamento', 'Mostra come cresce un totale nel tempo, a tutta larghezza.'],
    en: ['Area chart', 'Show how a total grows over time, from edge to edge.'],
    angular: angular('KeanuAreaChart', `<div kAreaChart label="Received in December" [points]="points"></div>`, `readonly points = ${storyPoints};`),
    react: react('AreaChart', `<AreaChart label="Received in December" points={points} />`, `const points = ${storyPoints};`),
  },
  {
    id: 'carousel', group: 'data',
    it: ['Carosello', 'Sfoglia una sequenza di immagini o schede con tastiera, gesti o pulsanti.'],
    en: ['Carousel', 'Browse a slideshow of images or cards with keys, swipes or buttons.'],
    angular: angular('KeanuCarousel', `<div kCarousel label="Projects" [slides]="slides" layout="feature"></div>`,
      `readonly slides = ${slides};`),
    react: react('Carousel', `<Carousel label="Projects" slides={slides} layout="feature" />`,
      `const slides = ${slides};`),
  },
  {
    id: 'consent', group: 'feedback',
    it: ['Consenso ai cookie', 'Scegli quali servizi facoltativi attivare e rivedi le preferenze sulla privacy.'],
    en: ['Cookie consent', 'Choose optional services that use cookies and revisit privacy settings.'],
    angular: angular('KeanuConsent', `<div kConsent [controller]="consent" [labels]="labels"></div>`,
      `readonly labels = ${consentLabels};
readonly consent = ${consentSetup};
readonly startAnalytics = input.required<() => () => void>();
readonly startMedia = input.required<() => () => void>();
private dispose: (() => void)[] = [];

ngOnInit() {
  this.dispose = [
    this.consent.gate('analytics', this.startAnalytics()),
    this.consent.gate('media', this.startMedia())
  ];
}
ngOnDestroy() { this.dispose.forEach(stop => stop()); }`, 'createConsent'),
    react: react('Consent, createConsent', `<Consent controller={consent} labels={labels} />`,
      `const labels = ${consentLabels};
const [consent] = useState(() => ${consentSetup});
useEffect(() => consent.gate('analytics', startAnalytics), [consent, startAnalytics]);
useEffect(() => consent.gate('media', startMedia), [consent, startMedia]);`,
      '{ startAnalytics, startMedia }: { startAnalytics: () => () => void; startMedia: () => () => void }'),
  },
  {
    id: 'button', group: 'actions',
    it: ['Pulsante', 'Dai risalto a un’azione con una parola, un’icona o entrambe.'],
    en: ['Button', 'Highlight an action with a label, an icon or both.'],
    angular: angular('KeanuButton', `<button type="button" kButton variant="primary" icon="add">New project</button>`),
    react: react('Button', `<Button type="button" icon="add" className="keanu-button-primary">
  New project
</Button>`),
  },
  {
    id: 'tooltip', group: 'actions',
    it: ['Suggerimento', 'Mostra il nome di un comando al passaggio del mouse o al focus.'],
    en: ['Tooltip', 'Reveal a control’s name on hover or keyboard focus.'],
    angular: angular('KeanuTooltip, KeanuIcon', `<button type="button" class="keanu-icon-button"
  aria-label="Search" kTooltip>
  <span kIcon name="search"></span>
</button>`),
    react: react('Tooltip, Icon', `<Tooltip text="Search">
  <button type="button" className="keanu-icon-button" aria-label="Search">
    <Icon name="search" />
  </button>
</Tooltip>`),
  },
  {
    id: 'icon', group: 'actions',
    it: ['Icona', 'Usa un simbolo del tema e dagli un nome se compare da solo.'],
    en: ['Icon', 'Use a theme icon and give it a name when it stands alone.'],
    angular: angular('KeanuIcon', '<span kIcon name="calendar" label="Calendar"></span>'),
    react: react('Icon', '<Icon name="calendar" label="Calendar" />'),
  },
  {
    id: 'page-header', group: 'layout',
    it: ['Intestazione', 'Filtra i progetti o aggiungine uno dalle azioni accanto al titolo.'],
    en: ['Page header', 'Filter projects or add one using the actions beside the title.'],
    angular: angular('KeanuPageHeader, KeanuButton', `<div kPageHeader title="Projects" context="North / Sample" layout="inline"
  description="Every project of the team, newest first." phoneDetails>
  <button kButton type="button" icon="filter" [attr.aria-expanded]="filters"
    (click)="filters = !filters">Filters</button>
  <button kButton type="button" variant="primary" icon="add"
    [attr.aria-expanded]="adding" (click)="adding = !adding">New project</button>
</div>
<select #status class="keanu-select" aria-label="Status" [hidden]="!filters"
  (change)="openOnly = status.value === 'open'">
  <option value="all">All</option>
  <option value="open">Open</option>
</select>
@if (adding) {
  <form (submit)="$event.preventDefault(); create(name.value.trim())">
    <input #name class="keanu-input" aria-label="Project name" required />
    <button kButton type="submit">Create</button>
  </form>
}
<ul>
  @for (project of projects; track project.id) {
    @if (!openOnly || project.open) { <li>{{ project.name }}</li> }
  }
</ul>`, `filters = false;
adding = false;
openOnly = false;
projects = ${projects};

create(name: string) {
  if (!name) return;
  this.projects.unshift({ id: this.projects.length, name, open: true });
  this.adding = false;
}`),
    react: react('PageHeader, Button', `<>
  <PageHeader title="Projects" context="North / Sample" layout="inline"
    description="Every project of the team, newest first." phoneDetails>
    <Button type="button" icon="filter" aria-expanded={filters}
      onClick={() => setFilters(!filters)}>Filters</Button>
    <Button type="button" icon="add" className="keanu-button-primary"
      aria-expanded={adding} onClick={() => setAdding(!adding)}>New project</Button>
  </PageHeader>
  <select className="keanu-select" aria-label="Status" hidden={!filters}
    onChange={event => setOpenOnly(event.target.value === 'open')}>
    <option value="all">All</option>
    <option value="open">Open</option>
  </select>
  {adding && <form action={create}>
    <input name="name" className="keanu-input" aria-label="Project name" required />
    <Button type="submit">Create</Button>
  </form>}
  <ul>{projects.filter(p => !openOnly || p.open).map(p =>
    <li key={p.id}>{p.name}</li>
  )}</ul>
</>`, `const [filters, setFilters] = useState(false);
const [adding, setAdding] = useState(false);
const [openOnly, setOpenOnly] = useState(false);
const [projects, setProjects] = useState(${projects});

function create(data: FormData) {
  const name = String(data.get('name') ?? '').trim();
  if (!name) return;
  setProjects(items => [{ id: items.length, name, open: true }, ...items]);
  setAdding(false);
}`),
  },
  {
    id: 'scroll-row', group: 'layout',
    it: ['Riga scorrevole', 'Scorri i collegamenti mantenendo in vista la pagina attiva.'],
    en: ['Scroll row', 'Scroll through links while keeping the active page in view.'],
    angular: angular('KeanuScrollRow', `<nav class="tabs" kScrollRow aria-label="Project">
  <a href="#overview" aria-current="page">Overview</a>
  <a href="#history">History</a>
</nav>`) + '\n\n// styles.scss (after setup)\n// .tabs { @include ui.scroll-row(); }',
    react: react('ScrollRow', `<ScrollRow render={<nav />} className="tabs" aria-label="Project">
  <a href="#overview" aria-current="page">Overview</a>
  <a href="#history">History</a>
</ScrollRow>`) + '\n\n// styles.scss (after setup)\n// .tabs { @include ui.scroll-row(); }',
  },
  {
    id: 'sheet', group: 'layout',
    it: ['Pannello modale', 'Apri un pannello con sfondo oscurato e focus al suo interno.'],
    en: ['Sheet', 'Open a panel that dims the page and keeps keyboard focus inside.'],
    ...sheet('open', 'Project details', 'North · 12 files'),
  },
  {
    id: 'dialog', group: 'layout',
    it: ['Finestra di dialogo', 'Porta al centro della pagina un’attività breve.'],
    en: ['Dialog', 'Bring a short task to the centre of the page.'],
    ...sheet('openDialog', 'Project summary', 'Three tasks are due today.', "width: 'narrow'"),
  },
  {
    id: 'side-sheet', group: 'layout',
    it: ['Pannello laterale', 'Apri i dettagli a destra lasciando visibile la pagina.'],
    en: ['Side sheet', 'Show details on the right while keeping the page in view.'],
    ...sheet('openSideSheet', 'Activity', 'Two files added today.', "width: 'regular'"),
  },
  {
    id: 'bottom-sheet', group: 'layout',
    it: ['Pannello dal basso', 'Sul telefono i pannelli si aprono dal basso e si chiudono con un gesto.'],
    en: ['Bottom sheet', 'On phones, sheets open from the bottom and close with a swipe.'],
    ...sheet('openDialog', 'Downloads', 'Your files are ready.', "density: 'comfortable'"),
  },
  {
    id: 'confirmation', group: 'actions',
    it: ['Conferma', 'Chiedi conferma prima di applicare una modifica importante.'],
    en: ['Confirmation', 'Ask before making a change with lasting effects.'],
    angular: angular('KeanuButton', `<button type="button" kButton (click)="archive()">
  Archive
</button>
@if (archived()) { <p>Archived</p> }`, `readonly sheets = inject(KeanuSheets);
readonly archived = signal(false);

archive() {
  this.sheets.confirm(${indent(confirmOptions, 2).trimStart()}).closed.subscribe(ok => {
    if (ok) this.archived.set(true);
  });
}`, 'KeanuSheets'),
    react: react('useSheets', `<>
  <button type="button" className="keanu-button" onClick={archive}>
    Archive
  </button>
  {archived && <p>Archived</p>}
</>`, `const sheets = useSheets();
const [archived, setArchived] = useState(false);

async function archive() {
  if (await sheets.confirm(${indent(confirmOptions, 2).trimStart()})) setArchived(true);
}`),
  },
  {
    id: 'messages', group: 'feedback',
    it: ['Messaggi', 'Raccogli conferme, avvisi ed errori in un’unica area della pagina.'],
    en: ['Messages', 'Show confirmations, warnings and errors in one place.'],
    angular: angular('KeanuButton, KeanuMessages', `<div kMessages></div>
<button type="button" kButton
  (click)="feedback.success('Draft saved.')">
  Save draft
</button>`, 'readonly feedback = inject(KeanuFeedback);', 'KeanuFeedback'),
    react: react('Messages, useFeedback', `<>
  <Messages />
  <button type="button" className="keanu-button"
    onClick={() => feedback.success('Draft saved.')}>
    Save draft
  </button>
</>`, 'const feedback = useFeedback();'),
  },
  {
    id: 'question', group: 'feedback',
    it: ['Domanda', 'Proponi due risposte senza interrompere il lavoro.'],
    en: ['Question', 'Offer two answers without interrupting the task.'],
    angular: angular('KeanuButton, KeanuQuestion', `<button type="button" kButton (click)="check()">
  Check for updates
</button>
<div kQuestion></div>`, `readonly feedback = inject(KeanuFeedback);

async check() {
  const open = await this.feedback.ask(${indent(question, 2).trimStart()});
  if (open) window.location.reload();
}`, 'KeanuFeedback'),
    react: react('Question, useFeedback', `<>
  <button type="button" className="keanu-button" onClick={check}>
    Check for updates
  </button>
  <Question />
</>`, `const feedback = useFeedback();

async function check() {
  const open = await feedback.ask(${indent(question, 2).trimStart()});
  if (open) window.location.reload();
}`),
  },
  {
    id: 'notice', group: 'feedback',
    it: ['Avviso', 'Spiega cosa è successo accanto al contenuto interessato.'],
    en: ['Notice', 'Explain what happened beside the affected content.'],
    angular: angular('KeanuNotice', `<div kNotice tone="warning" heading="Offline"
  message="Changes will sync when you reconnect."></div>`),
    react: react('Notice', `<Notice tone="warning" heading="Offline"
  message="Changes will sync when you reconnect." />`),
  },
  {
    id: 'countdown', group: 'feedback',
    it: ['Conto alla rovescia', 'Mostra quanti secondi mancano al prossimo tentativo.'],
    en: ['Countdown', 'Show how many seconds remain before the next attempt.'],
    angular: angular('KeanuCountdown', '<span kCountdown [deadline]="retryAt"></span>',
      'readonly retryAt = Date.now() + 30_000;'),
    react: react('Countdown', '<Countdown deadline={retryAt} />',
      'const [retryAt] = useState(() => Date.now() + 30_000);'),
  },
  {
    id: 'support-code', group: 'feedback',
    it: ['Codice di assistenza', 'Fornisci un codice da copiare per segnalare un problema.'],
    en: ['Support code', 'Give people a reference they can copy into a support request.'],
    angular: angular('KeanuSupportCode', '<span kSupportCode code="S-0428"></span>'),
    react: react('SupportCode', '<SupportCode code="S-0428" />'),
  },
  {
    id: 'copy-feedback', group: 'actions',
    it: ['Copia negli appunti', 'Conferma la copia o offri il testo da selezionare a mano.'],
    en: ['Copy to clipboard', 'Confirm a successful copy or offer the text for manual selection.'],
    angular: angular('KeanuCopyFeedback', `<span kCopyFeedback value="PRJ-084" label="Copy reference"
  copiedMessage="Reference copied"
  manualMessage="Select and copy the reference."></span>`),
    react: react('CopyFeedback', `<CopyFeedback value="PRJ-084" label="Copy reference"
  copiedMessage="Reference copied"
  manualMessage="Select and copy the reference." />`),
  },
  {
    id: 'empty-state', group: 'feedback',
    it: ['Stato vuoto', 'Spiega perché mancano i risultati e indica come proseguire.'],
    en: ['Empty state', 'Explain why there are no results and suggest what to do next.'],
    angular: angular('KeanuEmptyState', '<div kEmptyState kind="filtered-empty"></div>'),
    react: react('EmptyState', '<EmptyState kind="filtered-empty" />'),
  },
  {
    id: 'skeleton', group: 'feedback',
    it: ['Segnaposto', 'Riserva lo spazio per le righe durante il caricamento.'],
    en: ['Skeleton', 'Hold space for rows while their contents load.'],
    angular: angular('KeanuSkeleton', '<div kSkeleton label="Loading projects" [rows]="4"></div>'),
    react: react('Skeleton', '<Skeleton label="Loading projects" rows={4} />'),
  },
  {
    id: 'progress', group: 'feedback',
    it: ['Avanzamento', 'Mostra a che punto è un’operazione, anche quando la durata è incerta.'],
    en: ['Progress', 'Show how work is progressing, even when the duration is unknown.'],
    angular: angular('KeanuProgress', '<div kProgress label="Uploading" [value]="65" percentage></div>'),
    react: react('Progress', '<Progress label="Uploading" value={65} percentage />'),
  },
  {
    id: 'field-error', group: 'forms',
    it: ['Errore del campo', 'Collega il messaggio di errore al campo da correggere.'],
    en: ['Field error', 'Connect an error message to the field that needs attention.'],
    angular: angular('KeanuFieldError', `<input class="keanu-input" aria-label="Project name"
  aria-invalid="true" aria-describedby="name-error" />
<p id="name-error" kFieldError>Enter a project name.</p>`),
    react: react('FieldError', `<>
  <input className="keanu-input" aria-label="Project name"
    aria-invalid="true" aria-describedby="name-error" />
  <FieldError id="name-error">Enter a project name.</FieldError>
</>`),
  },
  {
    id: 'pager', group: 'data',
    it: ['Paginazione', 'Sfoglia i risultati e scegli quante righe vedere per pagina.'],
    en: ['Pagination', 'Browse results and choose how many rows to show per page.'],
    angular: angular('KeanuPager', `<div kPager label="Project pages" [total]="120"
  [(page)]="page" [(size)]="size" [sizes]="[10, 25, 50]"></div>`, `page = 0;
size = 10;`),
    react: react('Pager', `<Pager label="Project pages" total={120}
  page={page} onPageChange={setPage}
  size={size} onSizeChange={setSize} sizes={[10, 25, 50]} />`,
    `const [page, setPage] = useState(0);
const [size, setSize] = useState(10);`),
  },
  {
    id: 'status-chip', group: 'data',
    it: ['Etichetta di stato', 'Rendi leggibile lo stato di una voce anche senza il colore.'],
    en: ['Status chip', 'Make an item’s status clear even without colour.'],
    angular: angular('KeanuStatusChip', '<span kStatusChip tone="positive">Approved</span>'),
    react: react('StatusChip', '<StatusChip tone="positive">Approved</StatusChip>'),
  },
  {
    id: 'language-menu', group: 'layout',
    it: ['Menu delle lingue', 'Cambia lingua mantenendo la pagina e i filtri correnti.'],
    en: ['Language menu', 'Switch languages while keeping the current page and filters.'],
    angular: angular('KeanuLanguageMenu', '<span kLanguageMenu labelled></span>') + localePaths,
    react: react('LanguageMenu', '<LanguageMenu labelled />') + localePaths,
  },
  {
    id: 'flag', group: 'layout',
    it: ['Bandiera', 'Affianca una bandiera al nome della lingua.'],
    en: ['Flag', 'Pair a flag with the written name of a language.'],
    angular: angular('KeanuFlag', '<span><span kFlag code="gb"></span> English</span>'),
    react: react('Flag', '<span><Flag code="gb" /> English</span>'),
  },
  {
    id: 'segmented-control', group: 'forms',
    it: ['Controllo segmentato', 'Scegli una sola opzione tra poche alternative sempre visibili.'],
    en: ['Segmented control', 'Pick one option from a short list of visible alternatives.'],
    angular: angular('KeanuSegmentedControl', `<div kSegmentedControl label="Period"
  [options]="periods" [(value)]="period"></div>`, `readonly periods = ${periods};
period: string | undefined = 'week';`),
    react: react('SegmentedControl', `<SegmentedControl label="Period"
  options={periods} value={period} onValueChange={setPeriod} />`, `const periods = ${periods};
const [period, setPeriod] = useState('week');`),
  },
  {
    id: 'card', group: 'data',
    it: ['Scheda informativa', 'Raggruppa titolo, dettagli e azioni su una superficie piana, in rilievo o in vetro.'],
    en: ['Card', 'Group a heading, details and actions on a panel, raised surface or glass.'],
    angular: angular('KeanuCard', `<div kCard surface="panel" padding="standard">
  <strong>North</strong>
  <div>Project review</div>
</div>`),
    react: react('Card', `<Card surface="panel" padding="standard">
  <strong>North</strong>
  <div>Project review</div>
</Card>`),
  },
  {
    id: 'kpi', group: 'data',
    it: ['Indicatore KPI', 'Affianca a un valore la variazione e l’andamento nel tempo.'],
    en: ['KPI', 'Pair a value with its change and trend over time.'],
    angular: angular('KeanuKpi', `<div kKpi label="Active projects" [value]="24"
  [delta]="{ value: 4, tone: 'positive' }" period="since Monday"
  [series]="[20, 21, 19, 22, 24]"></div>`),
    react: react('Kpi', `<Kpi label="Active projects" value={24}
  delta={{ value: 4, tone: 'positive' }} period="since Monday"
  series={[20, 21, 19, 22, 24]} />`),
  },
  {
    id: 'table', group: 'data',
    it: ['Tabella', 'Ordina e seleziona righe che diventano schede negli spazi stretti.'],
    en: ['Table', 'Sort and select rows that turn into cards in narrow spaces.'],
    angular: angular('KeanuTable, KeanuCell', `<div kTable label="Projects" [rows]="rows"
  [columns]="columns" [rowKey]="key">
  <ng-template kCell="status" let-row>{{ row.status }}</ng-template>
</div>`, `readonly rows = [
  { id: 'a', name: 'North', status: 'Active' },
  { id: 'b', name: 'West', status: 'Pending' }
];
readonly columns = [
  { key: 'name', header: 'Project', sortable: true, phone: 'title' },
  { key: 'status', header: 'Status', phone: 'detail' }
] as const;
readonly key = (row: { id: string }) => row.id;`),
    react: react('Table', `<Table label="Projects" rows={rows}
  columns={columns} rowKey={row => row.id} />`, `const rows = ${rows};
const columns = ${columns};`),
  },
  {
    id: 'command-palette', group: 'actions',
    it: ['Ricerca comandi', 'Trova e scegli un comando digitando poche lettere.'],
    en: ['Command palette', 'Find and select a command by typing a few letters.'],
    angular: angular('KeanuButton, KeanuCommandsTrigger', `<button type="button" kButton kCommands [commands]="commands"
  (chosen)="choice = $event">Commands</button>
<output>{{ choice }}</output>`, `readonly commands = ${commands};
choice = '';`),
    react: react('CommandsTrigger', `<>
  <CommandsTrigger commands={commands} onChosen={setChoice}>
    Commands
  </CommandsTrigger>
  <output>{choice}</output>
</>`, `const commands = ${commands};
const [choice, setChoice] = useState('');`),
  },
  {
    id: 'sidebar', group: 'layout',
    it: ['Barra laterale', 'Cambia sezione e mantieni visibile la voce attiva anche nel menu ridotto.'],
    en: ['Sidebar', 'Switch sections and keep the active item visible even in the collapsed menu.'],
    angular: angular('KeanuSidebar, KeanuPageHeader, KeanuPhoneFold, KeanuIcon', `<div class="keanu-workspace">
  <details kPhoneFold class="keanu-workspace-menu">
    <summary><span kIcon name="menu"></span>Work<span kIcon name="chevron-down"></span></summary>
    <div kSidebar label="Main" [sections]="sections"
      [current]="current.id" [(collapsed)]="collapsed"
      (navigate)="select($event)"></div>
  </details>
  <section class="keanu-workspace-body">
    <div kPageHeader [title]="current.label"></div>
  </section>
</div>`, `readonly sections = ${sections};
current: SidebarItem = this.sections[0].items[1];
collapsed = false;

select({ item, event }: SidebarNavigation) {
  event.preventDefault();
  this.current = item;
}`, 'type SidebarItem, type SidebarNavigation'),
    react: react('Sidebar, PageHeader, PhoneFold, Icon, type SidebarItem', `<div className="keanu-workspace">
  <PhoneFold className="keanu-workspace-menu">
    <summary><Icon name="menu" />Work<Icon name="chevron-down" /></summary>
    <Sidebar label="Main" sections={sections} current={current.id}
      collapsed={collapsed} onCollapsedChange={setCollapsed}
      onNavigate={(item, event) => {
        event.preventDefault();
        setCurrent(item);
      }} />
  </PhoneFold>
  <section className="keanu-workspace-body">
    <PageHeader title={current.label} />
  </section>
</div>`, `const sections = ${sections};
const [current, setCurrent] = useState<SidebarItem>(sections[0].items[1]);
const [collapsed, setCollapsed] = useState(false);`),
  },
  {
    id: 'password-field', group: 'forms',
    it: ['Campo password', 'Mostra o nascondi la password lasciando intatto il campo del modulo. Nella demo usa dati inventati.'],
    en: ['Password field', 'Show or hide a password while keeping the original input. Use fictional data in the demo.'],
    angular: angular('KeanuPasswordField', `<div class="keanu-field">
  <label class="keanu-field-label" [for]="fieldId()">New password</label>
  <span kPasswordField showLabel="Show password" hideLabel="Hide password">
    <input [id]="fieldId()" class="keanu-input" type="password" autocomplete="new-password"
      autocapitalize="none" spellcheck="false" />
  </span>
</div>`, 'readonly fieldId = input.required<string>();'),
    react: react('PasswordField', `<div className="keanu-field">
  <label className="keanu-field-label" htmlFor={fieldId}>New password</label>
  <PasswordField showLabel="Show password" hideLabel="Hide password">
    <input id={fieldId} className="keanu-input" type="password" autoComplete="new-password"
      autoCapitalize="none" spellCheck={false} />
  </PasswordField>
</div>`, '', '{ fieldId }: { fieldId: string }'),
  },
  {
    id: 'field', group: 'forms',
    it: ['Campo del modulo', 'Accompagna ogni campo con un’etichetta e una breve indicazione.'],
    en: ['Form field', 'Give each field a clear label and a short hint.'],
    ...native(`<div>
  <label class="keanu-field">
    <span class="keanu-field-label">Project name</span>
    <input class="keanu-input" name="project" aria-description="${projectHint}" />
    <span class="keanu-field-hint" aria-hidden="true">${projectHint}</span>
  </label>
  <label class="keanu-field">
    <span class="keanu-field-label">Status</span>
    <select class="keanu-select" name="status">
      <option>Open</option>
      <option>Closed</option>
    </select>
  </label>
  <label class="keanu-field">
    <span class="keanu-field-label">Notes</span>
    <textarea class="keanu-textarea" name="notes"></textarea>
  </label>
</div>`),
  },
  {
    id: 'choice', group: 'forms',
    it: ['Casella di controllo', 'Seleziona un’opzione toccando la casella o il testo.'],
    en: ['Checkbox', 'Select an option by tapping the box or its label.'],
    ...native(`<label class="keanu-choice">
  <input type="checkbox" class="keanu-checkbox" name="updates" checked />
  <span>Notification on the phone</span>
</label>`),
  },
  {
    id: 'switch', group: 'forms',
    it: ['Interruttore', 'Attiva o disattiva subito una preferenza.'],
    en: ['Switch', 'Turn a setting on or off immediately.'],
    ...native(`<label class="keanu-choice">
  <input type="checkbox" role="switch" class="keanu-switch" name="sound" checked />
  <span>Read the answers aloud</span>
</label>`),
  },
  {
    id: 'choices', group: 'forms',
    it: ['Gruppo di opzioni', 'Raggruppa le possibili risposte a una domanda.'],
    en: ['Radio group', 'Group the possible answers to one question.'],
    ...native(`<fieldset class="keanu-choices">
  <legend class="keanu-choices-legend">Who can read the project</legend>
  <label class="keanu-choice">
    <input class="keanu-radio" type="radio" name="access" value="me" checked />
    <span>Only me</span>
  </label>
  <label class="keanu-choice">
    <input class="keanu-radio" type="radio" name="access" value="team" />
    <span>My team</span>
  </label>
</fieldset>`),
  },
  {
    id: 'phone-fold', group: 'layout',
    it: ['Sezione richiudibile', 'Riduci i dettagli sul telefono e mostrali sugli schermi più grandi.'],
    en: ['Phone fold', 'Collapse details on phones and show them on larger screens.'],
    angular: angular('KeanuPhoneFold', `<details class="notes" kPhoneFold>
  <summary>Notes</summary>
  <p>Changes are saved automatically.</p>
</details>`) + '\n\n// styles.scss (after setup)\n// .notes { @include ui.phone-fold(); }',
    react: react('PhoneFold', `<PhoneFold className="notes">
  <summary>Notes</summary>
  <p>Changes are saved automatically.</p>
</PhoneFold>`) + '\n\n// styles.scss (after setup)\n// .notes { @include ui.phone-fold(); }',
  },
  {
    id: 'density', group: 'layout',
    it: ['Densità', 'Regola la spaziatura dei controlli in una sezione.'],
    en: ['Density', 'Adjust the spacing of controls within a section.'],
    angular: angular('KeanuDensity, KeanuButton', `<div kDensity="compact">
  <button type="button" kButton icon="add">Add row</button>
</div>`),
    react: react('Density, Button', `<Density value="compact">
  <Button type="button" icon="add">Add row</Button>
</Density>`),
  },
  {
    id: 'assistant', group: 'assistant',
    it: ['Assistente', 'Modifica una domanda, rigenera la risposta o apri un nuovo ramo. Confronta le versioni e verifica le fonti.'],
    en: ['Assistant', 'Edit a question, retry an answer or start a new branch. Compare versions and check the sources.'],
    angular: angular('KeanuAssistant', `<div kAssistant layout="chat" [messages]="messages"
  [suggestions]="suggestions" (send)="dispatch($event)"
  (action)="dispatch($event)"></div>`, `readonly suggestions = ${prompts};
private chat = ${initialChat};
messages = visible(this.chat);

dispatch(event: string | AssistantAction) {
  this.chat = update(this.chat, event);
  this.messages = visible(this.chat);
}`, messageTypes) + conversation,
    react: react('Assistant, ' + messageTypes, `<Assistant layout="chat" messages={visible(chat)}
  suggestions={${prompts}} onSend={dispatch} onAction={dispatch} />`,
    `const [chat, setChat] = useState(() => ${initialChat});

function dispatch(event: string | AssistantAction) {
  setChat(current => update(current, event));
}`) + conversation,
  },
];
