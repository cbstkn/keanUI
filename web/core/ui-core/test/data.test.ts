import assert from 'node:assert/strict';
import { test } from 'node:test';
import { manualClock } from '../src/clock.ts';
import { createAutocomplete, createDataTable, createFilters, createUpload } from '../src/data.ts';

const rows = [
  { id: 'hidden', city: 'Málaga', amount: 24 },
  { id: 'b', city: 'Berlin', amount: 42 },
  { id: 'c', city: 'Berlin', amount: 12 },
];
const options = {
  rows, columns: [{ key: 'city', header: 'City' }, { key: 'amount', header: 'Amount' }],
  locale: 'en', key: (row: typeof rows[number]) => row.id, size: 1,
};

test('a search resets the page in one notification and applies before sorting and paging', () => {
  const table = createDataTable(options);
  table.togglePage();
  table.setPage(1);
  table.toggle('b');
  assert.deepEqual(table.get().selected, ['hidden', 'b']);
  const snapshots: string[] = [];
  const stop = table.subscribe(() => snapshots.push(table.get().query));
  table.setQuery(' BERLIN ');
  table.setQuery(' BERLIN ');
  assert.deepEqual(snapshots, [' BERLIN ']);
  stop();
  assert.equal(table.get().page, 0);
  assert.equal(table.get().pager.count, 2);
  assert.deepEqual(table.get().filtered.map(table.rowKey), ['b', 'c']);
  assert.equal(table.columns, options.columns);
  assert.deepEqual(table.get().selected, ['b']);
  assert.equal(table.get().pageSelection, 'all');
  table.sortBy('amount');
  assert.equal(table.get().shown[0]?.id, 'c');
  table.setSize(2);
  assert.equal(table.get().pageSelection, 'some');
  table.togglePage();
  assert.deepEqual(table.get().selected, ['b', 'c']);
  table.setRows([{ id: 'd', city: 'Rome', amount: 10 }]);
  assert.deepEqual(table.get().shown, []);
  assert.deepEqual(table.get().selected, []);
  table.setQuery('');
  assert.equal(table.get().total, 1);
  assert.deepEqual(snapshots, [' BERLIN ']);
});

test('default search folds case and accents and never looks at undeclared fields', () => {
  const table = createDataTable({ ...options, query: 'Malaga', selected: ['hidden', 'b'] });
  assert.equal(table.get().total, 1);
  assert.deepEqual(table.get().selected, ['hidden']);
  table.setQuery('hidden');
  assert.equal(table.get().total, 0);
  table.setQuery('42');
  assert.equal(table.get().shown[0]?.city, 'Berlin');
  const custom = createDataTable({ ...options, matches: (row, query) => row.id === query });
  custom.setQuery(' b ');
  assert.equal(custom.get().shown[0]?.id, 'b');
  custom.setRows(rows.slice(2));
  assert.equal(custom.get().total, 0);
});

test('filters merge typed changes, ignore equal values and reset to initial defaults', () => {
  const filters = createFilters({ active: false, query: '' });
  const initial = filters.get();
  filters.patch({ active: false });
  assert.equal(filters.get(), initial);
  filters.patch({ query: 'Item' });
  filters.patch({ active: true });
  assert.deepEqual(filters.get(), { active: true, query: 'Item' });
  filters.reset();
  assert.equal(filters.get(), initial);
});

function pending<T>() {
  let complete!: (result: T) => void;
  let fail!: (error: Error) => void;
  const promise = new Promise<T>((resolve, reject) => {
    complete = resolve;
    fail = reject;
  });
  return { promise, complete, fail };
}

test('autocomplete debounces, trims, enforces minimum length and clears timers on cleanup', async () => {
  const clock = manualClock();
  const calls: string[] = [];
  const search = createAutocomplete({
    clock, minLength: 2,
    load: async (query) => {
      calls.push(query);
      return [query];
    },
  });
  search.search('x');
  assert.equal(search.get().status, 'idle');
  assert.equal(clock.pending(), 0);
  search.search('ro');
  search.search(' rome ');
  assert.equal(search.get().status, 'loading');
  assert.equal(clock.pending(), 1);
  clock.advance(199);
  assert.deepEqual(calls, []);
  clock.advance(1);
  await Promise.resolve();
  assert.deepEqual(calls, ['rome']);
  assert.deepEqual(search.get(), { status: 'success', query: ' rome ', items: ['rome'], error: null });
  search.search('berlin');
  search.cancel();
  search.cancel();
  assert.equal(clock.pending(), 0);
  assert.equal(search.get().status, 'idle');
});

test('slow successes and failures cannot replace newer suggestions even when the adapter ignores abort', async () => {
  const requests = [pending<string[]>(), pending<string[]>(), pending<string[]>()] as const;
  const signals: AbortSignal[] = [];
  const search = createAutocomplete({
    debounceMs: 0,
    load(query, signal) {
      signals.push(signal);
      const request = requests[Number(query)];
      assert.ok(request);
      return request.promise;
    },
  });
  search.search('0');
  search.search('1');
  search.search('2');
  assert.deepEqual(signals.map(signal => signal.aborted), [true, true, false]);
  requests[2].complete(['latest']);
  await Promise.resolve();
  const latest = search.get();
  requests[1].fail(new Error('stale'));
  requests[0].complete(['first']);
  await Promise.resolve();
  assert.deepEqual(latest.items, ['latest']);
  assert.equal(search.get(), latest);
});

