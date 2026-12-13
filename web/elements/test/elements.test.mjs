import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../guards/package.json', import.meta.url));
const italian = JSON.parse(readFileSync(new URL('../../core/ui-core/i18n/messages.it.json', import.meta.url))).translations;
const { chromium } = require('playwright');
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const errors = [];
let server, browser, page, url;

before(async () => {
  readFileSync(dist + 'elements.mjs');
  server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: dist + '..', stdio: ['ignore', 'pipe', 'ignore'],
  });
  const [line] = await once(server.stdout, 'data');
  url = 'http://127.0.0.1:' + /port (\d+)/.exec(line.toString())[1] + '/dist/';
  browser = await chromium.launch();
  page = await browser.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
});
after(async () => {
  await browser?.close();
  server?.kill();
  assert.deepEqual(errors, []);
});

test('native form validation, submission, reset and keyboard on the standalone page', async () => {
  await page.goto(url + '?lang=en');
  const field = page.getByRole('textbox', { name: 'Email' });
  await page.getByRole('button', { name: 'Save' }).click();
  assert.equal(await field.getAttribute('aria-invalid'), 'true');
  assert.match(await field.getAttribute('aria-describedby'), /error/);
  assert.equal(await field.evaluate(e => e === document.activeElement), true);
  await field.fill('demo@example.invalid');
  assert.equal(await field.getAttribute('aria-invalid'), null);
  const daily = page.getByRole('radio', { name: 'Daily' });
  await daily.press('ArrowRight');
  const toggle = page.getByRole('switch');
  await toggle.press('Space');
  await page.getByRole('button', { name: 'Save' }).click();
  assert.equal(await page.locator('keanu-web-notice').innerText(), 'Preferences saved for this demo.');
  const values = () => page.locator('form').evaluate(form => Object.fromEntries(new window.FormData(form)));
  assert.equal((await values()).email, 'demo@example.invalid');
  assert.equal((await values()).frequency, 'weekly');
  assert.equal((await values()).digest, undefined);
  await page.getByRole('button', { name: 'Reset' }).click();
  assert.equal(await field.inputValue(), '');
  assert.equal(await field.getAttribute('aria-invalid'), null);
  assert.equal((await values()).frequency, 'daily');
  assert.equal(await toggle.isChecked(), true);
});

test('nested controls, generated controls, form reassociation and text-only errors', async () => {
  await page.goto(url);
  const result = await page.evaluate(async () => {
    const { defineElements } = await import('./elements.mjs');
    defineElements();
    const form = document.createElement('form');
    form.innerHTML = '<keanu-web-field required label="Subject" name="topic" value="Initial"></keanu-web-field>' +
      '<keanu-web-field label="Note"><textarea name="note">Hi</textarea></keanu-web-field>' +
      '<keanu-web-field label="Language"><select name="lang"><option>it</option></select></keanu-web-field>' +
      '<keanu-web-choice label="Read" name="read" checked></keanu-web-choice>';
    document.body.append(form);
    const field = form.firstElementChild;
    field.setAttribute('label', '<img src=x>');
    field.setCustomValidity('Check <script>user input</script>');
    form.checkValidity();
    const invalid = field.control.validationMessage;
    const unsafe = field.querySelectorAll('img,script').length;
    field.setCustomValidity('');
    field.value = 'Changed';
    field.focus();
    const focused = field.control === document.activeElement;
    const data = Object.fromEntries(new window.FormData(form));
    field.disabled = true;
    const omitted = !new window.FormData(form).has('topic');
    field.disabled = false;
    const second = document.createElement('form');
    document.body.append(second);
    second.append(field);
    field.value = '';
    second.checkValidity();
    form.reset();
    await Promise.resolve();
    const error = field.control.getAttribute('aria-invalid');
    second.reset();
    await Promise.resolve();
    return { data, focused, unsafe, invalid, omitted, error, reset: field.value, count: field.children.length,
      valid: field.control.getAttribute('aria-invalid') };
  });
  assert.deepEqual(result, { data: { topic: 'Changed', note: 'Hi', lang: 'it', read: 'on' }, focused: true, unsafe: 0,
    invalid: 'Check <script>user input</script>', omitted: true, error: 'true', reset: 'Initial', count: 4, valid: null });
});

test('choosing a radio clears stale group feedback and reset hides errors again', async () => {
  await page.goto(url + '?lang=en');
  await page.evaluate(() => {
    const form = document.createElement('form');
    form.id = 'delivery';
    form.innerHTML = `
      <p id="delivery-hint">Choose one method.</p>
      <keanu-web-choice label="Post" required error="Choose a method">
        <input type="radio" name="method" value="post" aria-describedby="delivery-hint">
      </keanu-web-choice>
      <keanu-web-choice label="Pickup" type="radio" name="method" value="pickup" required></keanu-web-choice>`;
    document.body.append(form);
    form.checkValidity();
  });
  const form = page.locator('#delivery');
  const post = form.getByRole('radio', { name: 'Post' });
  const pickup = form.getByRole('radio', { name: 'Pickup' });
  const errors = form.locator('.keanu-field-error:visible');
  assert.equal(await errors.first().innerText(), 'Choose a method');
  assert.match(await post.getAttribute('aria-describedby'), /^delivery-hint .+-error$/);
  await pickup.press('Space');
  assert.equal(await form.evaluate(el => el.checkValidity()), true);
  assert.equal(await errors.count(), 0);
  assert.equal(await post.getAttribute('aria-invalid'), null);
  assert.equal(await post.getAttribute('aria-describedby'), 'delivery-hint');
  await form.evaluate(el => el.reset());
  assert.equal(await pickup.isChecked(), false);
  assert.equal(await errors.count(), 0);
  assert.equal(await form.evaluate(el => el.checkValidity()), false);
  assert.equal(await post.getAttribute('aria-invalid'), 'true');
  const choice = form.locator('keanu-web-choice').last();
  await choice.evaluate(el => { el.checked = true; });
  assert.equal(await errors.count(), 0);
  assert.equal(await post.getAttribute('aria-describedby'), 'delivery-hint');
  await choice.evaluate(el => { el.checked = false; });
  assert.equal(await post.getAttribute('aria-invalid'), 'true');
  await form.evaluate(el => el.reset());
  assert.equal(await errors.count(), 0);
  assert.equal(await post.getAttribute('aria-describedby'), 'delivery-hint');
});

