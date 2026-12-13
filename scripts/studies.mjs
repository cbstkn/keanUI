import { once } from 'node:events';
import { mkdirSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const { chromium } = createRequire(new URL('../web/guards/package.json', import.meta.url))('playwright');
const source = new URL('../docs/research/2026-12/ui-2026/mockups/', import.meta.url);
const screens = new URL('../screens/', source);
mkdirSync(screens, { recursive: true });
const browser = await chromium.launch();
const server = serve(source);
try {
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const pages = readdirSync(source).filter(name => name.endsWith('.html'));
  for (const [device, width, height] of [['phone',390,844], ['desktop',1440,900]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    for (const file of pages) {
      const id = file.slice(0, -5);
      await page.goto(origin + '/' + file);
      const styles = await page.locator('link[href="lucid.css"]').count() ? ['quiet', 'lucid'] : ['quiet'];
      for (const style of styles) for (const theme of ['light', 'dark']) {
        await page.evaluate(async data => {
          Object.assign(document.documentElement.dataset, data);
          document.body.getBoundingClientRect();
          await document.fonts.ready;
        }, { style, theme });
        const name = id + (style === 'lucid' ? '-lucid' : '') + '-' + device + '-' + theme + '.png';
        await page.screenshot({ path: fileURLToPath(new URL(name, screens)), fullPage: true, animations: 'disabled' });
      }
    }
    await page.close();
  }
} finally {
  server.close();
  await browser.close();
}
