'use client';
/** The connection as a store: `navigator.onLine`, followed through the `online` and `offline` events of the window. */
import type { Store } from '@keanui/ui-core';
import { useMemo } from 'react';

import { useStore } from './store.ts';

/** The window, or what stands for it; a page without a navigator counts as online. */
export interface ConnectionHost {
  readonly navigator?: { readonly onLine: boolean } | undefined;
  readonly target?: EventTarget | undefined;
}

export function onlineStore(window: ConnectionHost): Store<boolean> {
  return {
    get: () => window.navigator?.onLine ?? true,
    subscribe(listener) {
      for (const type of ['online', 'offline']) window.target?.addEventListener(type, listener);
      return () => {
        for (const type of ['online', 'offline']) window.target?.removeEventListener(type, listener);
      };
    },
  };
}

/** Whether the page is online, following the connection. */
export function useOnline(): boolean {
  const store = useMemo(() => onlineStore({ navigator: globalThis.navigator, target: globalThis }), []);
  return useStore(store);
}
