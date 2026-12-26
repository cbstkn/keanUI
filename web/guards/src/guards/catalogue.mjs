/** The gallery in an iframe: just the requested example, with the same controls in both adapters. */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { MANIFEST, partClass } from '@keanui/ui-core/manifest';

import italian from '../../../angular/gallery/src/i18n/messages.it.json' with { type: 'json' };
import { startGallery } from '../gallery.mjs';
import { assistantDemo } from './assistant-demo.mjs';

// A sheet takes the shape of the viewport. At 320 px a dialog and a side sheet both open from the bottom.
const opened = {
  sheet: '.keanu-sheet',
  dialog: '.keanu-bottom-sheet',
  'side-sheet': '.keanu-bottom-sheet',
  'bottom-sheet': '.keanu-bottom-sheet',
  confirmation: '[role=alertdialog]',
  messages: '.keanu-notice',
  question: '.keanu-question',
  'command-palette': '[role=combobox]',
};
const other = {
  tooltip: 'button',
  'scroll-row': '[data-keanu-scroll-row]',
  countdown: '[role=timer]',
  'phone-fold': 'details',
  density: '.keanu-button-host',
};

// The catalogue opens its own state by query, independently of the gallery screen routes.
export const CATALOGUE_STATE = 'catalogue';

export function catalogue(config) {
  let gallery;
  before(async () => {
    gallery = await startGallery(config);
  });
  after(async () => gallery?.close());
  assistantDemo(() => gallery);

  test('every component fits alone at 320 px, including the sheets and messages opened from a button', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 } });
    try {
      for (const entry of MANIFEST) {
        const { name } = entry;
        await page.goto(`${gallery.origin}/en/?embed=${name}&density=comfortable`);
        await page.locator('main').waitFor();
        assert.equal(await page.locator('.gallery-screens, .keanu-shell-header').count(), 0, name);
        if (opened[name]) await page.locator('main button').first().click();
        if (name === 'sidebar') await page.locator('.keanu-workspace-menu > summary').click();
        const selector = opened[name] ?? other[name] ?? `.${partClass(entry, 'root')}`;
        await page.locator(selector).first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, name);
        assert.deepEqual(page.errors, [], name);
      }
    } finally {
      await page.context().close();
    }
  });

  test('the sample workspace handles sign-in and recovery without sending credentials', async () => {
    const page = await gallery.page('desktop', { locale: 'it' });
    try {
      await page.goto(`${gallery.origin}/it/?embed=login-page&style=orchard`);
      const login = page.locator('main .keanu-login-page');
      await login.waitFor();
      assert.equal(await login.locator('.keanu-page-header h1').count(), 1);
      const prints = login.locator('.keanu-carousel[data-layout="poster"]');
      await prints.locator('img').waitFor();
      await prints.locator('button').last().click();
      await prints.locator('img[src$="lagoon.svg"]').waitFor();
      await prints.locator('img').evaluate((image) => image.decode());
      await page.evaluate(() => document.fonts.ready);
      const requests = [];
      page.on('request', (request) => {
        if (request.method() !== 'GET' || request.url() !== gallery.origin + '/it/landscape/lagoon.svg') requests.push(request.resourceType());
      });
      await login.getByRole('button', { name: italian.translations['gallery.pages.reset'] }).click();
      await login.locator('.keanu-notice').getByText(italian.translations['gallery.pages.recovery']).waitFor();
      assert.equal(await login.locator('.keanu-notice').count(), 1);
      await login.locator('input').first().fill('demo@example.test');
      await login.locator('input[type=password]').fill('sample');
      await login.locator('.keanu-button-primary').click();
      await page.locator('[data-gallery-return]').waitFor();
      assert.equal(await page.locator('.keanu-carousel img').getAttribute('src'), 'landscape/lagoon.svg');
      await page.locator('[data-gallery-return]').click();
      assert.equal(await login.locator('input[type=password]').inputValue(), '');
      assert.deepEqual(requests, []);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('every courtesy state has an exit and the preview can return to the same state', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 } });
    try {
      await page.goto(`${gallery.origin}/it/?embed=courtesy-page&status=503&style=lucid`);
      const chooser = page.locator('[data-gallery-status]');
      const title = page.locator('.keanu-courtesy-page h1');
      assert.equal(await title.innerText(), italian.translations['gallery.pages.heading503']);
      assert.equal(await chooser.count(), 0);
      await page.goto(`${gallery.origin}/it/?embed=courtesy-page&style=lucid`);
      assert.equal(await chooser.inputValue(), '404');
      assert.equal(await page.locator('.keanu-courtesy-page .keanu-carousel').count(), 1);
      for (const status of ['offline', '403', '404', '500', '503']) {
        await chooser.selectOption(status);
        const heading = italian.translations['gallery.pages.heading' + status];
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        await page.locator('.keanu-courtesy-page .keanu-button-primary').click();
        await page.locator('[data-gallery-return]').click();
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, status);
      }
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the example page fills its window, its scenes are drawn, its steps change by keyboard and it leads to the working screen', async () => {
    for (const [width, height] of [[1440, 900], [320, 640]]) {
      const page = await gallery.page({ viewport: { width, height } });
      try {
        await page.goto(`${gallery.origin}/en/?embed=scene`);
        const scenes = page.locator('.keanu-story .keanu-scene');
        await scenes.first().waitFor();
        assert.equal(await scenes.count(), 3);
        const opening = await scenes.first().boundingBox();
        assert.deepEqual([opening.x, opening.width], [0, width]);
        assert.equal(await page.locator('h1').count(), 1);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const steps = page.locator('.keanu-steps [role=tab]');
        await steps.first().focus();
        await page.keyboard.press('ArrowDown');
        await page.locator('.keanu-steps [role=tab]:nth-child(2)[aria-selected=true]').waitFor();
        await page.locator('.keanu-steps-panel').getByText('Puts in order', { exact: true }).waitFor();
        await page.locator('.keanu-scene .keanu-button-primary').first().click();
        const screen = page.locator('.keanu-scene[data-layout=screen]');
        await screen.locator('.keanu-workspace-body .keanu-page-header').waitFor();
        assert.equal((await screen.boundingBox()).width, width);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert.deepEqual(page.errors, []);
      } finally {
        await page.context().close();
      }
    }
  });

  test('the light words of a scene read on the light itself, measured in the pixels behind them', async () => {
    for (const [layout, width] of [['opening', 1440], ['opening', 320], ['closing', 1440], ['closing', 320], ['screen', 1440], ['screen', 320]]) {
      for (const brand of ['default', 'harbor', 'meadow']) {
        const page = await gallery.page({ viewport: { width, height: 800 } });
        try {
          await page.goto(`${gallery.origin}/en/?embed=scene&sceneLayout=${layout}&brand=${brand}`);
          await page.locator('.keanu-scene-light[data-drawn]').first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          // The words, where they stand and how large they are; then the same picture without them.
          const words = await page.evaluate(() => [...document.querySelectorAll('.keanu-scene:first-of-type :is(.keanu-headline-title, .keanu-headline-quiet, .keanu-headline-lead, .keanu-button, .keanu-sidebar-item)')]
            .filter((element) => !element.closest('.keanu-card, .keanu-workspace-body'))
            .map((element) => {
              const { x, y, width: w, height: h } = element.getBoundingClientRect();
              const style = getComputedStyle(element);
              return { text: element.textContent.trim(), x, y, w, h, colour: style.color, large: parseFloat(style.fontSize) >= 24 };
            }).filter((word) => word.w > 0 && word.y >= 0 && word.y + word.h <= innerHeight));
          assert.ok(words.length > 0, layout);
          await page.evaluate(() => {
            for (const element of document.querySelectorAll('.keanu-scene *')) {
              element.style.setProperty('transition', 'none');
              element.style.setProperty('color', 'transparent', 'important');
              if (element.matches('.keanu-icon, .keanu-sidebar-count')) element.style.setProperty('visibility', 'hidden');
            }
          });
          const picture = (await page.screenshot({ scale: 'css' })).toString('base64');
          const ratios = await page.evaluate(async ({ picture: data, words: list }) => {
            const image = document.createElement('img');
            image.src = `data:image/png;base64,${data}`;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            context.drawImage(image, 0, 0);
            const probe = document.createElement('canvas').getContext('2d');
            const rgb = (colour) => { probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1); return probe.getImageData(0, 0, 1, 1).data; };
            const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
            return list.map((word) => {
              const ink = light(rgb(word.colour));
              // The rounded corners of a control show what is outside it.
              const inset = Math.min(word.h / 3, 14);
              const { data: pixels } = context.getImageData(word.x + inset, word.y + inset / 2, Math.max(1, word.w - 2 * inset), Math.max(1, word.h - inset));
              let worst = 21;
              for (let i = 0; i < pixels.length; i += 4) {
                const ground = light([pixels[i], pixels[i + 1], pixels[i + 2]]);
                worst = Math.min(worst, (Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05));
              }
              return { text: word.text, ratio: worst, least: word.large ? 3 : 4.5 };
            });
          }, { picture, words });
          assert.deepEqual(ratios.filter(({ ratio, least }) => ratio < least), [], `${layout} ${width} ${brand}`);
        } finally {
          await page.context().close();
        }
      }
    }
  });

  test('carousel layouts advance through original local artwork', async () => {
    const page = await gallery.page('desktop');
    try {
      for (const layout of ['feature', 'compact', 'poster']) {
        await page.goto(`${gallery.origin}/en/?embed=carousel&pageLayout=${layout}&style=ink`);
        const carousel = page.locator(`.keanu-carousel[data-layout="${layout}"]`);
        await page.getByText('Ridge', { exact: true }).waitFor();
        await carousel.locator('button').first().focus();
        await page.keyboard.press('ArrowRight');
        await page.getByText('Lagoon', { exact: true }).waitFor();
        await carousel.locator('img').first().evaluate((image) => image.decode());
      }
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('optional content starts on consent, stops on withdrawal and stays off after reload', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 }, locale: 'it' });
    try {
      await page.goto(`${gallery.origin}/it/?embed=consent&style=paper`);
      const choose = (key) => page.getByRole('button', { name: italian.translations['gallery.pages.' + key], exact: true }).click();
      const media = page.locator('[data-gallery-media]');
      await page.locator('.keanu-consent').waitFor();
      assert.equal(await media.count(), 0);
      await choose('accept');
      await media.waitFor();
      await choose('next');
      const counted = page.getByText(italian.translations['gallery.pages.count'] + ' · 1', { exact: true });
      await counted.waitFor();
      await choose('manage');
      await choose('reject');
      await media.waitFor({ state: 'detached' });
      await counted.waitFor({ state: 'detached' });
      await page.reload();
      await page.locator('.keanu-consent').waitFor();
      assert.equal(await media.count(), 0);
      assert.equal(await page.evaluate(() => document.cookie), '');
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the card keeps its content while changing surface and padding', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 }, locale: 'it' });
    try {
      for (const [surface, padding] of [['panel', 'standard'], ['raised', 'standard'], ['glass', 'none']]) {
        await page.goto(`${gallery.origin}/it/?embed=card&surface=${surface}&padding=${padding}`);
        const card = page.locator(`main .keanu-card[data-surface="${surface}"][data-padding="${padding}"]`);
        await card.waitFor();
        assert.equal(await card.locator('strong').innerText(), italian.translations['gallery.card.name']);
        assert.equal(await card.locator('span').innerText(), italian.translations['gallery.card.detail']);
        assert.equal(await card.evaluate((element) => getComputedStyle(element).paddingInlineStart === '0px'), padding === 'none');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      }
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the Italian example takes the look, density and disabled state from its address', async () => {
    const page = await gallery.page('desktop', { locale: 'it' });
    try {
      await page.goto(`${gallery.origin}/it/?embed=button&brand=harbor&theme=dark&style=haze&density=compact&disabled=true`);
      const button = page.locator('main button').first();
      await button.waitFor();
      assert.equal(await button.innerText(), italian.translations['gallery.playground.text.newProject']);
      assert.ok(await button.isDisabled());
      assert.equal(await button.getAttribute('data-keanu-density'), 'compact');
      assert.equal(await page.locator('html[data-keanu-theme=dark][data-keanu-brand=harbor][data-keanu-style=haze]').count(), 1);
      await page.goto(`${gallery.origin}/it/?embed=segmented-control`);
      const radio = page.getByRole('radio').first();
      await radio.check();
      assert.ok(await radio.isChecked());
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('project actions, filters, retry and table selection work inside the example', async () => {
    const page = await gallery.page('desktop');
    try {
      for (const name of ['button', 'page-header', 'empty-state']) {
        await page.goto(`${gallery.origin}/en/?embed=${name}`);
        await page.locator('main .keanu-button-primary').click();
        await page.locator('main .keanu-input').waitFor();
        if (name === 'page-header') {
          await page.locator('main button').first().click();
          await page.locator('main select').waitFor();
        }
      }
      await page.goto(`${gallery.origin}/en/?embed=notice`);
      await page.locator('main .keanu-notice button').first().click();
      await page.locator('main .keanu-notice').waitFor({ state: 'hidden' });
      await page.goto(`${gallery.origin}/en/?embed=table`);
      await page.getByRole('checkbox').first().check();
      await page.locator('.keanu-table-selection').waitFor();
      await page.locator('.keanu-table-clear').click();
      await page.locator('.keanu-table-selection').waitFor({ state: 'hidden' });
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the assistant switches layout and accepts a local message', async () => {
    const page = await gallery.page('desktop');
    try {
      for (const layout of ['chat', 'inline', 'workbench']) {
        await page.goto(`${gallery.origin}/en/?embed=assistant&layout=${layout}`);
        const panel = page.locator(`.keanu-assistant[data-layout="${layout}"]`);
        await panel.locator('.keanu-assistant-source').click();
        await panel.getByText('PRJ-1040', { exact: false }).waitFor();
        await panel.locator('.keanu-assistant-approval .keanu-button-primary').click();
        await panel.locator('.keanu-assistant-approval').waitFor({ state: 'hidden' });
        await panel.getByRole('textbox').fill('Review the draft');
        await panel.getByRole('textbox').press('Enter');
        await panel.getByText('Review the draft', { exact: true }).waitFor();
      }
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the page header creates and filters projects without reloading the frame', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 } });
    try {
      await page.goto(`${gallery.origin}/en/?embed=page-header&style=ink&stacked=true`);
      const header = page.locator('.keanu-page-header[data-layout=stacked]');
      await header.locator('.keanu-button-primary').click();
      const field = page.locator('main form input');
      await field.fill('West Pier');
      await field.press('Enter');
      const project = page.getByText('West Pier', { exact: true });
      await project.waitFor();
      assert.equal(await header.locator('.keanu-button-primary').evaluate((button) => button === document.activeElement), true);
      await header.locator('button').first().click();
      await page.locator('main select').selectOption('positive');
      await project.waitFor({ state: 'hidden' });
      await page.locator('main select').selectOption('neutral');
      await project.waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('a narrow workspace opens on content, supports keyboard navigation and keeps its selection on a wide screen', async () => {
    const page = await gallery.page({ viewport: { width: 320, height: 640 } });
    try {
      for (const style of ['studio', 'tide']) {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto(`${gallery.origin}/en/?embed=sidebar&style=${style}`);
        const menu = page.locator('.keanu-workspace-menu');
        const trigger = menu.locator('summary');
        await page.locator('.keanu-workspace-body').waitFor();
        assert.equal(await trigger.isVisible(), true);
        assert.equal(await menu.locator('nav').isVisible(), false);
        assert.ok((await page.locator('.keanu-records li').first().boundingBox()).y < 400);
        await trigger.press('Enter');
        await menu.locator('a[href$="#calendar"]').press('Escape');
        assert.equal(await menu.locator('nav').isVisible(), false);
        assert.ok(await trigger.evaluate(node => document.activeElement === node));
        await trigger.press('Space');
        await menu.locator('a[href$="#calendar"]').press('Enter');
        const heading = page.getByRole('heading', { name: 'Calendar', level: 1 });
        await heading.waitFor();
        assert.ok(await heading.evaluate(node => document.activeElement === node));
        assert.equal(await menu.locator('nav').isVisible(), false);
        await page.setViewportSize({ width: 1100, height: 780 });
        await menu.locator('a[aria-current=page][href$="#calendar"]').waitFor();
        assert.equal(await trigger.isVisible(), false);
        assert.ok((await menu.boundingBox()).x < (await heading.boundingBox()).x);
        assert.deepEqual(page.errors, []);
      }
    } finally {
      await page.context().close();
    }
  });

  test('expressive keeps every row on the same raised surface regardless of status', async () => {
    const page = await gallery.page('desktop');
    try {
      await page.goto(`${gallery.origin}/en/?embed=sidebar&style=expressive`);
      const rows = page.locator('.keanu-records > li');
      await rows.first().waitFor();
      // Compare rendered colours, independent of how the browser serialises color-mix().
      const fills = await rows.evaluateAll(items => {
        const context = document.createElement('canvas').getContext('2d');
        return items.map(item => {
          context.clearRect(0, 0, 1, 1);
          context.fillStyle = getComputedStyle(item).backgroundColor;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data];
        });
      });
      assert.ok(fills.length > 1);
      assert.equal(fills[0][3], 255);
      for (const fill of fills) assert.deepEqual(fill, fills[0]);
    } finally {
      await page.context().close();
    }
  });

  test('the Mac workspace joins both panes on desktop and stacks them on a phone', async () => {
    const page = await gallery.page('desktop');
    try {
      await page.goto(`${gallery.origin}/en/?embed=sidebar&style=mac`);
      const workspace = page.locator('.keanu-workspace');
      const sidebar = workspace.locator('.keanu-sidebar');
      const pane = workspace.locator('.keanu-workspace-body');
      await pane.locator('.keanu-page-header').waitFor();
      const bounds = await sidebar.boundingBox();
      const content = await pane.boundingBox();
      assert.equal(bounds.x + bounds.width, content.x);
      assert.equal(bounds.y, content.y);
      const current = sidebar.locator('[aria-current=page]');
      assert.equal(await current.evaluate(link => getComputedStyle(link).backgroundColor),
        await sidebar.locator('a:not([aria-current]) .keanu-icon').first().evaluate(icon => getComputedStyle(icon).color));
      await page.setViewportSize({ width: 320, height: 640 });
      assert.equal((await sidebar.boundingBox()).width, (await pane.boundingBox()).width);
      assert.ok((await sidebar.boundingBox()).y < (await pane.boundingBox()).y);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });

  test('the sidebar navigates with its labels or as a rail and always shows labels on a phone', async () => {
    const page = await gallery.page('desktop');
    try {
      await page.goto(`${gallery.origin}/en/?embed=sidebar&style=lucid`);
      const sidebar = page.locator('.keanu-sidebar');
      const toggle = sidebar.locator('.keanu-sidebar-toggle');
      await toggle.click();
      await page.locator('.keanu-sidebar[data-collapsed]').waitFor();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
      await sidebar.locator('a[href$="#calendar"]').press('Enter');
      const heading = page.getByRole('heading', { name: 'Calendar', level: 1 });
      await heading.waitFor();
      assert.equal(await heading.evaluate((title) => title === document.activeElement), true);
      assert.equal(await sidebar.locator('[aria-current=page]').count(), 1);
      await page.setViewportSize({ width: 320, height: 640 });
      await toggle.waitFor({ state: 'hidden' });
      await sidebar.locator('a[href$="#projects"]').click();
      await page.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  });
}