test('autocomplete cancels a running search and exposes a localizable failure code on the next search', async () => {
  let signal: AbortSignal | undefined;
  const search = createAutocomplete({
    debounceMs: 0,
    load: async (_, current) => {
      signal = current;
      throw new Error('internal details');
    },
  });
  search.search('old');
  search.cancel();
  assert.equal(signal?.aborted, true);
  search.search('new');
  await Promise.resolve();
  assert.deepEqual(search.get(), { status: 'error', error: 'load_failed', items: [], query: 'new' });
});

test('upload validates locally, reports monotone progress, supports retry and releases the file on reset', async () => {
  let calls = 0;
  let emit!: (fraction: number) => void;
  const upload = createUpload({
    validate: file => file.size === 0 ? 'empty' : null,
    send: async (file, signal, progress) => {
      assert.equal(signal.aborted, false);
      if (++calls === 1) throw new Error('private');
      emit = progress;
      progress(0.5);
      progress(0.2);
      progress(Number.NaN);
      return file.name;
    },
  });
  await upload.retry();
  await upload.upload(new File([], 'empty.txt'));
  assert.equal(upload.get().error, 'empty');
  assert.equal(calls, 0);
  const file = new File(['hello'], 'notes.txt');
  await upload.upload(file);
  assert.equal(upload.get().error, 'upload_failed');
  const run = upload.retry();
  assert.equal(upload.get().progress, 0.5);
  assert.equal(upload.get().status, 'uploading');
  emit(2);
  assert.equal(upload.get().progress, 1);
  await run;
  assert.equal(upload.get().result, 'notes.txt');
  assert.equal(upload.get().status, 'success');
  await upload.retry();
  assert.equal(calls, 2);
  upload.reset();
  emit(0.6);
  assert.deepEqual(upload.get(), { status: 'idle', file: null, progress: 0, result: null, error: null });
});

test('upload cancellation and replacement invalidate even late progress and rejected transports', async () => {
  const first = pending<number>();
  const second = pending<number>();
  const signals: AbortSignal[] = [];
  let emit!: (fraction: number) => void;
  const upload = createUpload({
    send(file, signal, progress) {
      signals.push(signal);
      if (file.name === 'a') emit = progress;
      return file.name === 'a' ? first.promise : second.promise;
    },
  });
  const a = upload.upload(new File([], 'a'));
  const b = upload.upload(new File([], 'b'));
  emit(0.7);
  assert.equal(upload.get().progress, 0);
  assert.deepEqual(signals.map(signal => signal.aborted), [true, false]);
  upload.cancel();
  upload.cancel();
  assert.equal(signals[1]?.aborted, true);
  first.complete(1);
  second.fail(new Error('cancelled'));
  await Promise.all([a, b]);
  assert.equal(upload.get().status, 'idle');
  await upload.upload(new File([], 'a'));
  assert.equal(upload.get().result, 1);
});

test('cleanup during notification prevents even the first request', async () => {
  const calls: string[] = [];
  const search = createAutocomplete({ debounceMs: 0, load: async query => [calls.push(query)] });
  const upload = createUpload({ send: async file => calls.push(file.name) });
  const cleanSearch = search.subscribe(search.cancel);
  const cleanUpload = upload.subscribe(upload.cancel);
  search.search('example');
  await upload.upload(new File([], 'example.txt'));
  assert.deepEqual(calls, []);
  cleanSearch();
  cleanUpload();
});

test('a synchronous abort handler can start a newer request without losing ownership', async () => {
  const calls: string[] = [];
  const search = createAutocomplete<string>({
    debounceMs: 0,
    load: async (query, signal) => {
      if (query === 'first') signal.addEventListener('abort', () => search.search('newest'));
      calls.push(query);
      return [query];
    },
  });
  search.search('first');
  search.search('older');
  await Promise.resolve();
  assert.deepEqual(calls, ['first', 'newest']);
  assert.deepEqual(search.get().items, ['newest']);

  const upload = createUpload<string>({
    send: async (file, signal) => {
      if (file.name === 'first') signal.addEventListener('abort', () => void upload.upload(new File([], 'newest')));
      return file.name;
    },
  });
  const first = upload.upload(new File([], 'first'));
  await upload.upload(new File([], 'older'));
  await first;
  assert.equal(upload.get().result, 'newest');
});

test('a validator can cancel the transfer before any transport callback', async () => {
  const calls: string[] = [];
  const transfer = createUpload<number>({
    validate() {
      transfer.cancel();
      return null;
    },
    send: async file => calls.push(file.name),
  });
  await transfer.upload(new File([], 'unavailable.txt'));
  assert.equal(transfer.get().status, 'idle');
  assert.deepEqual(calls, []);
});

test('controlled sort and selected rows round-trip through the filtered view', () => {
  const table = createDataTable({ ...options, query: 'Berlin' });
  table.setSort({ key: 'amount', direction: 'ascending' });
  table.setSelected(['c']);
  assert.equal(table.get().shown[0]?.id, 'c');
  assert.equal(table.get().pageSelection, 'all');
  table.clear();
  table.setSort(null);
  assert.equal(table.get().shown[0]?.id, 'b');
  assert.equal(table.get().pageSelection, 'none');
});
