// The data table, ported from web/angular/ui/src/table/table.spec.ts.
import { act } from '@testing-library/react';
import type { TableColumn, TableSort } from '@keanui/ui-core';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Voice } from '../src/feedback/voice.ts';
import { Table, type TableState } from '../src/index.ts';
import { useUi } from '../src/provider/context.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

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

const key = (row: Project) => row.id;
const title = (row: Project) => row.name;

/** What the application sees of the table's two-way state, for the test to read. */
interface Seen {
  sort: TableSort | null;
  selected: readonly string[];
  page: number;
  setPage: (page: number) => void;
  setState: (state: TableState) => void;
  voice: Voice;
}

function Host({ seen, onRetry }: { readonly seen: Seen; readonly onRetry: () => void }): ReactNode {
  const [sort, setSort] = useState<TableSort | null>(null);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [page, setPage] = useState(0);
  const [state, setState] = useState<TableState>('ready');
  Object.assign(seen, { sort, selected, page, setPage, setState, voice: useUi().voice });
  return (
    <Table
      label="Projects"
      rows={ROWS}
      columns={COLUMNS}
      rowKey={key}
      rowTitle={title}
      sort={sort}
      onSortChange={setSort}
      selected={selected}
      onSelectedChange={setSelected}
      page={page}
      onPageChange={setPage}
      size={5}
      sizes={[5, 10]}
      state={state}
      emptyKind="filtered-empty"
      code="GA-0000TABLE"
      onRetry={onRetry}
      cells={{ status: (row: Project) => <b className="custom">{row.status}</b> }}
      actions={
        <button type="button" className="keanu-button" data-actions="">
          Archive
        </button>
      }
    />
  );
}

function render(locale = 'en') {
  const seen = {} as Seen;
  const onRetry = vi.fn();
  const result = renderWithUi(<Host seen={seen} onRetry={onRetry} />, { locale });
  const root = result.container.querySelector<HTMLElement>('.keanu-table')!;
  const grid = () => root.querySelector<HTMLTableElement>('table.keanu-table-grid')!;
  const names = () => [...grid().querySelectorAll('tbody tr')].map((row) => row.querySelectorAll('td')[1]?.textContent?.trim());
  /** What the table gave the live regions of the messages to say: none is placed here, so it waits. */
  const said = () => seen.voice.waiting.get().map((spoken) => spoken.text);
  return { ...result, root, grid, names, said, seen, onRetry };
}

