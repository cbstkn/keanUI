// What jsdom lacks and the components use. The specs run in English, the source
// language; i18n/*.spec.ts load the Italian catalogue in a file of their own.

// jsdom lays nothing out: bringing an element into view does nothing there.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}
// Nor does it observe sizes; the scroll row and the floating messages ask for one.
if (typeof ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
}
// Nor does it draw: a canvas has no context, as in a browser without graphics.
if (typeof HTMLCanvasElement !== 'undefined') HTMLCanvasElement.prototype.getContext = () => null;
