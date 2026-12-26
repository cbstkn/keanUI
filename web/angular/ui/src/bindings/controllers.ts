import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, LOCALE_ID, signal, type Signal } from '@angular/core';
import {
  createAutocomplete, createDataTable, createDragDrop, createFilters, createPreferences, createTheme,
  createUpload, createHotkeyHandler, type Hotkeys, type Appearance, type AutocompleteOptions,
  type DataTableOptions, type Store, type UploadOptions,
} from '@keanui/ui-core';

/** Synchronous, read-only view over a plain store. The injector owns its subscription. */
export function injectStore<T>(store: Store<T>): Signal<T> {
  const state = signal(store.get());
  inject(DestroyRef).onDestroy(store.subscribe(() => state.set(store.get())));
  return state.asReadonly();
}

export function injectDataTable<T>(options: Omit<DataTableOptions<T>, 'locale'> & {locale?: string}) {
  const table = createDataTable({...options, locale: options.locale ?? inject(LOCALE_ID)});
  return {...table, state: injectStore(table)};
}

export function injectFilters<T extends object>(initial: T) {
  const filters = createFilters(initial);
  return {...filters, state: injectStore(filters)};
}

export function injectAutocomplete<T>(options: AutocompleteOptions<T>) {
  const store = createAutocomplete(options);
  inject(DestroyRef).onDestroy(store.cancel);
  return {...store, state: injectStore(store)};
}

export function injectUpload<T>(options: UploadOptions<T>) {
  const store = createUpload(options);
  inject(DestroyRef).onDestroy(store.cancel);
  return {...store, state: injectStore(store)};
}

export function injectDragDrop<T>(items: readonly T[]) {
  const list = createDragDrop(items);
  return {...list, state: injectStore(list)};
}

export function injectPreferences<T>(key: string, initial: T, valid: (candidate: unknown) => candidate is T) {
  const store = createPreferences(key, initial, valid);
  const view = inject(DOCUMENT).defaultView;
  if (view) inject(DestroyRef).onDestroy(store.connect(() => view.localStorage));
  return {...store, state: injectStore(store)};
}

export function injectTheme(initial: Appearance = {}, target?: HTMLElement) {
  const theme = createTheme(initial);
  inject(DestroyRef).onDestroy(theme.connect(target ?? inject(DOCUMENT).documentElement));
  return {...theme, state: injectStore(theme)};
}

export function injectHotkeys(bindings: Hotkeys): void {
  const doc = inject(DOCUMENT);
  const handle = createHotkeyHandler(bindings);
  doc.addEventListener('keydown',handle);
  inject(DestroyRef).onDestroy(() => doc.removeEventListener('keydown',handle));
}
