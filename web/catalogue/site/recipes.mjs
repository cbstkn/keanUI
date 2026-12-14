// The catalogue test compiler type-checks these examples as standalone components.
const loadCities = `async function findCities(query: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const cities = ['Roma', 'Rovigo', 'Torino'];
  return cities.filter(city => city.toLowerCase().startsWith(query.toLowerCase()));
}`;

const checkAvailability = `// Replace this local example with the application's availability service.
function available(name: string) {
  return Promise.resolve(name.toLowerCase() !== 'reader');
}`;

const mcpClient = `import { createMcpHost, type McpApp } from '@keanui/agent-core/mcp';

export function connectCalendar(threadId: string) {
  const mcp = createMcpHost({
    threadId, serverName: 'Calendar',
    urlOrigins: ['https://connect.example.test'],
    proxyUrl: 'https://sandbox.example.test/proxy',
  });
  return {
    mcp,
    // Pass capabilities to the MCP client before connecting.
    capabilities: mcp.capabilities,
    onRequest: mcp.onElicit,
    showWeek: (resource: McpApp['resource']) =>
      mcp.openApp({ title: 'Calendar', resource, arguments: { week: 24 } }),
  };
}`;

export const recipes = {
  validation: {
    lead: [
      'Usa required e minLength per le regole standard. Per ogni validatore personalizzato aggiungi una funzione. Prova “ab”, “root” (riservato), “reader” (verifica asincrona simulata) e “editor” (valido). Il campo collega gli errori e segnala l’attesa con aria-busy. Ripeti i controlli sul server.',
      'Start with required and minLength. Add a function for each custom validator. Try “ab”, “root” (reserved), “reader” (simulated async check) and “editor” (valid). The field links error messages and signals pending checks with aria-busy. Validate again on the server.',
    ],
    angular: `import { Component, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { KeanuButton, KeanuField } from '@keanui/ui';

${checkAvailability}

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, KeanuButton, KeanuField],
  template: \`
    <form [formGroup]="form" (ngSubmit)="form.valid && save.emit(form.controls.name.value)">
      <label for="name">Name</label>
      <input id="name" class="keanu-input" formControlName="name" [kField]="messages" />
      <button type="submit" kButton [disabled]="form.pending">Save</button>
      <button type="reset" kButton>Reset</button>
    </form>
  \`
})
export class Account {
  readonly save = output<string>();
  readonly messages = {
    required: 'Enter a name', minlength: 'Enter at least three characters',
    reserved: 'Reserved name', taken: 'Already taken'
  };
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required, Validators.minLength(3),
        field => String(field.value).toLowerCase() === 'root' ? { reserved: true } : null
      ],
      asyncValidators: [async field => await available(field.value) ? null : { taken: true }]
    })
  });
}`,
    react: `import { useForm } from '@keanui/ui-react';

${checkAvailability}

export function Account({ save }: { save: (name: string) => void }) {
  const form = useForm({ defaultValues: { name: '' } });
  const { isValidating, isSubmitting } = form.formState;
  return (
    <form noValidate onSubmit={form.handleSubmit(values => save(values.name))}>
      <label>Name
        <input className="keanu-input" {...form.field('name', {
          required: 'Enter a name',
          minLength: { value: 3, message: 'Enter at least three characters' },
          validate: {
            reserved: value => value.toLowerCase() !== 'root' || 'Reserved name',
            available: async value => await available(value) || 'Already taken'
          }
        })} />
      </label>
      {form.error('name')}
      <button type="submit" className="keanu-button" disabled={isValidating || isSubmitting}>Save</button>
      <button type="button" className="keanu-button" onClick={() => form.reset()}>Reset</button>
    </form>
  );
}`,
  },
  lookup: {
    lead: [
      'Il controllo attende 200 ms e ignora le risposte superate. Sostituisci i dati locali in findCities passando il segnale di annullamento a fetch.',
      'The controller waits 200 ms and ignores stale responses. Replace the local data in findCities and pass the abort signal to fetch.',
    ],
    angular: `import { Component } from '@angular/core';
import { injectAutocomplete } from '@keanui/ui';

@Component({
  selector: 'app-search',
  template: \`
    <label>City
      <input #query class="keanu-input" list="cities"
        (input)="city.search(query.value)" />
    </label>
    <datalist id="cities">
      @for (name of city.state().items; track name) {
        <option [value]="name"></option>
      }
    </datalist>
  \`
})
export class Search {
  readonly city = injectAutocomplete({ load: findCities, debounceMs: 200 });
}

${loadCities}`,
    react: `import { useId } from 'react';
import { useAutocomplete } from '@keanui/ui-react';

export function Search() {
  const id = useId();
  const city = useAutocomplete({ load: findCities, debounceMs: 200 });
  return (
    <label>City
      <input className="keanu-input" list={id}
        onChange={event => city.search(event.target.value)} />
      <datalist id={id}>
        {city.state.items.map(name => <option key={name} value={name} />)}
      </datalist>
    </label>
  );
}

${loadCities}`,
  },
  records: {
    lead: [
      'Il controller sincronizza selezione, ordinamento e pagine. Sostituisci i dati con setRows. Usa setQuery per cercare nelle colonne.',
      'The controller keeps selection, sorting and pagination in sync. Replace data with setRows. Use setQuery to search across columns.',
    ],
    angular: `import { Component } from '@angular/core';
import { injectDataTable, KeanuDataTable } from '@keanui/ui';

@Component({
  selector: 'app-cities',
  imports: [KeanuDataTable],
  template: \`
    <label>Search <input #query class="keanu-input" (input)="table.setQuery(query.value)" /></label>
    <div kDataTable label="Cities" [controller]="table"></div>
  \`
})
export class Cities {
  readonly table = injectDataTable({
    rows: [{ id: 'a', name: 'Roma' }, { id: 'b', name: 'Torino' }],
    key: row => row.id,
    columns: [{ key: 'name', header: 'City', sortable: true, phone: 'title' }]
  });
}`,
    react: `import { Table, useDataTable } from '@keanui/ui-react';

export function Cities() {
  const table = useDataTable({
    rows: [{ id: 'a', name: 'Roma' }, { id: 'b', name: 'Torino' }],
    key: row => row.id,
    columns: [{ key: 'name', header: 'City', sortable: true, phone: 'title' }]
  });
  return (
    <>
      <label>Search <input className="keanu-input"
        onChange={event => table.setQuery(event.target.value)} /></label>
      <Table label="Cities" {...table.props} />
    </>
  );
}`,
  },
  upload: {
    lead: [
      'Fornisci una funzione di invio che rispetti AbortSignal. Il controller interrompe l’invio precedente e permette di riprovare. Controlla il file anche sul server.',
      'Supply a sender that honours AbortSignal. The controller cancels the previous upload and lets you retry. Check the file on the server too.',
    ],
    angular: `import { Component, input } from '@angular/core';
import { KeanuButton, injectUpload } from '@keanui/ui';

@Component({
  selector: 'app-upload',
  imports: [KeanuButton],
  template: \`
    <label>File <input #picker type="file" class="keanu-input"
      (change)="picker.files?.[0] && files.upload(picker.files![0]!)" /></label>
    @if (files.state().status === 'uploading') {
      <button type="button" kButton (click)="files.cancel()">Stop</button>
    } @else if (files.state().status === 'error') {
      <button type="button" kButton (click)="files.retry()">Retry</button>
    }
  \`
})
export class Upload {
  readonly send = input.required<(file: File, signal: AbortSignal) => Promise<void>>();
  readonly files = injectUpload({ send: (file, signal) => this.send()(file, signal) });
}`,
    react: `import { useUpload } from '@keanui/ui-react';

type Send = (file: File, signal: AbortSignal) => Promise<void>;

export function Upload({ send }: { send: Send }) {
  const files = useUpload({ send });
  return (
    <>
      <label>File <input type="file" className="keanu-input" onChange={event => {
        const file = event.target.files?.[0];
        if (file) void files.upload(file);
      }} /></label>
      {files.state.status === 'uploading' &&
        <button type="button" className="keanu-button" onClick={files.cancel}>Stop</button>}
      {files.state.status === 'error' &&
        <button type="button" className="keanu-button" onClick={files.retry}>Retry</button>}
    </>
  );
}`,
  },
  appearance: {
    lead: [
      'Monta una sola volta nella pagina. Ctrl/⌘ J cambia tema come il pulsante. Le preferenze locali sono adatte a valori non sensibili. Alla chiusura si liberano scorciatoia e attributi.',
      'Mount once per page. Ctrl/⌘ J toggles the theme like the button. Store only non-sensitive preferences. Unmounting releases the shortcut and restores the attributes.',
    ],
    angular: `import { Component, effect } from '@angular/core';
import { KeanuButton, injectHotkeys, injectPreferences, injectTheme } from '@keanui/ui';

@Component({
  selector: 'app-theme',
  imports: [KeanuButton],
  template: \`
    <button kButton type="button" (click)="toggle()"
      [attr.aria-pressed]="dark.state()">Dark mode</button>
  \`
})
export class Theme {
  readonly dark = injectPreferences('dark', false, (v): v is boolean => typeof v === 'boolean');
  readonly theme = injectTheme({ style: 'lucid' });
  constructor() {
    injectHotkeys({ 'mod+j': () => this.toggle() });
    effect(() => this.theme.patch({ theme: this.dark.state() ? 'dark' : 'light' }));
  }
  toggle() { this.dark.set(!this.dark.state()); }
}`,
    react: `import { useEffect } from 'react';
import { useHotkeys, usePreferences, useTheme } from '@keanui/ui-react';

export function Theme() {
  const dark = usePreferences('dark', false, (v): v is boolean => typeof v === 'boolean');
  const { patch } = useTheme({ style: 'lucid' });
  const toggle = () => dark.set(!dark.state);
  useHotkeys({ 'mod+j': toggle });
  useEffect(() => { patch({ theme: dark.state ? 'dark' : 'light' }); }, [dark.state, patch]);
  return <button className="keanu-button" type="button" onClick={toggle}
    aria-pressed={dark.state}>Dark mode</button>;
}`,
  },
  reorder: {
    lead: [
      'Trascina per riordinare o usa i pulsanti con la tastiera. Il filtro nasconde i comandi quando l’elenco è bloccato. Salva il nuovo ordine nella tua app.',
      'Drag to reorder or use the keyboard buttons. The filter hides the controls when the list is locked. Save the new order in your app.',
    ],
    angular: `import { Component } from '@angular/core';
import { KeanuButton, injectDragDrop, injectFilters } from '@keanui/ui';

@Component({
  selector: 'app-order',
  imports: [KeanuButton],
  template: \`
    <label><input #locked type="checkbox" class="keanu-checkbox"
      (change)="filters.patch({locked: locked.checked})" /> Lock order</label>
    <ol>
      @for (item of list.state().items; track item; let i = $index) {
        <li [draggable]="!filters.state().locked" (dragstart)="list.start(i)"
          (dragover)="$event.preventDefault()" (drop)="list.drop(i)" (dragend)="list.cancel()">
          {{ item }}
          @if (!filters.state().locked) {
            <button type="button" kButton [disabled]="!i"
              (click)="list.move(i, i - 1)">Move up</button>
          }
        </li>
      }
    </ol>
  \`
})
export class Order {
  readonly filters = injectFilters({ locked: false });
  readonly list = injectDragDrop(['North', 'South', 'West']);
}`,
    react: `import { useDragDrop, useFilters } from '@keanui/ui-react';

export function Order() {
  const filters = useFilters({ locked: false });
  const list = useDragDrop(['North', 'South', 'West']);
  return (
    <>
      <label><input type="checkbox" className="keanu-checkbox"
        onChange={e => filters.patch({ locked: e.target.checked })} /> Lock order</label>
      <ol>{list.state.items.map((item, i) => (
        <li key={item} draggable={!filters.state.locked} onDragStart={() => list.start(i)}
          onDragOver={e => e.preventDefault()} onDrop={() => list.drop(i)} onDragEnd={list.cancel}>
          {item}
          {!filters.state.locked && <button type="button" className="keanu-button"
            disabled={!i} onClick={() => list.move(i, i - 1)}>Move up</button>}
        </li>
      ))}</ol>
    </>
  );
}`,
  },
  mcp: {
    lead: [
      'Usa un host per conversazione e server verificato. Collega elicitation/create al client MCP autenticato. Per le MCP Apps configura un proxy isolato su un’altra origine. Sostituisci i domini di esempio.',
      'Use one host per conversation and verified server. Connect elicitation/create to your authenticated MCP client. For MCP Apps configure an isolated proxy on another origin. Replace the example domains.',
    ],
    angular: `import { Component } from '@angular/core';
import { KeanuAgentAssistant, provideAssistant } from '@keanui/agent-ui';
${mcpClient}
// Call once for the current conversation. Register session.onRequest
// with the authenticated MCP client.
export function calendarProviders(session: ReturnType<typeof connectCalendar>) {
  const { mcp } = session;
  return provideAssistant({ threadId: mcp.threadId, endpoint: '/api', mcp });
}

@Component({
  selector: 'app-calendar',
  imports: [KeanuAgentAssistant],
  template: '<div kAgentAssistant></div>'
})
export class CalendarChat {}`,
    react: `import { Assistant, useAssistant } from '@keanui/agent-ui-react';
${mcpClient}
// Create one session per active thread in the application.
// Register session.onRequest with the authenticated MCP client.
export function CalendarChat({ session }: { session: ReturnType<typeof connectCalendar> }) {
  const { mcp } = session;
  const controller = useAssistant({ threadId: mcp.threadId, endpoint: '/api', mcp });
  return <Assistant controller={controller} />;
}`,
  },
  agent: {
    lead: [
      'Aggiungi @keanui/agent-css/all.css agli stili globali. Usa la base URL del tuo server AG-UI e un ID per conversazione. Autorizzazioni e persistenza restano sul server.',
      'Add @keanui/agent-css/all.css to your global styles. Use your AG-UI server’s base URL and one ID per conversation. Keep authorisation and persistence on the server.',
    ],
    angular: `import { Component } from '@angular/core';
import { KeanuAgentAssistant, provideAssistant } from '@keanui/agent-ui';

@Component({
  selector: 'app-chat',
  imports: [KeanuAgentAssistant],
  providers: [provideAssistant({ threadId: 'demo', endpoint: '/api', branching: true })],
  template: '<div kAgentAssistant></div>'
})
export class Chat {}`,
    react: `import { Assistant, useAssistant } from '@keanui/agent-ui-react';

export function Chat() {
  const assistant = useAssistant({ threadId: 'demo', endpoint: '/api', branching: true });
  return <Assistant controller={assistant} />;
}`,
  },
};
