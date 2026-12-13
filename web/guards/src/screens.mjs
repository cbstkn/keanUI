/**
 * The screens of a gallery and the states each can be put in, as every gallery of the components shows them: the same
 * addresses (`/en/sheets`), the same `data-gallery-*` hooks, the same states. A gallery in another framework passes
 * these to `defineGallery` and is held to the same guards.
 */
import { settle } from './gallery.mjs';

const dialog = (page) => page.locator('[role=dialog], [role=alertdialog]');
const open = (kind) => async (page) => {
  await page.locator(`[data-gallery-open="${kind}"]`).first().click();
  await dialog(page).waitFor();
  // The sheet slides in: measure it where it stops (reduced motion makes the slide instant).
  await page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
  return dialog(page);
};
const closeDialog = async (page) => {
  await page.keyboard.press('Escape');
  await dialog(page).waitFor({ state: 'detached' });
};
const message = (kind, ready) => async (page) => {
  await page.locator(`[data-gallery-message="${kind}"]`).click();
  const region = page.locator('aside.keanu-messages');
  await region.locator(ready).first().waitFor();
  return region;
};
const reload = async (page) => {
  await page.reload();
  await settle(page);
};
const menu = (which) => async (page) => {
  await page.locator(`[data-gallery="${which}"] button`).click();
  await page.getByRole('menu').waitFor();
  return page.getByRole('menu');
};
const closeMenu = async (page) => {
  await page.keyboard.press('Escape');
  await page.getByRole('menu').waitFor({ state: 'detached' });
};

/**
 * The states of the playground: one component with chosen variants each, opened by its address. Together they hold
 * every value of every variant at least once (the brand's density and each component's defaults are its first
 * view), on a phone and a desktop, light and dark, with the default brand; those marked `brands` sample the other
 * brands. `open` says what the state opens in the preview: a dialog or a sheet, the floating messages, the language
 * menu, or the controls (a bottom sheet on a phone); `tooltip` focuses the first icon-only control from the keyboard.
 */
export const PLAYGROUND = [
  { name: 'button-none-compact', query: { component: 'button', icons: 'none', density: 'compact' }, brands: true },
  { name: 'button-leading-standard', query: { component: 'button', icons: 'leading', density: 'standard' } },
  { name: 'button-only-comfortable', query: { component: 'button', icons: 'only', density: 'comfortable' } },
  { name: 'button-only-tooltip', query: { component: 'button', icons: 'only' }, tooltip: true, only: 'desktop' },
  { name: 'header-stacked-only-compact', query: { component: 'page-header', layout: 'stacked', icons: 'only', density: 'compact', details: 'off' }, brands: true },
  { name: 'header-inline-none-comfortable-details', query: { component: 'page-header', layout: 'inline', icons: 'none', density: 'comfortable', details: 'on' } },
  { name: 'header-stacked-leading-standard', query: { component: 'page-header', layout: 'stacked', icons: 'leading', density: 'standard' } },
  { name: 'notice-banner-heading-none-compact', query: { component: 'notice', surface: 'banner', heading: 'on', icons: 'none', density: 'compact' }, brands: true },
  { name: 'notice-toast-comfortable', query: { component: 'notice', surface: 'toast', heading: 'off', density: 'comfortable' } },
  { name: 'notice-inline-heading-standard', query: { component: 'notice', surface: 'inline', heading: 'on', icons: 'leading', density: 'standard' } },
  { name: 'empty-none-without-action-compact', query: { component: 'empty-state', icons: 'none', action: 'off', density: 'compact' } },
  { name: 'empty-leading-without-action-standard', query: { component: 'empty-state', icons: 'leading', action: 'off', density: 'standard' } },
  { name: 'empty-leading-comfortable', query: { component: 'empty-state', icons: 'leading', action: 'on', density: 'comfortable' }, brands: true },
  { name: 'status-leading-compact', query: { component: 'status-chip', icons: 'leading', density: 'compact' } },
  { name: 'status-only-comfortable', query: { component: 'status-chip', icons: 'only', density: 'comfortable' }, brands: true },
  { name: 'status-none-standard', query: { component: 'status-chip', icons: 'none', density: 'standard' } },
  { name: 'pager-minimal-none-compact', query: { component: 'pager', layout: 'minimal', icons: 'none', density: 'compact' }, brands: true },
  { name: 'pager-full-leading-comfortable', query: { component: 'pager', layout: 'full', icons: 'leading', density: 'comfortable' } },
  { name: 'pager-minimal-only-standard', query: { component: 'pager', layout: 'minimal', icons: 'only', density: 'standard' } },
  { name: 'language-none-name', query: { component: 'language-menu', icons: 'none', label: 'name', flags: 'on' } },
  { name: 'language-only', query: { component: 'language-menu', icons: 'only' }, brands: true },
  { name: 'language-leading-open', query: { component: 'language-menu', icons: 'leading', label: 'code' }, open: 'menu' },
  { name: 'language-no-flags-open', query: { component: 'language-menu', label: 'name', flags: 'off' }, open: 'menu' },
  { name: 'messages-narrow-compact', query: { component: 'messages', width: 'narrow', density: 'compact' }, open: 'messages' },
  { name: 'messages-regular-standard', query: { component: 'messages', width: 'regular', density: 'standard' }, open: 'messages' },
  { name: 'messages-wide-comfortable', query: { component: 'messages', width: 'wide', density: 'comfortable' }, open: 'messages', brands: true },
  { name: 'dialog-narrow-compact', query: { component: 'dialog', width: 'narrow', density: 'compact' }, open: 'dialog' },
  { name: 'dialog-regular-standard', query: { component: 'dialog', width: 'regular', density: 'standard' }, open: 'dialog' },
  { name: 'dialog-wide-comfortable', query: { component: 'dialog', width: 'wide', density: 'comfortable' }, open: 'dialog', brands: true },
  { name: 'side-sheet-narrow-comfortable', query: { component: 'side-sheet', width: 'narrow', density: 'comfortable' }, open: 'dialog' },
  { name: 'side-sheet-regular-standard', query: { component: 'side-sheet', width: 'regular', density: 'standard' }, open: 'dialog' },
  { name: 'side-sheet-wide-compact', query: { component: 'side-sheet', width: 'wide', density: 'compact' }, open: 'dialog', brands: true },
  { name: 'controls', query: { component: 'pager', layout: 'minimal' }, open: 'controls', only: 'phone', brands: true },
];

