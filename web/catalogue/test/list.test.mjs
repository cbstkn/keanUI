import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');

async function openList(t, hash) {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  await context.route('**/*', route => {
    const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
    return route.fulfill({ path: fileURLToPath(new URL('../dist/' + file, import.meta.url)) });
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText(text) { window.copied = text; } } });
  });
  await page.goto('https://catalogue.test/' + hash);
  assert.equal(await page.locator('main').getAttribute('data-view'), 'list');
  return page;
}

test('a second tab appends without losing duplicated roles and updates the first tab', async t => {
  const first = await openList(t, '#list');
  await first.locator('[data-task="chat"]').click();
  const second = await first.context().newPage();
  second.setDefaultTimeout(4000);
  await second.goto('https://catalogue.test/#button?mode=code');
  await first.locator('[data-duplicate]').click();
  await first.locator('[data-list-row] input').nth(1).fill('Support');
  await second.locator('[data-add="button"]').click();
  const saved = await second.evaluate(() => JSON.parse(window.localStorage.getItem('catalogue.list')));
  assert.deepEqual(saved.map(item => item.id), ['assistant', 'assistant', 'button']);
  assert.equal(saved[1].role, 'Support');
  await first.locator('[data-list-row="button"]').waitFor();
  assert.equal(await first.locator('#list-count').textContent(), '3');
  await second.locator('main .open-list').click();
  await second.locator('[data-list-row] input').nth(1).fill('Feedback');
  await first.waitForFunction(() => document.querySelectorAll('[data-list-row] input')[1]?.value === 'Feedback');
  await second.evaluate(() => window.localStorage.removeItem('catalogue.list'));
  await first.locator('[data-task="chat"]').waitFor();
  assert.equal(await first.locator('#list-count').textContent(), '0');
});

test('removing a row in another tab keeps focus on the same field occurrence', async t => {
  const first = await openList(t, '#list');
  await first.locator('[data-task=contact]').click();
  await first.locator('[data-duplicate]').first().click();
  const fields = first.locator('[data-list-row=field] input');
  await fields.first().fill('Email');
  await fields.last().fill('Message');
  const second = await first.context().newPage();
  await second.goto(first.url());
  await second.locator('[data-remove]').first().click();
  await first.waitForFunction(() => document.querySelectorAll('[data-list-row]').length === 4);
  assert.equal(await first.evaluate(() => document.activeElement.value), 'Message');
  assert.equal(await first.locator('[data-current] input').inputValue(), 'Message');
});

test('append reads storage even before a storage event and keeps a failed write in memory', async t => {
  const page = await openList(t, '#list');
  const results = await page.evaluate(async () => {
    const { addToList, listCount } = await import('./list.mjs');
    window.localStorage.setItem('catalogue.list', JSON.stringify([{id: 'field', role: 'Email'}]));
    addToList('button', {});
    const initial = JSON.parse(window.localStorage.getItem('catalogue.list'));
    window.Storage.prototype.setItem = () => { throw new Error('full'); };
    addToList('notice', {});
    addToList('choice', {});
    return [initial.map(item => item.id), initial[0].role, listCount()];
  });
  assert.deepEqual(results, [['field', 'button'], 'Email', 4]);
});

test('HTML details and list keep the selected technology and disabled variant in both directions', async t => {
  const page = await openList(t, '#list');
  await page.goto('https://catalogue.test/#button?mode=html&disabled=true&framework=react');
  await page.locator('[data-add="button"]').click();
  await page.locator('main .open-list').click();
  const target = page.locator('#list-framework');
  assert.equal(await target.inputValue(), 'html');
  assert.match(await page.locator('#list-output').textContent(), /<keanu-web-button\b[^>]*disabled/);
  const link = page.locator('[data-list-row="button"] a');
  await target.selectOption('react');
  assert.doesNotMatch(await link.getAttribute('href'), /mode=html/);
  await target.selectOption('html');
  await link.click();
  await page.waitForURL(/mode=html/);
  assert.match(await page.locator('pre').textContent(), /<keanu-web-button\b[^>]*disabled/);
  await page.locator('main .open-list').click();
  assert.equal(await target.inputValue(), 'html');
});

