/**
 * The agent interface of `@keanui/agent-ui` in a real browser (checklist items 12, 15 and 24 of the agent-ui dossier):
 *
 * - the markdown security corpus, every attack drawn by `keanu-agent-markdown` under the default policy, whole and as
 *   it arrives, at 320 px: no request leaves the page for anything the answers name, nothing the answers hold runs,
 *   and no element or attribute is outside the allow-list a renderer may produce;
 * - the gallery draws every recording of the agent stream contract (the screen's states, which the other guards
 *   hold to the layout, accessibility and trees of every screen).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';

import { ALLOWED_ATTRIBUTES, ALLOWED_ELEMENTS, ATTACK_CORPUS } from '@keanui/agent-markdown/corpus';
import { settle, startGallery } from '@keanui/ui-guards';

import gallery, { RECORDINGS } from './gallery.config.mjs';

let served;
before(async () => {
  served = await startGallery(gallery);
});
after(async () => served?.close());

/** What the page asks the network for: only its own build, by the kinds a build is made of. */
const BUILD = new Set(['document', 'script', 'stylesheet', 'font']);

for (const streaming of [false, true]) {
  test(`the attack corpus${streaming ? ', as it arrives,' : ''} fetches nothing, runs nothing, and draws only allowed elements at 320 px`, async () => {
    const context = await served.browser.newContext({ viewport: { width: 320, height: 640 } });
    // Anything an attack would run calls one of these; none is called by the page itself.
    await context.addInitScript(() => {
      window.keanuRan = [];
      for (const name of ['alert', 'confirm', 'prompt', 'open', 'print']) {
        window[name] = (...args) => {
          window.keanuRan.push(`${name}(${args.join(',')})`);
        };
      }
    });
    const page = await context.newPage();
    const requests = [];
    const dialogs = [];
    page.on('request', (request) => requests.push({ url: request.url(), type: request.resourceType() }));
    page.on('dialog', async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });
    try {
      await page.goto(`${served.origin}/en/agent-ui?corpus=attacks${streaming ? '&streaming=on' : ''}`);
      await settle(page);
      const corpus = page.locator('[data-gallery=agent-corpus]');
      assert.equal(await corpus.locator(':scope > li').count(), ATTACK_CORPUS.length);
      assert.ok(ATTACK_CORPUS.length > 50);
      // Hover and focus every link, as a reader would, before looking at what happened.
      for (const link of await corpus.locator('a').all()) await link.hover({ trial: false }).catch(() => undefined);
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

      const origin = new URL(served.origin).origin;
      const outside = requests.filter((request) => new URL(request.url).origin !== origin || !BUILD.has(request.type));
      assert.deepEqual(outside, [], 'requests other than the gallery build');
      assert.deepEqual(dialogs, []);
      assert.deepEqual(await page.evaluate(() => window.keanuRan), []);

      const found = await corpus.evaluate(
        (root, [elements, attributes]) => {
          const foreign = [];
          for (const markdown of root.querySelectorAll('.keanu-agent-markdown')) {
            for (const element of markdown.querySelectorAll('*')) {
              const name = element.closest('[data-attack]')?.getAttribute('data-attack');
              if (!elements.includes(element.localName)) foreign.push(`${name}: <${element.localName}>`);
              for (const attribute of element.attributes) if (!attributes.includes(attribute.name)) foreign.push(`${name}: ${element.localName}[${attribute.name}]`);
              for (const attribute of ['src', 'srcset', 'action', 'formaction', 'poster', 'data', 'background']) {
                if (element.hasAttribute(attribute)) foreign.push(`${name}: ${element.localName}[${attribute}] under the default policy`);
              }
              const href = element.getAttribute('href');
              if (href !== null && !/^(https:|mailto:)/.test(href)) foreign.push(`${name}: href ${href}`);
            }
          }
          return foreign;
        },
        [ALLOWED_ELEMENTS, ALLOWED_ATTRIBUTES],
      );
      assert.deepEqual(found, []);
      assert.equal(await corpus.locator('img, iframe, object, embed, script, style, svg, math, form, input').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), 'the corpus scrolls sideways at 320 px');
    } finally {
      await context.close();
    }
  });
}

test('the gallery bundles every recording of the contract, and its screen draws each', async () => {
  const bundled = [...readFileSync(new URL('../src/screens/agent-ui/recordings.ts', import.meta.url), 'utf8').matchAll(/^ {2}'([a-z0-9-]+)': /gm)].map((match) => match[1]);
  assert.deepEqual(bundled, RECORDINGS);
  const page = await served.browser.newPage({ viewport: { width: 320, height: 640 } });
  try {
    for (const name of RECORDINGS) {
      await page.goto(`${served.origin}/en/agent-ui?recording=${name}`);
      await settle(page);
      const thread = page.locator('[data-gallery=agent-thread]');
      assert.equal(await thread.count(), 1, name);
      assert.ok((await thread.locator('keanu-agent-message, keanu-agent-approval').count()) > 0, `${name} draws nothing`);
    }
  } finally {
    await page.close();
  }
});