/** Puts the page in a state of the playground: its address in the look of the page, then what it opens. */
const playground = (state) => async (page) => {
  const url = new URL(page.url());
  for (const key of [...url.searchParams.keys()]) if (key !== 'brand' && key !== 'theme') url.searchParams.delete(key);
  for (const [key, value] of Object.entries(state.query)) url.searchParams.set(key, value);
  await page.goto(url.href);
  await settle(page);
  if (state.open === 'dialog' || state.open === 'controls') {
    return open(state.open === 'controls' ? 'controls' : 'preview')(page);
  }
  if (state.open === 'messages') {
    await page.locator('[data-gallery-open=preview]').click();
    await page.locator('aside.keanu-messages .keanu-notice').first().waitFor();
    return page.locator('aside.keanu-messages');
  }
  if (state.open === 'menu') {
    await page.locator('[data-gallery=preview] .keanu-language-menu button').click();
    await page.getByRole('menu').waitFor();
    return page.getByRole('menu');
  }
  if (state.tooltip) {
    // The keyboard's focus, as a reader gives it: onto the control, from the one before it.
    const control = page.locator('[data-gallery=preview] .keanu-button-icon-only').first();
    await control.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.locator('.keanu-tooltip').waitFor();
  }
  return page.locator('[data-gallery=preview]');
};

/**
 * The screens and the states each can be put in. `enter` puts the page in the state
 * and returns what it shows; `leave` puts it back; `only` limits a state to a device;
 * `brands: false` to the default brand; `overlay: false` pictures the whole page.
 */
