'use client';
import {
  createAutocomplete, createDataTable, createDragDrop, createFilters, createPreferences, createTheme,
  createUpload, createStore, createHotkeyHandler, type Hotkeys, type Appearance, type AutocompleteOptions, type DataTableOptions,
  type UploadOptions,
} from '@keanui/ui-core';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocale } from '../provider/texts.ts';
import { useStore } from './store.ts';

/** Defaults are read once, as in useState. Change the dataset with setRows. */
export function useDataTable<T>(options: Omit<DataTableOptions<T>, 'locale'> & {locale?: string}) {
  const locale = useLocale();
  const [table] = useState(() => createDataTable({...options, locale: options.locale ?? locale}));
  const state = useStore(table);
  return {
    ...table, state,
    props: {
      rows: state.filtered, columns: table.columns, rowKey: table.rowKey,
      sort: state.sort, onSortChange: table.setSort, selected: state.selected, onSelectedChange: table.setSelected,
      page: state.page, onPageChange: table.setPage, size: state.size, onSizeChange: table.setSize,
    },
  };
}

export function useFilters<T extends object>(initial: T) {
  const [filters] = useState(() => createFilters(initial));
  return {...filters, state: useStore(filters)};
}

/** Resolve callbacks at request time, without restarting a pending request on each render. */
export function useAutocomplete<T>(options: AutocompleteOptions<T>) {
  const [current] = useState(() => createStore(options));
  useLayoutEffect(() => { current.set(options); }, [current, options]);
  const [store] = useState(() => createAutocomplete<T>({
    ...options, load: (query, signal) => current.get().load(query, signal),
  }));
  useEffect(() => store.cancel, [store]);
  return {...store, state: useStore(store)};
}

export function useUpload<T>(options: UploadOptions<T>) {
  const [current] = useState(() => createStore(options));
  useLayoutEffect(() => { current.set(options); }, [current, options]);
  const [store] = useState(() => createUpload<T>({
    send: (file, signal, progress) => current.get().send(file, signal, progress),
    validate: file => current.get().validate?.(file) ?? null,
  }));
  useEffect(() => store.cancel, [store]);
  return {...store, state: useStore(store)};
}

export function useDragDrop<T>(items: readonly T[]) {
  const [list] = useState(() => createDragDrop(items));
  return {...list, state: useStore(list)};
}

/** Connect only after hydration. The initial value and validator belong to one preference key. */
export function usePreferences<T>(key: string, initial: T, valid: (candidate: unknown) => candidate is T) {
  const make = () => ({key, value: createPreferences(key, initial, valid)});
  const [entry, setEntry] = useState(make);
  if (entry.key !== key) setEntry(make());
  const store = entry.value;
  useEffect(() => store.connect(() => window.localStorage), [store]);
  return {...store, state: useStore(store)};
}

export function useTheme(initial: Appearance = {}, target?: HTMLElement) {
  const [theme] = useState(() => createTheme(initial));
  useLayoutEffect(() => theme.connect(target ?? document.documentElement), [theme, target]);
  return {...theme, state: useStore(theme)};
}

export function useHotkeys(bindings: Hotkeys) {
  useEffect(() => {
    const handle = createHotkeyHandler(bindings);
    document.addEventListener('keydown',handle);
    return () => document.removeEventListener('keydown',handle);
  }, [bindings]);
}
