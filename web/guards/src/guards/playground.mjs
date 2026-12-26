/**
 * The playground, as a reader uses it: each choice of a control changes the preview,
 * the address and the code at once; the address reproduces the view, in the other
 * language too; the code is copied with one press; on a phone the controls open in a
 * bottom sheet over the preview.
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { PHONE, PHONE_SCREEN, startGallery, visit } from '../gallery.mjs';
import { ANGULAR_CODE } from '../screens.mjs';

/** Registers the playground guard of a gallery (`defineGallery`) with the test runner. */
export function playground(config, styles) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());

  const code = (page) => page.locator('[data-gallery=code] code').innerText();
  const query = (page) => Object.fromEntries(new URL(page.url()).searchParams);

  test('a choice changes the preview, the address and the code; the address reproduces the view', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'playground');
      await page.locator('[data-control=component]').selectOption('pager');
      await page.locator('[data-gallery=preview] .keanu-pager').waitFor();
      assert.match(await code(page), (config.code ?? ANGULAR_CODE).pager[1]);
      assert.doesNotMatch(await code(page), /layout=|icons=|density=/, 'the code names an input left at its default');

      await page.locator('[data-control=layout]').selectOption('minimal');
      await page.locator('[data-control=icons]').selectOption('none');
      await page.locator('[data-control=density]').selectOption('compact');
      const pager = page.locator('[data-gallery=preview] .keanu-pager');
      assert.equal(await pager.getAttribute('data-layout'), 'minimal');
      assert.equal(await pager.getAttribute('data-keanu-density'), 'compact');
      assert.equal(await pager.locator('svg').count(), 0, 'words alone draw no arrow');
      assert.deepEqual(query(page), { component: 'pager', layout: 'minimal', icons: 'none', density: 'compact' });
      const written = await code(page);
      for (const input of ['layout="minimal"', 'icons="none"', 'density="compact"']) assert(written.includes(input), `the code lacks ${input}: ${written}`);

      // The brand and the appearance apply at once and go in the address too.
      await page.locator('[data-control=brand]').selectOption('harbor');
      await page.locator('[data-control=theme]').selectOption('dark');
      assert.equal(await page.evaluate(() => document.documentElement.dataset.keanuBrand), 'harbor');
      assert.equal(await page.evaluate(() => document.documentElement.dataset.keanuTheme), 'dark');
      assert.equal(query(page).brand, 'harbor');

      // The same address is the same view, after a reload and in the other language.
      await page.reload();
      await page.locator('[data-gallery=preview] .keanu-pager').waitFor();
      assert.equal(await page.locator('[data-control=icons]').inputValue(), 'none');
      assert.equal(await pager.getAttribute('data-layout'), 'minimal');
      assert.equal(await code(page), written);
      await page.locator('[data-gallery=languages] a[hreflang=it]').click();
      await page.waitForURL(/\/it\/playground\?/);
      await page.locator('[data-gallery=preview] .keanu-pager').waitFor();
      assert.deepEqual(query(page), { component: 'pager', layout: 'minimal', icons: 'none', density: 'compact', brand: 'harbor', theme: 'dark' });
      assert.equal(await page.evaluate(() => document.documentElement.lang), 'it');
      assert.equal(await page.locator('[data-gallery=preview] .keanu-pager').getAttribute('data-layout'), 'minimal');
    } finally {
      await page.context().close();
    }
  });

  test('each style survives screen links, playground choices and a change of language', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      for (const style of styles) {
        const expected = style === 'classic' ? null : style;
        await visit(page, gallery.origin, { locale: 'en' }, '', { style });
        const root = page.locator('html');
        assert.equal(await root.getAttribute('data-keanu-style'), expected, style);
        const track = await root.evaluate((element) => getComputedStyle(element).getPropertyValue('--keanu-segment-track'));
        // Only the base look draws its tabs without a track: a style clears that value.
        assert.equal(Boolean(track), style === 'classic', `style tokens for ${style}`);

        await page.locator('main .keanu-page-header a').click();
        await page.locator('[data-control=component]').selectOption('pager');
        await page.locator('[data-control=brand]').selectOption('harbor');
        await page.locator('[data-control=theme]').selectOption('dark');
        assert.equal(query(page).style ?? null, expected, style);
        await page.locator('[data-gallery=languages] a[hreflang=it]').click();
        await page.waitForURL(/\/it\/playground\?/);
        await page.locator('[data-gallery=preview] .keanu-pager').waitFor();
        assert.equal(await root.getAttribute('data-keanu-style'), expected, style);
        const links = await page.locator('.gallery-screens a').evaluateAll((anchors) => anchors.map((a) => new URL(a.href).searchParams.get('style')));
        assert(links.length && links.every((value) => value === expected), `screen links for ${style}`);
      }
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('an address with a value it does not know shows the default instead', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await visit(page, gallery.origin, { locale: 'en' }, 'playground', { component: 'pager', icons: 'sideways', density: 'tiny', style: 'unknown' });
      assert.equal(await page.locator('html').getAttribute('data-keanu-style'), null);
      await page.locator('[data-gallery=preview] .keanu-pager').waitFor();
      assert.equal(await page.locator('[data-control=icons]').inputValue(), 'only');
      assert.equal(await page.locator('[data-gallery=preview] .keanu-pager').getAttribute('data-keanu-density'), null);
      assert.equal(page.errors.length, 0, page.errors.join('\n'));
    } finally {
      await page.context().close();
    }
  });

  test('the code of every component is the template of what the preview shows, and is copied with one press', async () => {
    const page = await gallery.page('desktop', { locale: 'en' });
    try {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      const cases = config.code ?? ANGULAR_CODE;
      for (const [component, [choices, expected]] of Object.entries(cases)) {
        await visit(page, gallery.origin, { locale: 'en' }, 'playground', { component, ...choices });
        const written = await code(page);
        assert.match(written, expected, `${component}: ${written}`);
      }
      await page.locator('[data-gallery=code] .keanu-copy-feedback button').click();
      await page.locator('[data-gallery=code] .keanu-copy-result:not(:empty)').waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await code(page));
    } finally {
      await page.context().close();
    }
  });

  test('on a phone the preview comes first, and the controls open in a bottom sheet over it', async () => {
    const page = await gallery.page({ ...PHONE, viewport: PHONE_SCREEN }, { locale: 'it' });
    try {
      await visit(page, gallery.origin, { locale: 'it' }, 'playground', { component: 'status-chip' });
      assert.equal(await page.locator('main [data-control=icons]').count(), 0, 'the controls are in the page on a phone');
      const button = page.locator('[data-gallery-open=controls]');
      const box = await button.boundingBox();
      assert(box && box.y + box.height <= PHONE_SCREEN.height, 'the button of the controls is not in the first view');
      await button.click();
      const sheet = page.locator('[role=dialog]');
      await sheet.waitFor();
      await sheet.locator('[data-control=icons]').selectOption('only');
      assert.equal(await page.locator('[data-gallery=preview] .keanu-status-chip').first().getAttribute('data-icons'), 'only');
      assert.equal(query(page).icons, 'only');
      await page.keyboard.press('Escape');
      await sheet.waitFor({ state: 'detached' });
      assert(await button.evaluate((element) => element === document.activeElement), 'the focus did not come back to the button');
    } finally {
      await page.context().close();
    }
  });

  test('the brands are named in the language of the page: the default one is translated, the others are names', async () => {
    for (const [locale, names] of [
      ['it', ['Predefinito', 'Harbor', 'Meadow']],
      ['en', ['Default', 'Harbor', 'Meadow']],
    ]) {
      const page = await gallery.page('desktop', { locale });
      try {
        await visit(page, gallery.origin, { locale }, '');
        assert.deepEqual(await page.locator('[data-gallery=brands] a').allInnerTexts(), names, `the brands of the overview in ${locale}`);
        assert.match(await page.locator('main .keanu-page-header .keanu-page-header-context').innerText(), new RegExp(`^${names[0]} · `), `the look of the page in ${locale}`);
        await visit(page, gallery.origin, { locale }, 'playground');
        const options = await page.locator('[data-control=brand] option').allInnerTexts();
        assert.deepEqual(options.map((name) => name.trim()), names, `the brands of the playground in ${locale}`);
      } finally {
        await page.context().close();
      }
    }
  });
}
