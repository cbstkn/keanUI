'use client';
/**
 * A store of `@keanui/ui-core` read in a component: `useSyncExternalStore` over its `get` and `subscribe`, whose
 * contract the stores follow (`get()` is the same value until something changes it), so a change renders once and
 * every reader of one store sees the same value in the same render.
 */
import type { Store } from '@keanui/ui-core';
import { useSyncExternalStore } from 'react';

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
