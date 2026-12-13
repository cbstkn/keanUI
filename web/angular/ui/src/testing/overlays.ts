/** The window matches the phone query (below 600 px) or not; jsdom has no matchMedia of its own. */
export function onPhone(phone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: phone && query === '(max-width: 599.98px)',
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  }));
}

/** Removes what the overlays of a spec left in the page. */
export function clearOverlays(): void {
  vi.unstubAllGlobals();
  document.querySelectorAll('.cdk-overlay-container').forEach((container) => (container.innerHTML = ''));
}
