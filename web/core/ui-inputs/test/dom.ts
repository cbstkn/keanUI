import { JSDOM } from 'jsdom';

export function dom(): void {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLButtonElement', 'Element', 'Node',
    'Event', 'FocusEvent', 'MouseEvent', 'CustomEvent', 'KeyboardEvent', 'PointerEvent', 'InputEvent', 'AbortController',
    'AbortSignal', 'FormData', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame']) {
    Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
  }
}
