import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { TableColumn, TableSort } from '@keanui/ui-core';

import { KeanuVoice } from '../feedback/voice';
import { KeanuCell, KeanuTable, type TableState } from './table';

interface Project {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
  readonly status: string;
}

const COLUMNS: readonly TableColumn[] = [
  { key: 'name', header: 'Name', sortable: true, phone: 'title' },
  { key: 'amount', header: 'Amount', sortable: true, align: 'end', format: 'number', phone: 'detail' },
  { key: 'status', header: 'Status', phone: 'detail' },
];
const ROWS: readonly Project[] = Array.from({ length: 7 }, (_, index) => ({
  id: `p${index + 1}`,
  name: ['North', 'Riverside', 'East gate', 'Old mill', 'Hillside', 'Station square', 'Harbour front'][index]!,
  amount: [12045.5, 300, 7, 980, 45, 1500, 61][index]!,
  status: index % 2 ? 'Waiting' : 'Active',
}));

@Component({
  imports: [KeanuTable, KeanuCell],
  template: `<keanu-table
    label="Projects"
    [rows]="rows"
    [columns]="columns"
    [rowKey]="key"
    [rowTitle]="title"
    [(sort)]="sort"
    [(selected)]="selected"
    [(page)]="page"
    [size]="5"
    [sizes]="[5, 10]"
    [state]="state()"
    emptyKind="filtered-empty"
    code="GA-0000TABLE"
    (retry)="retried = retried + 1"
  >
    <ng-template keanuCell="status" let-row><b class="custom">{{ row.status }}</b></ng-template>
    <button type="button" keanuTableActions class="keanu-button">Archive</button>
  </keanu-table>`,
})
class Host {
  readonly rows = ROWS;
  readonly columns = COLUMNS;
  readonly key = (row: Project) => row.id;
  readonly title = (row: Project) => row.name;
  readonly sort = signal<TableSort | null>(null);
  readonly selected = signal<readonly string[]>([]);
  readonly page = signal(0);
  readonly state = signal<TableState>('ready');
  retried = 0;
}

async function render(locale = 'en') {
  const said: string[] = [];
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
  const voice = TestBed.inject(KeanuVoice);
  voice.say = (text: string) => void said.push(text);
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.keanu-table')!;
  const grid = () => root.querySelector<HTMLTableElement>('table.keanu-table-grid')!;
  const names = () => [...grid().querySelectorAll('tbody tr')].map((row) => row.querySelectorAll('td')[1]?.textContent?.trim());
  const settle = () => fixture.whenStable();
  return { fixture, root, grid, names, said, settle, host: fixture.componentInstance };
}