test('HTML contact explains the built-in field error consistently in the list and both prompts', async t => {
  const page = await openList(t, '#list');
  await page.locator('[data-task="contact"]').click();
  for (const [lang, pattern] of [['it', /incluso nel campo/i], ['en', /included in the field/i]]) {
    await page.goto('https://catalogue.test/#list?lang=' + lang);
    await page.locator('#list-framework').selectOption('html');
    const row = page.locator('[data-list-row="field-error"]');
    const explanation = await row.locator('.list-gap').textContent();
    assert.match(explanation, pattern);
    await row.locator('[data-show]').click();
    const hint = await page.locator('.list-panel .list-gap').textContent();
    for (const usage of ['new', 'refactor']) {
      await page.locator('#list-use').selectOption(usage);
      await page.locator('#list-copy').click();
      const prompt = await page.evaluate(() => window.copied);
      assert.doesNotMatch(prompt, /No HTML adapter|Senza adattatore HTML|aria-describedby|aria-invalid|keanu-web-field-error/i);
      assert.ok(prompt.includes(explanation));
    }
    assert.equal(hint, explanation);
  }
});

test('list preserves distinct roles, variant links and HTML gaps across reload and copy', async t => {
  const page = await openList(t, '#list?lang=en&framework=react&theme=dark');
  await page.evaluate(async () => {
    const { addToList } = await import('./list.mjs');
    window.localStorage.setItem('catalogue.saved', '["card"]');
    addToList('field', { style: 'quiet', theme: 'dark', density: 'compact' });
    addToList('assistant', { style: 'ai-native', layout: 'sidecar', theme: 'dark' });
  });
  await page.reload();
  const rows = page.locator('[data-list-row]');
  assert.equal(await rows.count(), 2);
  await rows.first().getByRole('textbox').fill('Email');
  await rows.first().locator('[data-duplicate]').press('Enter');
  await rows.nth(1).getByRole('textbox').fill('Message');
  await page.reload();
  assert.equal(await rows.count(), 3);
  assert.equal(await rows.first().getByRole('textbox').inputValue(), 'Email');
  assert.equal(await rows.nth(1).getByRole('textbox').inputValue(), 'Message');
  assert.match(await page.getByRole('link', {name:'Setup', exact:true}).last().getAttribute('href'), /density=compact/);
  assert.match(await rows.last().locator('a').getAttribute('href'), /layout=sidecar/);
  await rows.last().locator('[data-show]').click();
  assert.match(await page.locator('#list-output').textContent(), /layout="sidecar"/);
  assert.match(await page.locator('.list-panel a').first().getAttribute('href'), /style=ai-native/);
  await page.locator('#list-framework').selectOption('html');
  assert.equal(await rows.count(), 3);
  assert.match(await page.locator('#list-coverage').textContent(), /2.*3/);
  assert.match(await rows.last().textContent(), /HTML/);
  assert.equal(await page.locator('#list-copy').count(), 0);
  await rows.first().locator('[data-show]').click();
  await page.locator('#list-copy').click();
  assert.match(await page.evaluate(() => window.copied), /<keanu-web-field/);
  await page.locator('#list-use').selectOption('refactor');
  await page.locator('#list-copy').click();
  const prompt = await page.evaluate(() => window.copied);
  for (const word of ['keanu-refactor', 'Email', 'Message', 'assistant', 'sidecar']) assert.ok(prompt.includes(word), word);
  assert.doesNotMatch(prompt, /keanu-web-assistant/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
  await page.locator('#list-framework').selectOption('react');
  await rows.nth(1).locator('[data-remove]').press('Enter');
  assert.equal(await rows.count(), 2);
  assert.equal(await rows.first().getByRole('textbox').inputValue(), 'Email');
  assert.equal(await page.evaluate(() => window.localStorage.getItem('catalogue.saved')), '["card"]');
});

test('with storage blocked the list remains editable and reports session-only retention', async t => {
  const page = await openList(t, '#list?lang=en');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });
  });
  await page.reload();
  await page.locator('[data-task="chat"]').click();
  const role = page.getByRole('textbox', {name:/Role/});
  await role.fill('Support');
  assert.match(await page.locator('.list-note').textContent(), /this tab only/);
  await page.locator('#list-framework').selectOption('react');
  await page.waitForURL(/framework=react/);
  assert.equal(await role.inputValue(), 'Support');
  await page.locator('[data-remove]').click();
  assert.ok(await page.locator('[data-task="chat"]').isVisible());
  assert.equal(await page.evaluate(() => document.activeElement.localName), 'summary');
});

