// Small stroke icons for the catalogue chrome. The live examples use the public icon set.
const paths = {
  grid: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  panel: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 4v16',
  star: 'm12 3 2.84 5.85 6.46.94-4.65 4.54 1.1 6.4L12 17.7l-5.75 3.03 1.1-6.4L2.7 9.79l6.46-.94z',
  inventory: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
  spark: 'M10 4Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 4Z M18 2v6 M15 5h6 M19 16v4 M17 18h4',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z',
  chevron: 'm6 9 6 6 6-6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  moon: 'M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  menu: 'M3 5h18M3 12h13M3 19h18',
  close: 'M5 5l14 14M19 5 5 19',
  expand: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  button: 'M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2ZM9 12h6',
  switch: 'M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6Zm8 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
  table: 'M3 4h18v16H3z M3 9h18M3 14h18M10 9v11',
  fork: 'M6 4v12q0 4 4 4h6M6 10h8q4 0 4-4V3m-3 3 3-3 3 3',
  send: 'M12 19V5m-6 6 6-6 6 6',
};
export function glyph(name) {
  return `<svg class="symbol" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
export function frameworkMark(framework) {
  const shape = framework === 'angular'
    ? '<path fill="currentColor" fill-rule="evenodd" d="M12 1 1 5l2 13 5 3 1.5-4h5l1.5 4 5-3 2-13-11-4ZM12 5l-5.5 12 2.7-1 1-2.5h3.6l1 2.5 2.7 1L12 5Zm0 4 1 2.7h-2Z"/>'
    : '<g fill="none" stroke="currentColor" stroke-width="1.4"><ellipse cx="12" cy="12" rx="11" ry="4.3"/><ellipse cx="12" cy="12" rx="11" ry="4.3" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="11" ry="4.3" transform="rotate(-60 12 12)"/></g><circle cx="12" cy="12" r="2" fill="currentColor"/>';
  return `<svg class="symbol ${framework}" aria-hidden="true" viewBox="0 0 24 24">${shape}</svg>`;
}
