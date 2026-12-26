/**
 * One build of the gallery per language (`--mode en`, `--mode it`; scripts/build.mjs runs both): its base is the
 * language's path, the page names its language, and a test build carries the strict Content Security Policy
 * (GALLERY_CSP=strict), so that every guard runs under it and a page error fails. React through its plugin, with the
 * React Compiler, so that the guards run on compiled components; no inline script, no module preload polyfill.
 */
import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** The policy of the test build: scripts and styles from the page's own origin only, and no string turned into code. */
export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; require-trusted-types-for 'script'; trusted-types 'none'";

/** The page of a language: its `lang`, its base (as the Angular build writes it), and the policy when asked for. */
function page(locale: string, strict: boolean): Plugin {
  return {
    name: 'keanu-gallery-page',
    transformIndexHtml: (html) => ({
      html: html.replace('<html lang="en">', `<html lang="${locale}">`),
      tags: [
        ...(strict ? [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' as const }] : []),
        { tag: 'base', attrs: { href: `/${locale}/` }, injectTo: 'head-prepend' as const },
      ],
    }),
  };
}

export default defineConfig(({ mode }) => {
  const locale = mode === 'it' ? 'it' : 'en';
  return {
    base: `/${locale}/`,
    // A stylesheet finds its fonts beside itself, so the catalogue can serve the build from any folder.
    experimental: { renderBuiltUrl: (_file, { hostType }) => (hostType === 'css' ? { relative: true } : undefined) },
    publicDir: "../../angular/gallery/public",
    plugins: [page(locale, process.env['GALLERY_CSP'] === 'strict'), react(), babel({ presets: [reactCompilerPreset()] })],
    // The timings of the compiler's plugin are known to be most of the build: no table of them on every build.
    build: { modulePreload: { polyfill: false }, reportCompressedSize: false, rolldownOptions: { checks: { pluginTimings: false } } },
  };
});
