import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');

test('search, navigate, save and filter illustrations across both layouts', async (context) => {
  const executablePath = existsSync(chromium.executablePath()) ? chromium.executablePath() : '/usr/bin/chromium';
  const browser = await chromium.launch({ executablePath });
  context.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const types = { mjs: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', woff2: 'font/woff2' };
  const assets = {
    'sprite.svg': '../../../design/dist/icons/sprite.svg',
    'fonts/geist-latin-wght-normal.woff2': '../../../docs/research/2026-12/ui-2026/mockups/fonts/geist-latin-wght-normal.woff2',
  };
  await page.route('**/*', async (route) => {
    const name = new URL(route.request().url()).pathname.slice('/site/'.length);
    const path = assets[name] ?? name.slice('desktop/'.length);
    const data = await readFile(new URL(path, import.meta.url)).catch(() => undefined);
    await route.fulfill(data ? { body: data, contentType: types[path.split('.').pop()] } : { status: 404 });
  });
  page.setDefaultTimeout(10000);
  for (const [width, lang, theme] of [[1280, 'en', 'light'], [320, 'it', 'dark']]) {
    await page.setViewportSize({ width, height: 720 });
    const response = await page.goto(`https://example.test/site/desktop/index.html?lang=${lang}&theme=${theme}`);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    const art = page.locator('#items button');
    await art.first().waitFor();
    assert.equal(await art.count(), 9);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    assert.ok(await fits());
    await page.evaluate(() => document.fonts.ready);
    if (width > 1100) {
      const bottom = await art.last().evaluate((el) => el.getBoundingClientRect().bottom);
      assert.ok(bottom <= await page.locator('footer').evaluate((el) => el.getBoundingClientRect().top), 'fit the last row above the footer');
    }
    await page.locator('[data-filter=mountains]').click();
    assert.equal(await art.count(), 3);
    await page.locator('#all').click();
    await page.keyboard.press('Control+f');
    const input = page.getByRole('searchbox');
    assert.equal(await input.evaluate((element) => document.activeElement === element), true);
    await input.fill('asdf');
    assert.equal(await art.count(), 0);
    await page.keyboard.press('Escape');
    await page.locator('#list').click();
    await art.first().focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const previous = await dialog.getByRole('heading').textContent();
    const download = page.waitForEvent('download');
    await page.locator('#download').click();
    assert.equal((await download).suggestedFilename(), previous + '.svg');
    await page.keyboard.press('ArrowRight');
    assert.notEqual(await dialog.getByRole('heading').textContent(), previous);
    const star = page.locator('#star');
    const initial = await star.getAttribute('aria-pressed');
    await star.click();
    assert.notEqual(await star.getAttribute('aria-pressed'), initial);
    await page.keyboard.press('Escape');
    assert.ok(await fits());
    await page.locator('#saved').click();
    assert.equal(await art.count(), initial === 'true' ? 1 : 3);
    await page.locator('#grid').click();
    assert.ok(await fits());
  }
  assert.deepEqual(errors, []);
});
