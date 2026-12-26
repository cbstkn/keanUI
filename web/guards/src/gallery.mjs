/**
 * What every guard shares: a gallery (`defineGallery`: its build served on a free port, or its base address), a
 * browser (Chromium, or WebKit and Firefox for the sampled runs in the other engines), the devices and the looks.
 * The guards are the layout and accessibility guards a product runs on its screens, pointed at the components.
 *
 * The tests open pages by address and find what they press by `data-gallery-*`
 * attributes, never by their words, so that both languages run the same steps.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium, devices, firefox, webkit } from 'playwright';

import { galleryServer } from './serve.mjs';

const here = dirname(fileURLToPath(import.meta.url));

export const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
/** The measures taken inside the page (`window.galleryChecks`). */
const IN_PAGE = join(here, 'in-page.mjs');

/**
 * A gallery the guards run on. `build` is the folder of its static build (one folder per locale), served on a free
 * port for each run; `origin` instead is the base address of a gallery already served, without a trailing slash.
 * `screens` and `playground` are its screens and the states of its playground (those of `screens.mjs` unless it has
 * others); `code` the code samples its playground shows, in its framework (`ANGULAR_CODE` of `screens.mjs` unless
 * it names others); `screenshots` the folder the pictures of every state go to; `folder` its package folder, for the
 * notices that say how to install a browser.
 */
export function defineGallery({ build, origin, screens, playground, code, screenshots, folder }) {
  if (!build === !origin) throw new Error('A gallery has either a build to serve or the base address of one served.');
  if (!screens || !playground) throw new Error('A gallery names its screens and the states of its playground.');
  if (!screenshots || !folder) throw new Error('A gallery names its folder of pictures and its package folder.');
  return Object.freeze({ build, origin: origin?.replace(/\/+$/, ''), screens, playground, code, screenshots, folder });
}

/** The phone of the guards (an iPhone 13, its whole screen) and their desktop. */
export const PHONE = { ...devices['iPhone 13'], viewport: devices['iPhone 13'].screen };
export const DESKTOP = { viewport: { width: 1440, height: 900 } };
/** A phone screen less the browser's bars: the unit of the page-length budgets and the first viewport. */
export const PHONE_SCREEN = { width: 390, height: 664 };
export const DEVICES = { phone: PHONE, desktop: DESKTOP };

/**
 * The three sizes of the text the reflow guard measures at: its own, twice it element by element (as a reader's
 * style sheet does), and twice the root's (as a browser's or a phone's text-size setting does, so `rem` grows too).
 */
export const TEXT_SIZES = [
  { name: 'text at its size', measure: () => window.galleryChecks.reflow(1) },
  { name: 'text at twice its size', measure: () => window.galleryChecks.reflow(2) },
  { name: 'root text at twice its size', measure: () => window.galleryChecks.rootReflow(2) },
];

export const LOCALES = ['it', 'en'];
export const BRANDS = ['default', 'harbor', 'meadow'];
export const THEMES = ['light', 'dark'];

/** Every look: device, appearance, brand and language. */
export const VARIANTS = Object.keys(DEVICES).flatMap((device) =>
  THEMES.flatMap((theme) =>
    BRANDS.flatMap((brand) => LOCALES.map((locale) => ({ name: `${device}-${theme}-${brand}-${locale}`, device, theme, brand, locale }))),
  ),
);

/** Whether a state runs in a look: its device, and the default brand unless it samples the brands. */
export function runs(state, look) {
  if (state.only && state.only !== look.device) return false;
  return state.brands !== false || (look.brand ?? 'default') === 'default';
}

/** The address of a screen in a look. */
export function address(origin, { locale, brand = 'default', theme }, slug, extra = {}) {
  const query = new URLSearchParams(extra);
  if (brand !== 'default') query.set('brand', brand);
  if (theme) query.set('theme', theme);
  const search = query.toString();
  return `${origin}/${locale}/${slug}${search ? `?${search}` : ''}`;
}

/** Waits until a screen is drawn: its heading, its fonts, its rows of tabs at rest and the frame after. */
export async function settle(page) {
  // The first header is the screen's; the playground shows another in its preview.
  await page.locator('main .keanu-page-header h1').first().waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    // A row of tabs brings its current tab into view as the screen opens: wait until every one has stopped (three
    // frames without a move), so that nothing is measured or pictured halfway.
    const rows = () => [...document.querySelectorAll('[data-keanu-scroll-row]')].map((row) => row.scrollLeft).join();
    for (let still = 0, last = rows(), i = 0; still < 3 && i < 300; i++) {
      await frame();
      const now = rows();
      still = now === last ? still + 1 : 0;
      last = now;
    }
    await frame();
    await frame();
  });
}

/** Opens a screen in a look and waits until it is drawn. */
export async function visit(page, origin, look, slug, extra) {
  await page.goto(address(origin, look, slug, extra));
  await settle(page);
}

/**
 * Sets the root text size of a page before it draws: a style sheet of its own, so the page's own rules keep theirs.
 * A constructed one, which a strict Content Security Policy (no inline style) lets in, as it does any CSSOM.
 */
function enlargeRoot(factor) {
  const sheet = new window.CSSStyleSheet();
  sheet.replaceSync(`:root { font-size: ${factor * 100}% !important; }`);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}

/** The engines Playwright drives: Chromium for every guard, WebKit and Firefox for the sampled runs. */
const ENGINES = { chromium, webkit, firefox };

/** Whether Playwright's browser of an engine is installed on this machine. */
export function installed(engine) {
  return existsSync(ENGINES[engine].executablePath());
}

/**
 * A gallery's build, served (or its address, when it is served already), and a browser (Chromium unless `engine`
 * names another); `close()` stops both.
 */
export async function startGallery(gallery, { engine = 'chromium' } = {}) {
  const server = gallery.build ? galleryServer(gallery.build) : null;
  if (server) await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)));
  const browser = await ENGINES[engine].launch();
  return {
    origin: server ? `http://127.0.0.1:${server.address().port}` : gallery.origin,
    browser,
    /**
     * A page in a look; reduced motion, so nothing is measured or pictured halfway through a movement. `rootText`
     * sets the root text size, as a browser's or a phone's text-size setting does (2 for twice it).
     */
    async page(device, { locale = 'en', theme = 'light', rootText = 1, timezoneId } = {}) {
      const context = await browser.newContext({
        ...(typeof device === 'string' ? DEVICES[device] : device),
        locale: locale === 'it' ? 'it-IT' : 'en-GB',
        timezoneId,
        colorScheme: theme,
        reducedMotion: 'reduce',
      });
      await context.addInitScript({ path: IN_PAGE });
      if (rootText !== 1) await context.addInitScript(enlargeRoot, rootText);
      const page = await context.newPage();
      page.setDefaultTimeout(10_000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (entry) => entry.type() === 'error' && errors.push(entry.text()));
      return Object.assign(page, { errors });
    },
    async close() {
      await browser.close();
      if (!server) return;
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

/** Runs `work` on every item, at most `limit` at a time. */
export async function pool(items, limit, work) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length > 0) await work(queue.shift());
  });
  await Promise.all(workers);
}

/** A folder under the gallery's pictures, made if missing. */
export function screenshotFolder(gallery, ...parts) {
  const folder = join(gallery.screenshots, ...parts);
  mkdirSync(folder, { recursive: true });
  return folder;
}
