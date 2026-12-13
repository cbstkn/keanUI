import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(new URL('../../web/guards/package.json', import.meta.url))('playwright');
const cli = fileURLToPath(new URL('companion.mjs', import.meta.url));

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'design-review-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'review');
}

async function start(t, out, ...args) {
  const process = spawn('node', [cli, ...args, '--out', out, '--serve'], { stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => process.kill());
  const line = await Promise.race([
    once(process.stdout, 'data').then(([data]) => data.toString().split('\n')[0]),
    once(process, 'exit').then(() => assert.fail('review server failed')),
  ]);
  assert.match(line, /^http:\/\/127\.0\.0\.1:\d+\//);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 980 } });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  await page.goto(line);
  return page;
}

test('compare two running gallery assistants and record only explicit revision-bound feedback', async t => {
  const out = temp(t);
  const page = await start(t, out);
  const first = page.frameLocator('iframe').first();
  const second = page.frameLocator('iframe').last();
  await first.locator('html[data-keanu-style=lucid] main[data-example=assistant] textarea').waitFor();
  await second.locator('html[data-keanu-style=quiet] main[data-example=assistant]').waitFor();
  assert.ok(await page.locator('#save').isDisabled());
  await page.locator('#framework').selectOption('react');
  await first.locator('main[data-example=assistant] textarea').fill('Review');
  assert.match(await page.locator('iframe').first().getAttribute('src'), /examples\/react\//);
  await page.locator('#theme').selectOption('dark');
  await first.locator('html[data-keanu-theme=dark] main').waitFor();
  await page.locator('[name=pick]').nth(1).check();
  await page.locator('#notes').fill('Keep the second layout.');
  assert.throws(() => readFileSync(out + '.feedback.jsonl'));
  await page.locator('#save').click();
  await page.locator('#status:not(:empty)').waitFor();
  const result = JSON.parse(readFileSync(out + '.feedback.jsonl', 'utf8'));
  assert.equal(result.revision, 1);
  assert.equal(result.choice, 'B');
  assert.equal(result.notes, 'Keep the second layout.');
  assert.equal(result.theme, 'dark');
  assert.equal(result.framework, 'react');
  assert.equal(result.approved, undefined);
  const url = new URL('feedback', page.url());
  const send = origin => fetch(url, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({...result,revision:0}) });
  assert.equal((await send('https://other.invalid')).status, 403);
  assert.equal((await send(url.origin)).status, 400);
  assert.equal((await fetch(new URL('../review.feedback.jsonl', url))).status, 404);
  assert.deepEqual(JSON.parse(readFileSync(out + '.feedback.jsonl', 'utf8')), result);
});

test('one question can compare composed examples, safely render text, switch languages and export without the local server', async t => {
  const out = temp(t);
  const spec = { id: 'list', revision: 3, question: '<b>Which?</b>', options: [
    { title: 'Overview', style: 'ink', components: [{ id:'page-header', stacked:true }, { id:'kpi' }] },
    { title: 'Details', style: 'lucid', components: [{ id:'table' }] },
  ]};
  writeFileSync(out + '.json',JSON.stringify(spec));
  const page = await start(t, out, out + '.json');
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto(new URL('./', page.url()).href);
  await page.locator('#language').click();
  await page.locator('html[lang=en] iframe').nth(2).waitFor();
  assert.equal(await page.locator('h1').innerText(), spec.question);
  await page.frameLocator('iframe').nth(1).locator('.keanu-kpi-value').first().waitFor();
  assert.match(await page.locator('iframe').first().getAttribute('src'), /stacked=true/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),320);
  await page.locator('#notes').fill('Another option please.');
  const download = page.waitForEvent('download');
  await page.locator('#save').click();
  const feedback = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.equal(feedback.choice, null);
  assert.equal(feedback.revision, 3);
  assert.equal(feedback.id, 'list');
});

test('unknown component names and accidental overwrites are refused', t => {
  const out = temp(t);
  const spec = { id: 'list', revision: 1, question: 'Choose', options: [
    { title:'A', style:'ink', components:[{ id:'not-in-catalogue' }] },
    { title:'B', style:'ink', components:[{ id:'button' }] },
  ] };
  writeFileSync(out + '.json', JSON.stringify(spec));
  const run = (...args) => spawnSync('node', [cli,...args,'--out',out],{encoding:'utf8'});
  assert.match(run(out + '.json').stderr,/not-in-catalogue/);
  assert.equal(run().status,0);
  assert.notEqual(run().status,0);
});
