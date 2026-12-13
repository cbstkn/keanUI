import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createTableStore, formatCell, type TableColumn } from '../src/index.ts';

interface Project {
  readonly id: string;
  readonly name: string;
  readonly amount?: number;
  readonly updated?: string;
}

const COLUMNS: readonly TableColumn[] = [
  { key: 'name', header: 'Name', sortable: true, phone: 'title' },
  { key: 'amount', header: 'Amount', sortable: true, align: 'end', format: 'number', phone: 'detail' },
  { key: 'updated', header: 'Updated', sortable: true, format: 'date', phone: 'detail' },
];

/** Twelve synthetic projects; two share a name, one has no amount and no date. */
const ROWS: readonly Project[] = [
  { id: 'p1', name: 'Örebro', amount: 120, updated: '2026-03-01' },
  { id: 'p2', name: 'alpha', amount: 9, updated: '2026-01-15' },
  { id: 'p3', name: 'Beta', amount: 1500, updated: '2026-02-10' },
  { id: 'p4', name: 'beta', amount: 30, updated: '2026-02-11' },
  { id: 'p5', name: 'Gamma 10', amount: 7, updated: '2026-04-01' },
  { id: 'p6', name: 'Gamma 9', amount: 75, updated: '2026-05-01' },
  { id: 'p7', name: 'Delta' },
  { id: 'p8', name: 'Epsilon', amount: 3, updated: '2026-06-01' },
  { id: 'p9', name: 'Zeta', amount: 44, updated: '2026-07-01' },
  { id: 'p10', name: 'Eta', amount: 12, updated: '2026-08-01' },
  { id: 'p11', name: 'Theta', amount: 0, updated: '2026-09-01' },
  { id: 'p12', name: 'Iota', amount: 61, updated: '2026-10-01' },
];

const store = (options: Partial<Parameters<typeof createTableStore<Project>>[0]> = {}) =>
  createTableStore<Project>({ rows: ROWS, key: (row) => row.id, columns: COLUMNS, locale: 'en', size: 5, ...options });
const ids = (rows: readonly Project[]) => rows.map((row) => row.id);

test('shows the first page in the order given until a column is sorted', () => {
  const table = store();
  const state = table.get();
  assert.deepEqual(ids(state.shown), ['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.equal(state.sort, null);
  assert.deepEqual([state.page, state.size, state.total], [0, 5, 12]);
  assert.equal(state.pageSelection, 'none');
});

test('sorts text by the language of the page, numbers within words by value, accents and case aside', () => {
  const table = store({ size: 25 });
  table.sortBy('name');
  assert.deepEqual(table.get().sort, { key: 'name', direction: 'ascending' });
  const names = table.get().shown.map((row) => row.name);
  assert.deepEqual(names.slice(0, 3), ['alpha', 'Beta', 'beta']);
  assert.ok(names.indexOf('Gamma 9') < names.indexOf('Gamma 10'), 'numbers inside words by their value');
  table.sortBy('name');
  assert.deepEqual(table.get().sort, { key: 'name', direction: 'descending' });
  assert.equal(table.get().shown[0]?.name, 'Zeta');
  table.sortBy('name');
  assert.equal(table.get().sort?.direction, 'ascending', 'a column never goes back to unsorted');
});

test('keeps rows that compare equal in the order given, both ways', () => {
  const table = store({ size: 25 });
  table.sortBy('name');
  const shown = ids(table.get().shown);
  assert.ok(shown.indexOf('p3') < shown.indexOf('p4'), 'Beta before beta, as given');
  table.sortBy('name');
  const reversed = ids(table.get().shown);
  assert.ok(reversed.indexOf('p3') < reversed.indexOf('p4'), 'ties keep their order in descending too');
});

test('sorts numbers and dates by value, and empty values last in either direction', () => {
  const table = store({ size: 25 });
  table.sortBy('amount');
  assert.deepEqual(ids(table.get().shown).slice(0, 3), ['p11', 'p8', 'p5']);
  assert.equal(ids(table.get().shown).at(-1), 'p7');
  table.sortBy('amount');
  assert.equal(ids(table.get().shown)[0], 'p3');
  assert.equal(ids(table.get().shown).at(-1), 'p7');
  table.sortBy('updated');
  assert.equal(ids(table.get().shown)[0], 'p2');
  assert.equal(ids(table.get().shown).at(-1), 'p7');
});

test('a sort or a new page size goes back to the first page', () => {
  const table = store();
  table.setPage(2);
  assert.equal(table.get().page, 2);
  table.sortBy('name');
  assert.equal(table.get().page, 0);
  table.setPage(1);
  table.setSize(10);
  assert.deepEqual([table.get().page, table.get().size], [0, 10]);
});

test('a page out of range is the nearest one', () => {
  const table = store();
  table.setPage(9);
  assert.equal(table.get().page, 2);
  table.setPage(-1);
  assert.equal(table.get().page, 0);
});

test('selects rows one by one and the page as a whole, and says whether the page is all, some or none chosen', () => {
  const table = store();
  table.toggle('p2');
  assert.deepEqual(table.get().selected, ['p2']);
  assert.equal(table.get().pageSelection, 'some');
  table.togglePage();
  assert.deepEqual([...table.get().selected].sort(), ['p1', 'p2', 'p3', 'p4', 'p5']);
  assert.equal(table.get().pageSelection, 'all');
  table.togglePage();
  assert.deepEqual(table.get().selected, []);
  table.toggle('p2');
  table.toggle('p2');
  assert.deepEqual(table.get().selected, []);
});

test('keeps the selection across pages and sorts; the page selection counts only the rows shown', () => {
  const table = store();
  table.toggle('p1');
  table.setPage(1);
  assert.deepEqual(table.get().selected, ['p1']);
  assert.equal(table.get().pageSelection, 'none');
  table.togglePage();
  assert.equal(table.get().pageSelection, 'all');
  assert.equal(table.get().selected.length, 6);
  table.sortBy('amount');
  assert.equal(table.get().selected.length, 6);
  table.clear();
  assert.deepEqual(table.get().selected, []);
});

test('new rows drop the selection of rows that left, and keep the page within the last one', () => {
  const table = store({ selected: ['p1', 'p12'] });
  table.setPage(2);
  table.setRows(ROWS.slice(0, 6));
  assert.deepEqual(table.get().selected, ['p1']);
  assert.deepEqual([table.get().page, table.get().total], [1, 6]);
});

test('starts from a sort, a selection and a page given, and tells every change once', () => {
  const table = store({ sort: { key: 'amount', direction: 'descending' }, selected: ['p3'], page: 1 });
  assert.equal(table.get().page, 1);
  assert.deepEqual(table.get().selected, ['p3']);
  let calls = 0;
  const stop = table.subscribe(() => calls++);
  table.sortBy('amount');
  table.toggle('p4');
  stop();
  table.toggle('p5');
  assert.equal(calls, 2);
});

test('writes a number or a date cell in the language of the page, and a missing value as nothing', () => {
  const [name, amount, updated] = COLUMNS;
  assert.ok(name && amount && updated, 'the three columns');
  assert.equal(formatCell(amount, 1234.5, 'it'), '1234,5');
  assert.equal(formatCell(amount, 12345.5, 'it'), '12.345,5');
  assert.equal(formatCell(amount, 12345.5, 'en'), '12,345.5');
  assert.equal(formatCell(updated, '2026-03-01', 'it-IT'), '01/03/2026');
  assert.equal(formatCell(name, 'Beta', 'it'), 'Beta');
  assert.equal(formatCell(amount, undefined, 'it'), '');
});