describe('KeanuTable', () => {
  it('is a table named by its caption, with a header per column and a checkbox column, one page of rows', async () => {
    const { grid, names } = await render();
    expect(grid().querySelector('caption')?.textContent?.trim()).toBe('Projects');
    const headers = [...grid().querySelectorAll('thead th')];
    expect(headers.map((th) => th.getAttribute('scope'))).toEqual(['col', 'col', 'col', 'col']);
    expect(headers.slice(1).map((th) => th.textContent?.trim())).toEqual(['Name', 'Amount', 'Status']);
    expect(names()).toEqual(['North', 'Riverside', 'East gate', 'Old mill', 'Hillside']);
    expect(grid().closest('.keanu-table-scroll')?.getAttribute('tabindex')).toBe('0');
    expect(grid().closest('.keanu-table-scroll')?.getAttribute('role')).toBe('region');
  });

  it('sorts from a button in each sortable header, shows aria-sort on that column only, and says so', async () => {
    const { grid, names, said, settle, host } = await render();
    const buttons = [...grid().querySelectorAll<HTMLButtonElement>('thead button.keanu-table-sort')];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Name', 'Amount']);
    expect(grid().querySelectorAll('[aria-sort]').length).toBe(0);
    buttons[1]!.click();
    await settle();
    expect(host.sort()).toEqual({ key: 'amount', direction: 'ascending' });
    expect(names()[0]).toBe('East gate');
    expect([...grid().querySelectorAll('[aria-sort]')].map((th) => th.getAttribute('aria-sort'))).toEqual(['ascending']);
    buttons[1]!.click();
    await settle();
    expect(names()[0]).toBe('North');
    expect(grid().querySelector('[aria-sort]')?.getAttribute('aria-sort')).toBe('descending');
    expect(said.at(-1)).toBe('Sorted by Amount, descending');
  });

  it('writes number cells in the language of the page and draws a column from its template', async () => {
    const italian = await render('it');
    const first = italian.grid().querySelector('tbody tr')!;
    expect(first.querySelectorAll('td')[2]?.textContent?.trim()).toBe('12.045,5');
    expect(first.querySelectorAll('td')[2]?.getAttribute('data-format')).toBe('number');
    expect(first.querySelectorAll('td')[2]?.getAttribute('data-align')).toBe('end');
    expect(first.querySelector('td b.custom')?.textContent).toBe('Active');
  });

  it('selects rows from their checkboxes and the page from the header, and shows the bar with its count and actions', async () => {
    const { root, grid, settle, host } = await render();
    const boxes = () => [...grid().querySelectorAll<HTMLInputElement>('tbody input[type=checkbox]')];
    const all = () => grid().querySelector<HTMLInputElement>('thead input[type=checkbox]')!;
    expect(boxes()[0]!.getAttribute('aria-label')).toBe('Select North');
    expect(all().getAttribute('aria-label')).toBe('Select the rows of this page');
    expect(root.querySelector('.keanu-table-selection')).toBeNull();
    boxes()[1]!.click();
    await settle();
    expect(host.selected()).toEqual(['p2']);
    expect(all().indeterminate).toBe(true);
    const bar = root.querySelector('.keanu-table-selection')!;
    expect(bar.querySelector('.keanu-table-count')?.textContent?.trim()).toBe('1 selected');
    expect(bar.querySelector('[keanuTableActions]')?.textContent?.trim()).toBe('Archive');
    expect(bar.getAttribute('role')).toBeNull();
    all().click();
    await settle();
    expect(host.selected().length).toBe(5);
    expect(all().checked).toBe(true);
    expect(all().indeterminate).toBe(false);
    root.querySelector<HTMLButtonElement>('.keanu-table-clear')!.click();
    await settle();
    expect(host.selected()).toEqual([]);
  });

  it('draws the same rows as cards for a narrow column, each with its own checkbox, title and details', async () => {
    const { root } = await render();
    const cards = [...root.querySelectorAll('.keanu-table-cards > .keanu-table-card')];
    expect(cards.length).toBe(5);
    expect(cards[0]!.querySelector('.keanu-table-card-title')?.textContent?.trim()).toBe('North');
    expect([...cards[0]!.querySelectorAll('.keanu-table-card-details dt')].map((dt) => dt.textContent?.trim())).toEqual(['Amount', 'Status']);
    expect(cards[0]!.querySelector('input[type=checkbox]')?.getAttribute('aria-label')).toBeNull();
    const ids = [...root.querySelectorAll('[id]')].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(root.querySelector('.keanu-table-sorting select')).not.toBeNull();
  });

  it('turns its pages with the pager of the set', async () => {
    const { root, names, settle, host } = await render();
    expect(root.querySelector('keanu-pager')).not.toBeNull();
    host.page.set(1);
    await settle();
    expect(names()).toEqual(['Station square', 'Harbour front']);
  });

  it('shows the state of the list instead of its rows: loading, empty and failed with its retry', async () => {
    const { root, settle, host } = await render();
    host.state.set('loading');
    await settle();
    expect(root.querySelector('keanu-skeleton')).not.toBeNull();
    expect(root.querySelector('table')).toBeNull();
    host.state.set('empty');
    await settle();
    expect(root.querySelector('keanu-empty-state')).not.toBeNull();
    expect(root.querySelector('table')).toBeNull();
    host.state.set('error');
    await settle();
    expect(root.querySelector('keanu-notice')?.textContent).toContain('GA-0000TABLE');
    root.querySelector<HTMLButtonElement>('keanu-notice button.keanu-table-retry')!.click();
    expect(host.retried).toBe(1);
  });
});

@Component({
  imports: [KeanuTable, KeanuCell],
  template: `
    <div kTable label="Projects" [rows]="rows" [columns]="columns" [rowKey]="key">
      <ng-template kCell="status" let-row><strong>{{ row.status }}</strong></ng-template>
      <button type="button" kTableActions>Archive</button>
    </div>
  `,
})
class ShortHost {
  readonly rows = ROWS;
  readonly columns = COLUMNS;
  readonly key = (row: Project) => row.id;
}

it('keeps a single named grid, projects kCell into cards and cells, and shows kTableActions on selection', async () => {
  const fixture = TestBed.createComponent(ShortHost);
  await fixture.whenStable();
  const host = (fixture.nativeElement as HTMLElement).querySelector('div[kTable]')!;
  expect(host.querySelectorAll('table')).toHaveLength(1);
  expect(host.querySelector('table > caption')?.textContent).toBe('Projects');
  expect(host.querySelector('td strong')?.textContent).toBe('Active');
  expect(host.querySelector('dd strong')?.textContent).toBe('Active');
  host.querySelector<HTMLInputElement>('tbody input')!.click();
  await fixture.whenStable();
  expect(host.querySelector('.keanu-table-selection button[kTableActions]')?.textContent).toBe('Archive');
});