test('table sort, paging, focus, row updates and reconnect use the shared store', async () => {
  await page.goto(url + '?lang=en');
  await page.setViewportSize({ width: 1200, height: 900 });
  const table = page.locator('keanu-web-table');
  const sort = table.getByRole('button', { name: 'Project', exact: true });
  await sort.press('Enter');
  assert.equal(await sort.evaluate(e => e === document.activeElement), true);
  assert.equal(await table.locator('th[aria-sort]').getAttribute('aria-sort'), 'ascending');
  await table.getByRole('button', { name: 'Next page' }).click();
  assert.equal(await table.evaluate(e => e.store.get().page), 1);
  await table.evaluate(e => {
    e.parentNode.append(e);
    e.store.setRows([{name:'<img src=x>', tasks:20}]);
  });
  assert.equal(await table.locator('tbody tr').count(), 1);
  assert.equal(await table.locator('tbody img').count(), 0);
  assert.equal(await table.evaluate(e => e.store.get().page), 0);
  assert.equal(await table.getByRole('button', { name: 'Next page' }).isVisible(), false);
  await table.evaluate(e => e.store.setRows([]));
  await table.getByText('Nothing here yet').waitFor();
});

test('localized styles and accessibility at 320px with no framework or external requests', async () => {
  await page.setViewportSize({ width: 320, height: 840 });
  await page.goto(url + '?lang=it&style=quiet');
  const html = page.locator('html');
  assert.equal(await html.getAttribute('lang'), 'it');
  assert.equal(await html.getAttribute('data-keanu-style'), 'quiet');
  const styles = page.getByRole('combobox');
  assert.equal(await styles.locator('option').count(), 18);
  for (const style of ['mac','tide','studio','expressive','fluent','linear','spatial','editorial','ai-native']) {
    await styles.selectOption(style);
    assert.equal(await html.getAttribute('data-keanu-style'), style);
  }
  for (const style of await styles.locator('option').evaluateAll(options => options.map(o => o.value))) {
    await styles.selectOption(style);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, style);
    assert.ok((await page.locator('button[type=submit]').boundingBox()).height >= 44);
  }
  assert.equal(await styles.locator('option[value="ai-native"]').innerText(), 'AI-native');
  assert.equal(await styles.locator('option[value="editorial"]').innerText(), 'Editorial Luxury');
  await styles.selectOption('lucid');
  await page.locator('keanu-web-table .keanu-table-card').first().waitFor();
  await page.getByRole('button', { name: italian['keanu.pager.next'] }).click();
  await page.route(url + 'axe.js', route => route.fulfill({ path: require.resolve('axe-core/axe.min.js') }));
  await page.addScriptTag({ url: url + 'axe.js' });
  const violations = await page.evaluate(async () => (await window.axe.run(document)).violations
    .filter(v => ['serious','critical'].includes(v.impact)).map(v => [v.id,v.nodes.map(n => n.target)]));
  assert.deepEqual(violations, []);
  const resources = await page.evaluate(() => window.performance.getEntriesByType('resource').map(e => e.name));
  assert.ok(resources.every(name => name.startsWith(url) && !/(angular|react)/.test(name)), resources.join(', '));
});

test('search shares the core query, resets the page and announces empty results', async () => {
  await page.goto(url + '?lang=en');
  const table = page.locator('keanu-web-table');
  const search = page.getByRole('searchbox', { name: 'Search projects' });
  assert.equal(await search.count(), 1);
  await table.getByRole('button', { name: 'Next page' }).click();
  await search.fill('orION');
  assert.equal(await table.evaluate(e => e.store.get().page), 0);
  assert.equal(await table.evaluate(e => e.store.get().total), 1);
  assert.equal(await table.locator('tbody td').first().innerText(), 'Orion');
  await search.fill('zxy');
  await table.getByText('No results for these filters').waitFor();
  assert.equal(await search.evaluate(e => e === document.activeElement), true);
  await search.fill('');
  assert.equal(await table.evaluate(e => e.store.get().total), 8);
});

test('native disabled controls and preconnection property assignment work', async () => {
  await page.goto(url);
  const values = await page.evaluate(() => {
    const field = document.createElement('keanu-web-field');
    field.value = 'queued';
    field.setAttribute('label', 'Name');
    const chosen = document.createElement('keanu-web-switch');
    chosen.checked = true;
    chosen.setAttribute('label', 'Active');
    document.body.append(field, chosen);
    const supplied = document.createElement('keanu-web-field');
    supplied.innerHTML = '<input name="name" disabled>';
    document.body.append(supplied);
    supplied.disabled = false;
    return [field.control.value, chosen.control.checked, supplied.control.disabled];
  });
  assert.deepEqual(values, ['queued', true, false]);
});
