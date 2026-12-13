/**
 * `@keanui/ui-react/testing`: the verbs of `@keanui/ui`'s testing helpers for React tests (jsdom and Testing Library),
 * with no test runner of their own: `onPhone(phone)` makes the window a phone or not (and tells whoever listens, as a
 * window turning does), `clearOverlays()` takes away what the overlays of a test left, and `renderWithUi(ui, options)`
 * renders inside a `UiProvider`.
 */
import { render, type RenderResult } from '@testing-library/react';
import { PHONE_QUERY } from '@keanui/ui-core';
import { createElement, type ReactElement, type ReactNode } from 'react';

import { UiProvider, type UiProviderProps } from '../provider/provider.tsx';
import { resetFrame } from '../sheet/frame.ts';

type MatchMedia = (query: string) => MediaQueryList;

let phoneNow = false;
/** The window's own matchMedia while a stand-in replaces it; `null` while none does. */
let original: { matchMedia: MatchMedia | undefined } | null = null;
const listeners = new Set<(event: MediaQueryListEvent) => void>();

/** A stand-in for the window's matchMedia: the phone query matches while `onPhone` says so; any other query never does. */
function fake(query: string): MediaQueryList {
  const list = {
    get matches() {
      return phoneNow && query === PHONE_QUERY;
    },
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => void listeners.add(listener),
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => void listeners.delete(listener),
    addListener: (listener: (event: MediaQueryListEvent) => void) => void listeners.add(listener),
    removeListener: (listener: (event: MediaQueryListEvent) => void) => void listeners.delete(listener),
    dispatchEvent: () => true,
  };
  return list as unknown as MediaQueryList;
}

/** The window matches the phone query (below 600 px) or not; a component that follows it hears the change. */
export function onPhone(phone: boolean): void {
  original ??= { matchMedia: globalThis.matchMedia as MatchMedia | undefined };
  globalThis.matchMedia = fake;
  if (phoneNow === phone) return;
  phoneNow = phone;
  for (const listener of [...listeners]) listener({ matches: phone, media: PHONE_QUERY } as MediaQueryListEvent);
}

const rendered = new Set<RenderResult>();

/** Takes away what the overlays of a test left: the trees `renderWithUi` rendered, their panes, and the stand-in window. */
export function clearOverlays(): void {
  for (const result of rendered) result.unmount();
  rendered.clear();
  for (const portal of document.querySelectorAll('[data-base-ui-portal], [data-keanu-overlay]')) portal.remove();
  resetFrame();
  if (original) {
    if (original.matchMedia) globalThis.matchMedia = original.matchMedia;
    else delete (globalThis as { matchMedia?: MatchMedia }).matchMedia;
  }
  original = null;
  phoneNow = false;
  listeners.clear();
}

/** Renders `ui` inside a `UiProvider` with these props, which stays around it on `rerender`. */
export function renderWithUi(ui: ReactElement, options: Omit<UiProviderProps, 'children'> = {}): RenderResult {
  function Wrapper({ children }: { readonly children: ReactNode }): ReactNode {
    return createElement(UiProvider, options, children);
  }
  const result = render(ui, { wrapper: Wrapper });
  rendered.add(result);
  return result;
}