test('stale saved variants cannot break a valid list or change the copied markup', async t => {
  const page = await openList(t, '#list?lang=en');
  await page.evaluate(() => window.localStorage.setItem('catalogue.list', JSON.stringify([
    {id: 'missing'}, {id: 'courtesy-page', options: {status: 'gone'}},
    {id: 'assistant', options: {layout: 'obsolete'}, role: '"><img src=x>'},
  ])));
  await page.reload();
  const rows = page.locator('[data-list-row]');
  assert.equal(await rows.count(), 2);
  assert.match(await page.locator('#list-output').textContent(), /404/);
  await rows.last().locator('[data-show]').click();
  assert.match(await page.locator('#list-output').textContent(), /layout="chat"/);
  assert.equal(await page.locator('main img').count(), 0);
});

test('a task creates editable rows, new-page instructions and a safe manual copy fallback', async t => {
  const page = await openList(t, '#list');
  await page.locator('[data-task="contact"]').click();
  const rows = page.locator('[data-list-row]');
  assert.ok(await rows.count() >= 3);
  const role = 'Email "><img src=x>';
  await rows.first().getByRole('textbox').fill(role);
  await page.locator('#list-use').selectOption('new');
  assert.equal(await page.locator('main img').count(), 0);
  assert.match(await page.locator('#list-output').textContent(), /keanu-ui/);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
  await page.locator('#list-copy').click();
  assert.equal(await page.evaluate(() => window.getSelection().toString()), await page.locator('#list-output').textContent());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
});

test('the Angular list copies the configured template and the matching component separately', async t => {
  const page = await openList(t, '#list?framework=angular&lang=en');
  await page.evaluate(async () => {
    const { addToList } = await import('./list.mjs');
    addToList('button', {disabled: 'true'});
  });
  await page.reload();
  for (const [lang, verb] of [['en', 'Copy'], ['it', 'Copia']]) {
    await page.goto('https://catalogue.test/#list?framework=angular&lang=' + lang);
    const copyFile = async name => {
      const button = page.getByRole('button', { name: verb + ' ' + name });
      assert.equal(await button.count(), 1);
      await button.press('Enter');
      return page.evaluate(() => window.copied);
    };
    const html = await copyFile('example.html');
    assert.match(html, /<button [^>]*disabled[^>]*kButton[^>]*variant="primary"/);
    assert.doesNotMatch(html, /@Component|keanu-web-/);
    const ts = await copyFile('example.ts');
    assert.match(ts, /templateUrl: '\.\/example\.html'/);
    assert.match(ts, /imports: \[KeanuButton\]/);
    assert.doesNotMatch(ts, /<button/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
  }
  await page.locator('#list-use').selectOption('new');
  await page.locator('#list-copy').click();
  const prompt = await page.evaluate(() => window.copied);
  assert.match(prompt, /kButton/);
  assert.match(prompt, /adapters\.angular\.files/);
  assert.doesNotMatch(prompt, /kTable/);
});
