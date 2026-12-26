// What jsdom lacks and the components use, as web/angular/ui/src/test-setup.ts gives it; and every test starts from
// an empty page: Testing Library unmounts what a test rendered. The tests run in English, the source language.
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom lays nothing out: bringing an element into view does nothing there.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}
// Nor does it observe sizes; the scroll row asks for one.
if (typeof ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
}
// Nor does it draw: a canvas has no context, as in a browser without graphics.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = () => null;

afterEach(cleanup);