export const SCREENS = [
  { slug: '', name: 'overview', states: [] },
  {
    slug: 'layout',
    name: 'layout',
    states: [
      {
        name: 'fold-open',
        only: 'phone',
        enter: async (page) => {
          await page.locator('[data-gallery=fold] > summary').click();
          return page.locator('[data-gallery=fold][open]');
        },
        leave: reload,
      },
    ],
  },
  {
    slug: 'sheets',
    name: 'sheets',
    states: ['dialog', 'side-sheet', 'confirmation', 'destructive'].map((kind) => ({ name: kind, enter: open(kind), leave: closeDialog })),
  },
  {
    slug: 'messages',
    name: 'messages',
    states: [
      { name: 'success', enter: message('success', '.keanu-notice[data-tone=success]'), leave: reload },
      { name: 'undo', enter: message('undo', '.keanu-notice[data-tone=success] .keanu-notice-actions button'), leave: reload },
      { name: 'warning', enter: message('warning', '.keanu-notice[data-tone=warning] keanu-countdown'), leave: reload },
      { name: 'error', enter: message('error', '.keanu-notice[data-tone=error]'), leave: reload },
      { name: 'question', enter: message('question', '.keanu-question .keanu-notice'), leave: reload },
      // On a phone two messages are open and the others wait behind a button; `all-open` opens them.
      { name: 'all', enter: message('all', '.keanu-question .keanu-notice'), leave: reload },
      {
        name: 'all-open',
        only: 'phone',
        enter: async (page) => {
          const region = await message('all', '.keanu-messages-more')(page);
          await region.locator('.keanu-messages-more').click();
          await region.locator('.keanu-notice[data-tone=success]').waitFor();
          return region;
        },
        leave: reload,
      },
      {
        name: 'offline',
        enter: async (page) => {
          await page.context().setOffline(true);
          await page.locator('aside.keanu-messages .keanu-notice[data-tone=warning]').waitFor();
          return page.locator('aside.keanu-messages');
        },
        leave: async (page) => {
          await page.context().setOffline(false);
          await page.locator('aside.keanu-messages').waitFor({ state: 'detached' });
        },
      },
    ],
  },
  { slug: 'notices', name: 'notices', states: [] },
  { slug: 'lists', name: 'lists', states: [] },
  { slug: 'pager', name: 'pager', states: [] },
  { slug: 'status', name: 'status', states: [] },
  { slug: 'formats', name: 'formats', states: [] },
  {
    slug: 'language',
    name: 'language',
    states: [
      { name: 'menu', enter: menu('compact'), leave: closeMenu },
      { name: 'menu-labelled', enter: menu('labelled'), leave: closeMenu },
    ],
  },
  {
    slug: 'copy',
    name: 'copy',
    states: [
      {
        name: 'copied',
        enter: async (page) => {
          await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
          await page.locator('[data-gallery=copy] button').click();
          await page.locator('[data-gallery=copy] .keanu-copy-result:not(:empty)').waitFor();
          return page.locator('[data-gallery=copy]');
        },
        leave: reload,
      },
      {
        name: 'manual',
        enter: async (page) => {
          // Where nothing can copy: no clipboard permission and no copy command.
          await page.evaluate(() => {
            navigator.clipboard.writeText = () => Promise.reject(new Error('Not allowed'));
            document.execCommand = () => false;
          });
          await page.locator('[data-gallery=copy] button').click();
          await page.locator('[data-gallery=copy] input[readonly]').waitFor();
          return page.locator('[data-gallery=copy]');
        },
        leave: reload,
      },
    ],
  },
  { slug: 'icons', name: 'icons', states: [] },
  {
    slug: 'playground',
    name: 'playground',
    states: PLAYGROUND.map((state) => ({
      name: state.name,
      only: state.only,
      brands: state.brands ?? false,
      overlay: Boolean(state.open || state.tooltip),
      opens: state.open,
      enter: playground(state),
      // Each state is its own address: the next one leaves this one.
      leave: async () => undefined,
    })),
  },
];

/**
 * The code samples of the Angular playground: for a component, the choices that open it and what its code starts
 * with, the template (or the call) of what the preview shows. A gallery in another framework names its own
 * (`defineGallery({ code })`); the playground guard checks each one, and the pager's as its options change.
 */
export const ANGULAR_CODE = {
  button: [{ icons: 'only' }, /^<button type="button" keanuButton class="keanu-button-primary" icon="add" icons="only">/],
  'page-header': [{ layout: 'stacked', icons: 'only', details: 'on' }, /^<keanu-page-header [^>]*layout="stacked" icons="only"[^>]* phoneDetails>/],
  notice: [{ heading: 'on', surface: 'banner' }, /^<keanu-notice [^>]*surface="banner"[^>]*heading="/],
  'empty-state': [{ icons: 'none', action: 'off' }, /^<keanu-empty-state [^>]*icons="none" \/>$/],
  'status-chip': [{ icons: 'leading' }, /^<keanu-status-chip tone="positive" icons="leading">/],
  pager: [{}, /^<keanu-pager\b/],
  'language-menu': [{ icons: 'only' }, /^<keanu-language-menu icons="only" \/>$/],
  messages: [{ width: 'narrow' }, /^<keanu-messages width="narrow" \/>/],
  dialog: [{ width: 'wide', density: 'compact' }, /openDialog\(.*\{ width: 'wide', density: 'compact' \}\)/s],
  'side-sheet': [{ width: 'narrow' }, /openSideSheet\(.*\{ width: 'narrow' \}\)/s],
};
