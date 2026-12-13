// What jsdom lacks and the components use. The specs run in English, the source language.

// jsdom lays nothing out: bringing an element into view does nothing there.
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}
// Nor does it observe sizes; the list of messages asks for one. A spec about scrolling puts its own in its place.
if (typeof ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  } as unknown as typeof ResizeObserver;
}