describe('Table', () => {
  it('renders in the element of the Angular component, which takes no box', () => {
    const { container, root } = render();
    const host = container.querySelector<HTMLElement>('keanu-table')!;
    expect(host.contains(root)).toBe(true);
    expect(host.style.display).toBe('contents');
  });

  it('is a table named by its caption, with a header per column and a checkbox column, one page of rows', () => {
    const { grid, names } = render();
    expect(grid().querySelector('caption')?.textContent?.trim()).toBe('Projects');
    const headers = [...grid().querySelectorAll('thead th')];
    expect(headers.map((th) => th.getAttribute('scope'))).toEqual(['col', 'col', 'col', 'col']);
    expect(headers.slice(1).map((th) => th.textContent?.trim())).toEqual(['Name', 'Amount', 'Status']);
    expect(names()).toEqual(['North', 'Riverside', 'East gate', 'Old mill', 'Hillside']);
    expect(grid().closest('.keanu-table-scroll')?.getAttribute('tabindex')).toBe('0');
    expect(grid().closest('.keanu-table-scroll')?.getAttribute('role')).toBe('region');
    const caption = grid().querySelector('caption')!;
    expect(grid().closest('.keanu-table-scroll')?.getAttribute('aria-labelledby')).toBe(caption.id);
    expect(caption.getAttribute('tabindex')).toBe('-1');
  });

  it('sorts from a button in each sortable header, shows aria-sort on that column only, and says so', () => {
    const { grid, names, seen, said } = render();
    const buttons = [...grid().querySelectorAll<HTMLButtonElement>('thead button.keanu-table-sort')];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Name', 'Amount']);
    expect(grid().querySelectorAll('[aria-sort]').length).toBe(0);
    expect(buttons[1]!.querySelector('svg')?.getAttribute('data-icon')).toBe('sort');
    act(() => buttons[1]!.click());
    expect(seen.sort).toEqual({ key: 'amount', direction: 'ascending' });
    expect(names()[0]).toBe('East gate');
    expect([...grid().querySelectorAll('[aria-sort]')].map((th) => th.getAttribute('aria-sort'))).toEqual(['ascending']);
    expect(buttons[1]!.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-up');
    act(() => buttons[1]!.click());
    expect(names()[0]).toBe('North');
    expect(grid().querySelector('[aria-sort]')?.getAttribute('aria-sort')).toBe('descending');
    expect(buttons[1]!.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-down');
    expect(said()).toEqual(['Sorted by Amount, ascending', 'Sorted by Amount, descending']);
  });

  it('sorts on a narrow column from the list, and flips the order with its button', () => {
    const { root, seen } = render();
    const select = root.querySelector<HTMLSelectElement>('.keanu-table-sorting select.keanu-select')!;
    const flip = root.querySelector<HTMLButtonElement>('.keanu-table-sorting button.keanu-button')!;
    expect([...select.options].map((option) => option.value)).toEqual(['', 'name', 'amount']);
    expect(flip.disabled).toBe(true);
    act(() => {
      select.value = 'amount';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(seen.sort).toEqual({ key: 'amount', direction: 'ascending' });
    expect([...select.options].map((option) => option.value)).toEqual(['name', 'amount']);
    expect(flip.disabled).toBe(false);
    act(() => flip.click());
    expect(seen.sort).toEqual({ key: 'amount', direction: 'descending' });
    expect(flip.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-down');
  });

  it('writes number cells in the language of the page and draws a column from its function', () => {
    const italian = render('it');
    const first = italian.grid().querySelector('tbody tr')!;
    expect(first.querySelectorAll('td')[2]?.textContent?.trim()).toBe('12.045,5');
    expect(first.querySelectorAll('td')[2]?.getAttribute('data-format')).toBe('number');
    expect(first.querySelectorAll('td')[2]?.getAttribute('data-align')).toBe('end');
    expect(first.querySelector('td b.custom')?.textContent).toBe('Active');
  });

  it('selects rows from their checkboxes and the page from the header, and shows the bar with its count and actions', () => {
    const { root, grid, seen } = render();
    const boxes = () => [...grid().querySelectorAll<HTMLInputElement>('tbody input[type=checkbox]')];
    const all = () => grid().querySelector<HTMLInputElement>('thead input[type=checkbox]')!;
    expect(boxes()[0]!.getAttribute('aria-label')).toBe('Select North');
    expect(boxes()[0]!.closest('label')?.className).toBe('keanu-choice');
    expect(all().getAttribute('aria-label')).toBe('Select the rows of this page');
    expect(root.querySelector('.keanu-table-selection')).toBeNull();
    act(() => boxes()[1]!.click());
    expect(seen.selected).toEqual(['p2']);
    expect(all().indeterminate).toBe(true);
    const bar = root.querySelector('.keanu-table-selection')!;
    expect(bar.querySelector('.keanu-table-count')?.textContent?.trim()).toBe('1 selected');
    expect(bar.querySelector('[data-actions]')?.textContent?.trim()).toBe('Archive');
    expect(bar.getAttribute('role')).toBeNull();
    act(() => all().click());
    expect(seen.selected.length).toBe(5);
    expect(all().checked).toBe(true);
    expect(all().indeterminate).toBe(false);
    act(() => root.querySelector<HTMLButtonElement>('.keanu-table-clear')!.click());
    expect(seen.selected).toEqual([]);
  });

  it('draws the same rows as cards for a narrow column, each with its own checkbox, title and details', () => {
    const { root } = render();
    const list = root.querySelector('ul.keanu-table-cards')!;
    expect(list.getAttribute('tabindex')).toBe('-1');
    expect(list.getAttribute('aria-label')).toBe('Projects');
    const cards = [...list.querySelectorAll(':scope > .keanu-table-card')];
    expect(cards.length).toBe(5);
    expect(cards[0]!.querySelector('.keanu-table-card-title')?.textContent?.trim()).toBe('North');
    expect([...cards[0]!.querySelectorAll('.keanu-table-card-details > div > dt')].map((dt) => dt.textContent?.trim())).toEqual(['Amount', 'Status']);
    expect(cards[0]!.querySelector('input[type=checkbox]')?.getAttribute('aria-label')).toBeNull();
    const ids = [...root.querySelectorAll('[id]')].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('turns its pages with the pager of the set', () => {
    const { root, names, seen } = render();
    expect(root.querySelector('keanu-pager')).not.toBeNull();
    act(() => seen.setPage(1));
    expect(names()).toEqual(['Station square', 'Harbour front']);
  });

  it('keeps its own sort, selection and page when the application gives none', () => {
    const { container } = renderWithUi(<Table label="Projects" rows={ROWS} columns={COLUMNS} rowKey={key} size={5} />);
    const grid = container.querySelector('table')!;
    act(() => grid.querySelector<HTMLButtonElement>('thead button.keanu-table-sort')!.click());
    expect(grid.querySelector('[aria-sort]')?.getAttribute('aria-sort')).toBe('ascending');
    act(() => grid.querySelector<HTMLInputElement>('tbody input[type=checkbox]')!.click());
    expect(container.querySelector('.keanu-table-count')?.textContent?.trim()).toBe('1 selected');
  });

  it('shows the state of the list instead of its rows: loading, empty and failed with its retry', () => {
    const { root, seen, onRetry } = render();
    act(() => seen.setState('loading'));
    expect(root.querySelector('keanu-skeleton')).not.toBeNull();
    expect(root.querySelector('table')).toBeNull();
    act(() => seen.setState('empty'));
    expect(root.querySelector('keanu-empty-state')).not.toBeNull();
    expect(root.querySelector('table')).toBeNull();
    act(() => seen.setState('error'));
    expect(root.querySelector('keanu-notice')?.textContent).toContain('GA-0000TABLE');
    act(() => root.querySelector<HTMLButtonElement>('keanu-notice button.keanu-table-retry')!.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
