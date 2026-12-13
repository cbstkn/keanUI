import { type Clock, systemClock } from './clock.ts';
import { type PagerModel, pagerModel } from './pager.ts';
import { createStore, type Store } from './store.ts';
import { createTableStore, formatCell, type TableColumn, type TableOptions, type TableState, type TableStore } from './table.ts';

/** A shallow record of independent filter values. Replace arrays and nested values when editing. */
export interface Filters<T extends object> extends Store<Readonly<T>> {
  patch(values: Partial<T>): void;
  reset(): void;
}

export function createFilters<T extends object>(initial: T): Filters<T> {
  const defaults = { ...initial };
  const store = createStore<Readonly<T>>(defaults);
  return {
    get: store.get,
    subscribe: store.subscribe,
    patch(values) {
      const current = store.get();
      const keys = Object.keys(values) as (keyof T)[];
      if (keys.some(key => !Object.hasOwn(current, key) || !Object.is(values[key], current[key]))) {
        store.set({ ...current, ...values });
      }
    },
    reset: () => store.set(defaults),
  };
}

export interface DataTableOptions<T> extends TableOptions<T> {
  readonly query?: string;
  /** Receives the trimmed non-empty query. Defaults to a search over the formatted columns. */
  readonly matches?: (row: T, query: string) => boolean;
}

export interface DataTableState<T> extends TableState<T> {
  readonly query: string;
  /** Input order, before sort and pagination. Feed this to an existing table with its own sorting and pager. */
  readonly filtered: readonly T[];
  readonly pager: PagerModel;
}

export interface DataTable<T> extends TableStore<T> {
  get(): DataTableState<T>;
  readonly columns: readonly TableColumn[];
  readonly rowKey: (row: T) => string;
  setQuery(query: string): void;
}

export function createDataTable<T>(options: DataTableOptions<T>): DataTable<T> {
  let rows = options.rows;
  let query = options.query ?? '';
  const fold = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(options.locale);
  function filter(source: readonly T[], input: string): readonly T[] {
    const term = input.trim();
    if (!term) return source;
    const needle = fold(term);
    return source.filter(row => {
      if (options.matches) return options.matches(row, term);
      const fields = row as Record<string, unknown>;
      return options.columns.some(column => fold(formatCell(column, fields?.[column.key], options.locale)).includes(needle));
    });
  }

  let filtered = filter(rows, query);
  const table = createTableStore({ ...options, rows: filtered });
  if (options.selected?.length) table.setRows(filtered);
  const snapshot = (): DataTableState<T> => {
    const state = table.get();
    const pager = pagerModel({ page: state.page, pageSize: state.size, total: state.total });
    return { ...state, query, filtered, pager };
  };
  const store = createStore(snapshot());
  // One search is one visible change, even if it resets both page and selection.
  let resettingPage = false;
  table.subscribe(() => {
    if (!resettingPage) store.set(snapshot());
  });
  return {
    ...table,
    get: store.get,
    subscribe: store.subscribe,
    columns: options.columns,
    rowKey: options.key,
    setQuery(next) {
      if (query === next) return;
      filtered = filter(rows, next);
      query = next;
      if (table.get().page !== 0) {
        resettingPage = true;
        table.setPage(0);
        resettingPage = false;
      }
      table.setRows(filtered);
    },
    setRows(next) {
      filtered = filter(next, query);
      rows = next;
      table.setRows(filtered);
    },
  };
}

// Preserve the consumer's native File and AbortSignal types without requiring DOM types in a server build.
type HostType<Name extends string, Fallback> = typeof globalThis extends Record<Name, { prototype: infer T }> ? T : Fallback;
type InputFile = HostType<'File', { readonly name: string; readonly size: number; readonly type: string }>;
type RequestSignal = HostType<'AbortSignal', { readonly aborted: boolean }>;
interface RequestController {
  readonly signal: RequestSignal;
  abort(): void;
}

function requestController(): RequestController {
  const host = globalThis as unknown as { AbortController: new () => RequestController };
  return new host.AbortController();
}

/** Abort dispatches events synchronously. An abort listener may start a newer request of its own. */
function latestRequest() {
  let current: RequestController | undefined;
  return {
    get active() { return current !== undefined; },
    replace(request?: RequestController): boolean {
      const previous = current;
      current = request;
      previous?.abort();
      return current === request;
    },
    owns: (request: RequestController) => current === request,
    finish(request: RequestController): boolean {
      if (current !== request) return false;
      current = undefined;
      return true;
    },
  };
}

