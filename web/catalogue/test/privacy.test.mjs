import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');
const dist = new URL('../dist/', import.meta.url);
const adapters = ['angular', 'react'];
const demos = adapters.flatMap(adapter => ['it', 'en'].map(lang => 'examples/' + adapter + '/' + lang + '/'));

test('all static entry points restrict requests and disclose no referrer, including directly opened examples', () => {
  for (const path of ['', 'desktop/', 'elements/', ...demos, 'privacy.html']) {
    const html = readFileSync(new URL(path.endsWith('.html') ? path : path + 'index.html', dist), 'utf8');
    assert.match(html, /name="referrer" content="no-referrer"/, path);
    const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
    assert.ok(policy, path);
    assert.ok(policy.includes("default-src 'self'") && policy.includes("form-action 'none'"), path);
    assert.doesNotMatch(policy, /https?:|unsafe-eval|script-src[^;]*unsafe-inline/);
    assert.doesNotMatch(html, /rel=["'](?:preconnect|dns-prefetch)["']/i);
  }
  const styles = readFileSync(new URL('fonts.css', dist), 'utf8');
  const fonts = [...styles.matchAll(/url\(([^)]+)\)/g)];
  assert.ok(fonts.length);
  for (const [,file] of fonts) assert.match(file, /^['"]?fonts\/[\w.-]+\.woff2['"]?$/);
});

test('the catalogue and both adapters have no unsolicited browser storage or external requests', async t => {
  const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: fileURLToPath(dist), stdio: ['ignore', 'pipe', 'ignore'],
  });
  t.after(() => server.kill());
  const [line] = await once(server.stdout, 'data');
  const origin = 'http://127.0.0.1:' + /port (\d+)/.exec(line.toString())[1];
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({serviceWorkers:'block', reducedMotion:'reduce'});
  const faults = [];
  const fonts = new Set();
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || request.method() !== 'GET') {
      faults.push([request.method(), request.resourceType(), url.origin]);
      return route.abort();
    }
    if (request.resourceType() === 'font') fonts.add(url.pathname);
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('websocket', socket => faults.push(['socket', new URL(socket.url()).origin]));
  page.on('pageerror', error => faults.push(error.message));
  // Several visible tiles revalidate the same local fonts, styles and gallery chunks.
  page.on('response', r => { if (!r.ok() && r.status() !== 304) faults.push([r.status(), new URL(r.url()).pathname]); });
  await page.addInitScript(() => {
    window.violations = [];
    document.addEventListener('securitypolicyviolation', event => window.violations.push(event.effectiveDirective));
  });
  async function check(path) {
    await page.evaluate(() => document.fonts.ready);
    for (const frame of page.frames()) {
      const storage = await frame.evaluate(async () => [
        ...Object.keys(window.localStorage), ...Object.keys(window.sessionStorage), ...(await window.indexedDB.databases()).map(db => db.name),
        ...await caches.keys(), ...window.violations,
      ]);
      assert.deepEqual(storage, [], path);
    }
    assert.deepEqual(await context.cookies(), [], path);
    assert.deepEqual(faults, [], path);
  }
  for (const path of ['', 'desktop/', 'elements/', 'privacy.html']) {
    await page.goto(origin + '/' + path);
    if (!path) {
      await page.locator('[data-sample=button] iframe').waitFor();
      for (const sample of await page.locator('[data-sample] iframe').all()) {
        await sample.contentFrame().locator('main[data-example]').waitFor();
      }
    }
    await check(path);
  }
  const { components } = JSON.parse(readFileSync(new URL('guide.json', dist), 'utf8'));
  const ids = Object.keys(components);
  assert.ok(ids.includes('login-page') && ids.includes('consent') && ids.includes('assistant'));
  for (const adapter of adapters) {
    for (const id of ids) {
      const path = '/examples/' + adapter + '/it/?embed=' + id + '&style=lucid';
      await page.goto(origin + path);
      await page.locator('main').waitFor();
      await check(path);
      if (id === 'login-page') {
        await page.locator('input[autocomplete=username]').fill('demo');
        await page.locator('input[type=password]').fill('synthetic-only');
        await page.locator('input[type=password]').press('Enter');
        await page.locator('[data-gallery-return]').waitFor();
        assert.equal(page.url(), origin + path);
        await check(path);
      }
    }
  }
  assert.ok(fonts.size > 0);
  t.diagnostic('First-party fonts: ' + [...fonts].sort().join(', '));
});
