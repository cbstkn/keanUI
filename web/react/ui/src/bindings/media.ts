'use client';
/**
 * A media query as a store (the CDK's `BreakpointObserver`), and the phone breakpoint of the set: below 600 px
 * (`PHONE_QUERY` of `@keanui/ui-core`). A page that cannot ask (a server, a test without `matchMedia`) is no phone.
 */
import { PHONE_QUERY, type Store } from '@keanui/ui-core';
import { useMemo } from 'react';

import { useStore } from './store.ts';

/** The window, or what stands for it: whatever has `matchMedia`, read when asked so a test can replace it. */
export interface MediaHost {
  matchMedia?: ((query: string) => MediaQueryList) | undefined;
}

export function mediaStore(query: string, window: MediaHost = globalThis): Store<boolean> {
  const list = (): MediaQueryList | undefined => (typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined);
  return {
    get: () => list()?.matches ?? false,
    subscribe(listener) {
      const media = list();
      media?.addEventListener('change', listener);
      return () => media?.removeEventListener('change', listener);
    },
  };
}

/** Whether the window is a phone now (as `isPhone` of `@keanui/ui`). */
export function isPhone(): boolean {
  return mediaStore(PHONE_QUERY).get();
}

/** Whether the window is a phone, following it as it turns. */
export function usePhone(): boolean {
  const store = useMemo(() => mediaStore(PHONE_QUERY), []);
  return useStore(store);
}
