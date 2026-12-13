/**
 * `?cascade=layered`: the page draws with the gallery's layered stylesheet (`layered.scss`: the design's base styles
 * in `keanu.base`, the styles of @keanui/ui in their layers) instead of the unlayered one the build links, so that the
 * cascade guard can hold the two to the same computed styles. Runs before the application starts: the stylesheets in
 * the head then are the build's own. As the Angular gallery's `src/cascade.ts`; the frame's styles are in both sheets.
 */
import layered from './layered.scss?url';

export function applyCascade(document: Document, search: string): Promise<void> {
  if (new URLSearchParams(search).get('cascade') !== 'layered') return Promise.resolve();
  for (const element of document.head.querySelectorAll('style, link[rel=stylesheet]')) element.remove();
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  // Built by Vite as the build's own stylesheet is, with the same transforms.
  link.href = layered;
  const loaded = new Promise<void>((resolve, reject) => {
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => reject(new Error('The layered stylesheet did not load.')), { once: true });
  });
  document.head.append(link);
  return loaded;
}