export interface AutocompleteOptions<T> {
  readonly load: (query: string, signal: RequestSignal) => Promise<readonly T[]>;
  readonly minLength?: number;
  readonly debounceMs?: number;
  readonly clock?: Clock;
}

export interface AutocompleteState<T> {
  readonly query: string;
  readonly items: readonly T[];
  readonly status: 'idle' | 'loading' | 'success' | 'error';
  readonly error: 'load_failed' | null;
}

export interface Autocomplete<T> extends Store<AutocompleteState<T>> {
  search(query: string): void;
  /** Safe to call repeatedly. A subsequent search starts a fresh request. */
  cancel(): void;
}

export function createAutocomplete<T>(options: AutocompleteOptions<T>): Autocomplete<T> {
  const clock = options.clock ?? systemClock;
  const delay = options.debounceMs ?? 200;
  const idle = (query: string): AutocompleteState<T> => ({ query, items: [], status: 'idle', error: null });
  const store = createStore(idle(''));
  let timer: (() => void) | undefined;
  const requests = latestRequest();

  function replace(request?: RequestController): boolean {
    timer?.();
    timer = undefined;
    return requests.replace(request);
  }

  async function load(query: string, request: RequestController): Promise<void> {
    timer = undefined;
    let next: AutocompleteState<T>;
    try {
      const items = await options.load(query.trim(), request.signal);
      next = { query, items, status: 'success', error: null };
    } catch {
      next = { query, items: [], status: 'error', error: 'load_failed' };
    }
    // A loader may ignore cancellation or deliver a cached result after the request was replaced.
    if (requests.finish(request)) store.set(next);
  }

  return {
    get: store.get,
    subscribe: store.subscribe,
    search(query) {
      if (query.trim().length < (options.minLength ?? 1)) {
        if (replace()) store.set(idle(query));
        return;
      }
      const request = requestController();
      if (!replace(request)) return;
      store.set({ ...idle(query), status: 'loading' });
      if (!requests.owns(request)) return;
      if (delay > 0) timer = clock.setTimeout(() => void load(query, request), delay);
      else void load(query, request);
    },
    cancel() {
      if (requests.active && replace()) store.set(idle(store.get().query));
    },
  };
}

export interface UploadOptions<T> {
  /** Return an application-localized error code, or null to allow the upload. */
  readonly validate?: (file: InputFile) => string | null;
  readonly send: (file: InputFile, signal: RequestSignal, progress: (fraction: number) => void) => Promise<T>;
}

export interface UploadState<T> {
  readonly file: InputFile | null;
  readonly progress: number;
  readonly status: 'idle' | 'uploading' | 'success' | 'error';
  readonly result: T | null;
  readonly error: string | null;
}

export interface Upload<T> extends Store<UploadState<T>> {
  /** Replaces any upload in progress. Failures are reported through the snapshot. */
  upload(file: InputFile): Promise<void>;
  retry(): Promise<void>;
  cancel(): void;
  reset(): void;
}

export function createUpload<T>(options: UploadOptions<T>): Upload<T> {
  const idle: UploadState<T> = { file: null, progress: 0, status: 'idle', result: null, error: null };
  const store = createStore(idle);
  const requests = latestRequest();

  function reset(): void {
    if (requests.replace()) store.set(idle);
  }

  async function upload(file: InputFile): Promise<void> {
    const request = requestController();
    if (!requests.replace(request)) return;
    const progress = (fraction: number): void => {
      const state = store.get();
      if (requests.owns(request) && Number.isFinite(fraction) && fraction > state.progress) {
        store.set({ ...state, progress: Math.min(fraction, 1) });
      }
    };
    let next: UploadState<T>;
    try {
      const error = options.validate?.(file);
      if (!requests.owns(request)) return;
      if (error) next = { ...idle, file, status: 'error', error };
      else {
        store.set({ ...idle, file, status: 'uploading' });
        if (!requests.owns(request)) return;
        const result = await options.send(file, request.signal, progress);
        next = { ...idle, file, status: 'success', progress: 1, result };
      }
    } catch {
      next = { ...idle, file, status: 'error', error: 'upload_failed' };
    }
    if (requests.finish(request)) store.set(next);
  }

  return {
    get: store.get,
    subscribe: store.subscribe,
    upload,
    async retry() {
      const state = store.get();
      if (state.status === 'error' && state.file) await upload(state.file);
    },
    cancel() {
      if (requests.active) reset();
    },
    reset,
  };
}
