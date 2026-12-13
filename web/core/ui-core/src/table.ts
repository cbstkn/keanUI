/**
 * The logic of a data table, for both frameworks: one page of rows in the order chosen, and the rows chosen. A
 * column sorts by the language of the page (`Intl.Collator`, numbers inside words by their value, accents and case
 * aside), numbers and dates by value, empty values last either way; rows that compare equal keep the order given.
 * The selection is kept across pages and sorts; a sort or a new page size goes back to the first page.
 */
import { formatDate, formatNumber } from './format.ts';
import { createStore, type Store } from './store.ts';

/** How a column is sorted. A column once sorted alternates between the two directions. */
export interface TableSort {
  readonly key: string;
  readonly direction: 'ascending' | 'descending';
}

/** A column of a table: the key of its value in a row, its header, and how it is shown. */
export interface TableColumn {
  readonly key: string;
  readonly header: string;
  readonly sortable?: boolean;
  readonly align?: 'start' | 'end';
  /** How a value is written: a number or a date in the language of the page, or as it is. */
  readonly format?: 'number' | 'date' | 'text';
  /** On a narrow column, where the value goes in a card: its title, its details, or nowhere. */
  readonly phone?: 'title' | 'detail' | 'hidden';
}

/** How many of the rows shown are chosen. */
export type PageSelection = 'none' | 'some' | 'all';

export interface TableState<Row> {
  readonly shown: readonly Row[];
  readonly sort: TableSort | null;
  readonly selected: readonly string[];
  readonly page: number;
  readonly size: number;
  readonly total: number;
  readonly pageSelection: PageSelection;
}

export interface TableOptions<Row> {
  readonly rows: readonly Row[];
  readonly key: (row: Row) => string;
  readonly columns: readonly TableColumn[];
  readonly locale: string;
  readonly sort?: TableSort | null;
  readonly selected?: readonly string[];
  readonly page?: number;
  readonly size?: number;
}

export interface TableStore<Row> extends Store<TableState<Row>> {
  /** Sorts by a column: ascending the first time, then the other way each time. */
  sortBy(key: string): void;
  /** A sort given from outside (a two-way binding), or none. */
  setSort(sort: TableSort | null): void;
  toggle(id: string): void;
  /** Chooses every row shown, or clears them when all are chosen. */
  togglePage(): void;
  clear(): void;
  setSelected(ids: readonly string[]): void;
  setPage(page: number): void;
  setSize(size: number): void;
  /** New rows: the chosen rows that left are dropped, and the page kept within the last one. */
  setRows(rows: readonly Row[]): void;
}

/** The value of a row under a key, as a table reads it. */
function valueOf(row: unknown, key: string): unknown {
  return row !== null && typeof row === 'object' ? (row as Record<string, unknown>)[key] : undefined;
}

const empty = (value: unknown): boolean => value === undefined || value === null || value === '';

/** A cell's value as the table writes it: numbers and dates in the language of the page, missing as nothing. */
export function formatCell(column: TableColumn, value: unknown, locale: string): string {
  if (empty(value)) return '';
  if (column.format === 'number' && typeof value === 'number') return formatNumber(locale, value);
  if (column.format === 'date' && (typeof value === 'string' || typeof value === 'number' || value instanceof Date)) {
    return formatDate(typeof value === 'string' ? value : new Date(value).toISOString(), locale, false, 'UTC');
  }
  return String(value);
}

/** Orders two values of a column ascending; empty values are handled by the caller. */
function compare(column: TableColumn | undefined, a: unknown, b: unknown, collator: Intl.Collator): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (column?.format === 'date') return new Date(String(a)).getTime() - new Date(String(b)).getTime();
  return collator.compare(String(a), String(b));
}

export function createTableStore<Row>(options: TableOptions<Row>): TableStore<Row> {
  const collator = new Intl.Collator(options.locale, { numeric: true, sensitivity: 'base' });
  let rows = options.rows;
  let sort = options.sort ?? null;
  let selected = [...(options.selected ?? [])];
  let size = Math.max(1, options.size ?? 10);
  let page = options.page ?? 0;

  const lastPage = (count: number): number => Math.max(0, Math.ceil(count / size) - 1);
  const clamp = (value: number): number => Math.min(Math.max(0, Math.floor(value)), lastPage(rows.length));

  function ordered(): readonly Row[] {
    if (!sort) return rows;
    const { key, direction } = sort;
    const column = options.columns.find((item) => item.key === key);
    const sign = direction === 'ascending' ? 1 : -1;
    return rows
      .map((row, index) => ({ row, index, value: valueOf(row, key) }))
      .sort((a, b) => {
        const [emptyA, emptyB] = [empty(a.value), empty(b.value)];
        if (emptyA || emptyB) return emptyA === emptyB ? a.index - b.index : emptyA ? 1 : -1;
        return sign * compare(column, a.value, b.value, collator) || a.index - b.index;
      })
      .map((item) => item.row);
  }

  function state(): TableState<Row> {
    page = clamp(page);
    const shown = ordered().slice(page * size, (page + 1) * size);
    const chosen = shown.filter((row) => selected.includes(options.key(row))).length;
    const pageSelection: PageSelection = chosen === 0 ? 'none' : chosen === shown.length ? 'all' : 'some';
    return { shown, sort, selected: [...selected], page, size, total: rows.length, pageSelection };
  }

  const store = createStore(state());
  const changed = (): void => store.set(state());

  return {
    get: store.get,
    subscribe: store.subscribe,
    sortBy(key) {
      sort = sort?.key === key ? { key, direction: sort.direction === 'ascending' ? 'descending' : 'ascending' } : { key, direction: 'ascending' };
      page = 0;
      changed();
    },
    setSort(next) {
      if (next?.key === sort?.key && next?.direction === sort?.direction) return;
      sort = next;
      page = 0;
      changed();
    },
    toggle(id) {
      selected = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
      changed();
    },
    togglePage() {
      const ids = store.get().shown.map(options.key);
      selected = store.get().pageSelection === 'all' ? selected.filter((id) => !ids.includes(id)) : [...selected, ...ids.filter((id) => !selected.includes(id))];
      changed();
    },
    clear() {
      if (!selected.length) return;
      selected = [];
      changed();
    },
    setSelected(ids) {
      if (ids.length === selected.length && ids.every((id, index) => id === selected[index])) return;
      selected = [...ids];
      changed();
    },
    setPage(next) {
      page = next;
      changed();
    },
    setSize(next) {
      size = Math.max(1, next);
      page = 0;
      changed();
    },
    setRows(next) {
      rows = next;
      const ids = new Set(next.map(options.key));
      selected = selected.filter((id) => ids.has(id));
      changed();
    },
  };
}
