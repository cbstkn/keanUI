import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { serve } from '../../../scripts/serve.mjs';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');
let server, browser, url;

before(async () => {
  server = serve(new URL('../dist/', import.meta.url));
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/#overview';
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function overview(t, query = '', viewport) {
  const page = await browser.newPage({viewport});
  t.after(() => page.close());
  await page.goto(url + query);
  await page.locator('#search').waitFor({state:'attached'});
  return page;
}

test('selectors and imports find their own component before examples that use it', async t => {
  const page = await overview(t);
  for (const [term,id] of [
    ['keanu-table','table'], ['KeanuTable','table'], ['[rowKey]','table'],
    ["import { KeanuTable } from '@keanui/ui'",'table'],
    ['KeanuCarousel','carousel'], ['PageHeader','page-header'], ['keanu-assistant','assistant'],
    ['button[keanuButton]','button'], ['button[keanuCommands]','command-palette'],
    ['<button type="button" keanuButton>Send</button>','button'],
    ['<keanu-web-segments label="Period"></keanu-web-segments>','segmented-control'],
    ['<Table rows={rows} rowKey={key} />','table'], ['<keanu-login-page />','login-page'],
    ['<label class="keanu-field"><input class="keanu-input" /></label>','field'],
  ]) {
    await page.locator('#search').fill(term);
    assert.equal(await page.locator('#results a').evaluateAll(links => links[0]?.dataset.id), id, term);
  }
});

test('a task in either language opens the intended example with Enter', async t => {
  const page = await overview(t, '?lang=en');
  for (const [term,id] of [
    ['accesso con password','login-page'], ['sign in with password','login-page'],
    ['modulo di contatto','field'], ['send a request','field'],
    ['salvare una preferenza','choice'], ['apply a setting immediately','switch'],
    ['cercare tra le righe','table'], ['sort rows','table'],
  ]) {
    await page.locator('#search').fill(term);
    await page.locator('#search').press('Enter');
    assert.equal(new URL(page.url()).hash.split('?')[0], '#' + id, term);
    await page.locator('main[data-view="' + id + '"]').waitFor();
  }
});

test('the task names used in the list find a matching control or integration', async t => {
  const page = await overview(t);
  for (const [term,href] of [
    ['Search a list','#table'], ['Confrontare offerte','#card'], ['Edit in a dialog','#dialog'],
    ['Leggere indicatori','#kpi'], ['Select extra services','#choice'], ['Attivare una preferenza','#switch'],
    ['Ask an assistant','#assistant'], ['Allegare un file','#setup?recipe=upload'],
  ]) {
    await page.locator('#search').fill(term);
    assert.equal(await page.locator('#results a').evaluateAll(links => links[0]?.hash), href, term);
  }
});

test('a pasted hook call selects its framework and still allows switching back', async t => {
  const page = await overview(t);
  await page.locator('#search').fill('useDataTable()');
  await page.locator('#search').press('Enter');
  await page.locator('main[data-view=setup] pre', {hasText:'useDataTable'}).waitFor();
  await page.locator('#bar [data-framework=angular]').click();
  await page.locator('main[data-view=setup] pre', {hasText:'injectDataTable'}).waitFor();
  assert.match(page.url(), /recipe=records/);
});

test('the general assistant integration precedes MCP for shared API names', async t => {
  const page = await overview(t);
  for (const [term,framework] of [['useAssistant','react'],['provideAssistant','angular'],['keanu-agent-assistant','angular']]) {
    await page.locator('#search').fill(term);
    const links = await page.locator('#results a').evaluateAll(items => items.map(item => item.hash));
    assert.match(links[0] ?? '', /recipe=agent/, term);
    assert.equal(links[0].includes('framework=react'), framework === 'react', term);
    assert.ok(links.some(link => link.includes('recipe=mcp')), term);
  }
});

test('the list has its own link and count, independent of favourites on a phone', async t => {
  for (const [lang,theme,label] of [['it','light','La mia lista'],['en','dark','My list']]) {
    const page = await overview(t, '?lang=' + lang + '&theme=' + theme, {width:320,height:740});
    await page.locator(`html[lang="${lang}"][data-theme="${theme}"] #menu[aria-expanded=false]`).waitFor();
    await page.keyboard.press('Control+k');
    const list = page.locator('#quick > [data-id=list]');
    await list.waitFor();
    assert.ok((await list.innerText()).includes(label));
    assert.match(await list.getAttribute('href'), /^#list(?:\?|$)/);
    assert.equal(await list.locator('#list-count').innerText(), '0');
    assert.ok(await page.locator('#quick > [data-id=saved] #saved-count').isVisible());
    await page.keyboard.press('Escape');
  }
});
