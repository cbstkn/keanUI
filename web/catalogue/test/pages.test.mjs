import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const require = createRequire(new URL('../../guards/package.json', import.meta.url));
const { chromium } = require('playwright');
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const errors = [];
let server, browser, page, url;

before(async () => {
  // A real directory prefix with no SPA fallback models a project site on Pages.
  readFileSync(dist + 'index.html');
  server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: dist + '..', stdio: ['ignore', 'pipe', 'ignore'],
  });
  const [line] = await once(server.stdout, 'data');
  url = 'http://127.0.0.1:' + /port (\d+)/.exec(line.toString())[1] + '/dist/';
  browser = await chromium.launch();
  page = await browser.newPage();
  page.setDefaultTimeout(7500);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (!response.ok() && response.status() >= 400) errors.push(response.url());
  });
});

after(async () => {
  await browser?.close();
  server?.kill();
  assert.deepEqual(errors, []);
});

test('old setup bookmarks open the named guide in place and keep only shared preferences', async () => {
  await page.goto(url + '#button?mode=code');
  await page.locator('main[data-view=button]').waitFor();
  await page.goto(url + '#button?recipe=records&mode=setup&disabled=true');
  await page.locator('main pre:visible').first().waitFor();
  assert.equal(await page.locator('h1').innerText(), 'Tabella dati');
  assert.equal(await page.title(), 'Tabella dati · keanUI');
  assert.equal(await page.locator('main .trail a[aria-current]').count(), 0);
  assert.ok(await page.locator('#bar nav [data-id=guides][aria-current]').isVisible());
  assert.equal(new URL(page.url()).hash, '#guides?recipe=records');
  assert.match(await page.locator('main').innerText(), /injectDataTable/);
  assert.equal(await page.locator('main [data-add]').count(), 0);
  await page.goBack();
  await page.locator('main[data-view=button] [data-mode=code][aria-current]').waitFor();
  await page.goto(url + '#setup?recipe=records&framework=react&lang=en&style=mac&theme=dark&brand=meadow&density=compact&display=list');
  await page.locator('pre', {hasText:'useDataTable'}).waitFor();
  assert.equal(await page.title(), 'Data table · keanUI');
  assert.match(page.url(), /#guides\?/);
  await page.reload();
  await page.locator('main [href^="#guides"]').first().click();
  await page.locator('main [data-recipe=validation]').waitFor();
  assert.equal(await page.locator('main pre').count(), 0);
  for (const value of ['framework=react','lang=en','style=mac','theme=dark','brand=meadow','density=compact','display=list']) {
    assert.ok(page.url().includes(value), value);
  }
  await page.goto(url + '#button?mode=setup&lang=en');
  await page.locator('main[data-view=setup]').waitFor();
  assert.equal(new URL(page.url()).hash, '#setup?lang=en');
  await page.goto(url + '#button?mode=setup&recipe=lookup&device=phone&group=forms&disabled=true');
  await page.locator('main[data-view=guides]').waitFor();
  await page.locator('#theme').click();
  await page.locator('html[data-theme=dark]').waitFor();
  assert.equal(new URL(page.url()).hash, '#guides?theme=dark&recipe=lookup');
  await page.goto(url + '#guides?recipe=unknown');
  await page.locator('main[data-view=guides]').waitFor();
  assert.equal(await page.locator('main pre').count(), 0);
});

test('a component shows its own example and only its relevant guide', async () => {
  await page.goto(url + '#button?mode=code&recipe=records');
  await page.locator('main[data-view=button]').waitFor();
  assert.equal(await page.locator('main [data-mode=setup],main [download],main [href*="recipe="]').count(), 0);
  assert.ok(await page.locator('#bar nav [data-id=overview][aria-current]').isVisible());
  assert.doesNotMatch(await page.locator('main').innerText(), /injectDataTable|pnpm install/);
  await page.goto(url + '#table?mode=code&framework=react&lang=en');
  await page.locator('main [data-connect=records]').waitFor();
  assert.equal(await page.locator('main [href*="recipe="]:not([href*="recipe=records"])').count(), 0);
  await page.locator('main [data-connect=records]').click();
  await page.locator('main[data-view=guides]').waitFor();
  assert.equal(await page.locator('main h1').innerText(), 'Data table');
  assert.match(await page.locator('pre').innerText(), /useDataTable/);
  await page.goBack();
  await page.locator('main[data-view=table] [data-mode=code][aria-current]').waitFor();
});

test('Angular copies a configured template, its TypeScript file or the complete inline example', async t => {
  const view = await browser.newPage({viewport:{width:320,height:780}});
  t.after(() => view.close());
  view.setDefaultTimeout(5000);
  await view.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText(text) { window.copied = text; } } });
  });
  const copied = async name => {
    await view.getByRole('button', {name,exact:true}).press('Enter');
    return view.evaluate(()=>window.copied);
  };
  for (const [lang,verb,all] of [['it','Copia','Copia esempio completo'],['en','Copy','Copy full example']]) {
    await view.goto(url + '#button?mode=code&disabled=true&lang=' + lang);
    await view.locator('html[lang=' + lang + '] main[data-view=button]').waitFor();
    assert.equal(await view.locator('pre:visible').count(), 2);
    const html = await copied(verb + ' example.html');
    assert.match(html, /<button [^>]*disabled[^>]*kButton/);
    assert.doesNotMatch(html, /@Component|keanu-web-/);
    const ts = await copied(verb + ' example.ts');
    assert.match(ts, /templateUrl: '\.\/example\.html'/);
    assert.match(ts, /KeanuButton/);
    assert.doesNotMatch(ts, /<button/);
    assert.deepEqual(await view.locator('pre:visible').allTextContents(), [html,ts]);
    const inline = await copied(all);
    assert.ok(inline.includes(html));
    assert.match(inline, /@Component[\s\S]*template:/);
    assert.doesNotMatch(inline, /templateUrl/);
    assert.equal(await view.evaluate(()=>document.documentElement.scrollWidth),320);
  }
  await view.goto(url + '#guides?recipe=records&lang=en');
  await view.locator('main[data-view=guides]').waitFor();
  assert.match(await copied('Copy example.html'), /kDataTable/);
  assert.match(await copied('Copy example.ts'), /injectDataTable/);
  await view.evaluate(()=>{ navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
  await view.getByRole('button',{name:'Copy full example'}).click();
  await view.locator('#status', {hasText:'Select'}).waitFor();
  assert.match(await view.evaluate(()=>window.getSelection().toString()), /template:[\s\S]*kDataTable[\s\S]*injectDataTable/);
});

test('React TSX and Web Components have distinct labels, code and clipboard targets', async t => {
  const view = await browser.newPage({viewport:{width:1360,height:840}});
  t.after(() => view.close());
  view.setDefaultTimeout(5000);
  await view.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText(text) { window.copied = text; } } });
  });
  await view.goto(url + '#button?mode=code&disabled=true&lang=en&framework=react&style=mac&theme=dark');
  await view.locator('main[data-view=button]').waitFor();
  assert.match(await view.locator('.code').innerText(), /React · TSX/);
  await view.locator('#copy').click();
  assert.match(await view.evaluate(()=>window.copied), /<Button disabled/);
  const html = view.locator('[data-mode=html]');
  assert.equal(await html.innerText(),'Web Components');
  await html.click();
  await view.locator('[data-mode=html][aria-current]').waitFor();
  assert.match(await view.locator('.code').innerText(), /Web Components · HTML/);
  assert.match(await view.locator('main [href^="elements/"]').getAttribute('href'), /lang=en&style=mac&theme=dark/);
  await view.locator('#copy').click();
  assert.match(await view.evaluate(()=>window.copied), /<keanu-web-button disabled/);
  await view.locator('#bar [data-framework=angular]').click();
  await view.locator('[data-mode=code][aria-current]').waitFor();
  assert.match(await view.locator('pre:visible').first().innerText(), /kButton/);
  assert.equal(await view.locator('[data-mode=setup]').count(),0);
});

test('phone code is readable without horizontal panning and Web Components show the HTML tag', async () => {
  await page.setViewportSize({width:320,height:780});
  for (const [lang,framework] of [['it','angular'],['en','react']]) {
    await page.goto(url + '#table?mode=code&lang=' + lang + '&framework=' + framework);
    await page.locator('html[lang=' + lang + '] main[data-view=table] [data-mode=code][aria-current]').waitFor();
    assert.ok(await page.locator('main pre:visible').evaluateAll(nodes=>nodes.length && nodes.every(el=>el.scrollWidth <= el.clientWidth)));
    await page.locator('[data-mode=html]').click();
    await page.locator('[data-mode=html][aria-current]').waitFor();
    assert.equal(await page.locator('[data-guide] summary code').innerText(),'keanu-web-table');
    assert.equal(await page.locator('#bar [data-framework][aria-current]').count(),0);
    assert.ok(await page.locator('main pre').evaluate(el=>el.scrollWidth <= el.clientWidth));
  }
});

test('catalogue density changes real card, row and navigation spacing and follows the selected example',async()=>{
  await page.setViewportSize({width:1360,height:840});
  for (const display of ['grid','list']) {
    await page.goto(url + '#overview?display=' + display);
    await page.locator('.catalogue-' + display).waitFor();
    const sizes = [];
    for (const density of ['compact','standard','comfortable']) {
      await page.locator('#density').selectOption(density);
      await page.locator('.grid [data-id=button]' + (density === 'standard' ? ':not([href*="density="])' : '[href*="density='+density+'"]')).waitFor();
      sizes.push(await page.evaluate(()=> {
        const [first,second] = document.querySelectorAll('.tile');
        return [first.offsetHeight,second.offsetLeft-first.offsetLeft-first.offsetWidth,
          document.querySelector('#quick > a').offsetHeight];
      }));
    }
    const [small,normal,large] = sizes;
    assert.ok(small[0]<normal[0] && normal[0]<large[0] && large[0]-small[0]>=24,display+' '+JSON.stringify(sizes));
    if (display==='grid') assert.ok(small[1]<normal[1] && normal[1]<large[1]);
    assert.ok(small[2]>=44 && small[2]<large[2]);
    await page.locator('.grid [data-id=button]').click();
    await page.locator('#preview[src*="density=comfortable"]').waitFor();
    const roomy = await page.locator('.stage').boundingBox();
    await page.goto(url+'#button?density=compact');
    await page.locator('#preview[src*="density=compact"]').waitFor();
    const dense = await page.locator('.stage').boundingBox();
    assert.ok(dense.y < roomy.y && dense.height < roomy.height);
  }
});

test('browsing has one toolbar and separates live controls from appearance and developer settings',async()=>{
  for (const [lang,width] of [['it',320],['en',1440]]) {
    await page.setViewportSize({width,height:820});
    await page.goto(url+'#overview?lang='+lang);
    await page.locator('.grid').waitFor();
    assert.equal(await page.locator('main .tools').count(),1);
    assert.equal(await page.locator('#style,#brand,#against').count(),0);
    await page.locator('#group').selectOption('forms');
    await page.locator('.grid [data-id=select]').click();
    await page.locator('main[data-view=select]').waitFor();
    assert.deepEqual(await page.locator('main [data-mode]:visible').evaluateAll(as=>as.map(a=>a.dataset.mode)),['preview','code']);
    assert.equal(await page.locator('main .tools').count(),1);
    assert.equal(await page.locator('#style,#brand,#density').count(),0);
    assert.equal(await page.locator('main [data-add]').innerText(),lang==='it' ? 'Aggiungi alla lista' : 'Add to list');
    assert.ok((await page.locator('#preview').boundingBox()).y < 400);
    await page.locator('[data-mode=code]').click();
    await page.locator('main pre:visible').first().waitFor();
    for (const mode of ['html','api']) assert.ok(await page.locator('[data-mode='+mode+']').isVisible());
    if (width===320) await page.locator('#menu').click();
    await page.locator('#rail [data-id=styles]').click();
    await page.locator('main[data-view=styles]').waitFor();
    await page.locator('#brand').selectOption('meadow');
    await page.locator('#style').selectOption('mac');
    await page.locator('.styles [data-src*="brand=meadow"]').first().waitFor({state:'attached'});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
    const home = page.locator('.wordmark');
    await home.click();
    await page.locator('[data-sample=button][data-src*="brand=meadow"][data-src*="style=mac"]').waitFor();
  }
});

test('static project site serves both live adapters and every style under a subpath', async () => {
  for (const framework of ['angular', 'react']) {
    await page.goto(url + '#button?framework=' + framework + '&style=lucid&lang=en');
    const preview = page.frameLocator('#preview');
    await preview.locator('main button').first().waitFor();
    assert.equal(await preview.locator('html').getAttribute('data-keanu-style'), 'lucid');
    assert.equal(await preview.locator('html').getAttribute('lang'), 'en');
    await page.locator('#rail [data-id=styles]').click();
    await page.locator('#style').waitFor();
    assert.equal(await page.locator('#style option').count(), 18);
    await page.locator('#style').selectOption('orchard');
    await page.locator('main .settings [href*="style=orchard"]').click();
    await page.locator('.grid [data-id=button]').click();
    await preview.locator('html[data-keanu-style=orchard] main button').first().waitFor();
    await page.locator('[data-mode=code]').click();
    assert.match(await page.locator('pre:visible').last().innerText(), /@keanui\/ui/);
    await page.reload();
    await page.locator('pre:visible').first().waitFor();
  }
});

test('phone screens avoid redundant width controls and still expose the preview and resources',async()=>{
  await page.setViewportSize({width:320,height:740});
  await page.goto(url+'#button');
  await page.locator('main[data-view=button] #preview').waitFor();
  assert.equal(await page.locator('[data-device]:visible').count(),0);
  assert.ok(await page.locator('#screen').isVisible());
  await page.locator('#menu').click();
  const resources = page.locator('.rail-end summary');
  await resources.press('Enter');
  await page.locator('.rail-end [data-id=inventory]').click();
  await page.locator('main[data-view=inventory]').waitFor();
  assert.ok(await page.locator('#rail').isHidden());
  await page.setViewportSize({width:1280,height:800});
  await page.goto(url+'#button');
  await page.locator('[data-device=phone]').click();
  await page.locator('#preview.phone').waitFor();
  assert.equal((await page.locator('#preview').boundingBox()).width,390);
});

test('search, navigation, malformed URLs and 320 px reflow', async () => {
  await page.goto(url + '#%3Cscript%3E?style=unknown&lang=it');
  await page.locator('#search').fill('kpi');
  await page.locator('[data-id=kpi]').first().click();
  await page.frameLocator('#preview').locator('.keanu-kpi-value').first().waitFor();
  await page.setViewportSize({ width: 320, height: 720 });
  for (const view of ['overview', 'styles', 'inputs', 'setup', 'guides', 'ai', 'assistant', 'desktop', 'inventory']) {
    await page.goto(url + '#' + view);
    await page.locator('main[data-view="' + view + '"]').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, view);
  }
  assert.equal(await page.locator('[data-inventory]').count(), 116);
});

test('assistant deep links, setup and keyboard navigation reflect the selected preview', async () => {
  await page.setViewportSize({width: 1260,height: 800});
  for (const framework of ['angular','react']) {
    await page.goto(url + '#assistant?framework=' + framework + '&style=lucid&theme=dark&brand=meadow&density=compact&layout=inline');
    await page.frameLocator('#preview').locator('[data-layout=inline]').first().waitFor();
    await page.locator('[data-mode=code]').focus();
    await page.keyboard.press('Enter');
    await page.locator('pre:visible').first().waitFor();
    assert.match(await page.locator('pre:visible').first().innerText(),/layout="inline"/);
    assert.equal(await page.locator('[data-mode=code]').evaluate(el => document.activeElement === el),true);
    await page.locator('#bar [data-id=setup]').click();
    await page.getByText('data-keanu-brand="meadow"', {exact:false}).first().waitFor();
    assert.match(await page.locator('pre').innerText(),/data-keanu-theme="dark"/);
    assert.match(await page.locator('pre').innerText(),/compact/);
    await page.goBack();
    await page.locator('[data-mode=code][aria-current]').waitFor();
  }
});

test('closing the drawer and leaving full screen restore interactive content', async () => {
  await page.setViewportSize({width: 360,height: 740});
  await page.goto(url + '#button');
  await page.locator('main[data-view=button] #preview').waitFor();
  await page.locator('#menu[aria-expanded=false]').waitFor();
  await page.keyboard.press('Control+k');
  await page.locator('#search').waitFor();
  await page.setViewportSize({width: 1250,height: 800});
  await page.locator('main:not([inert])').waitFor();
  await page.locator('#screen').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#rail').getAttribute('inert'),null);
});

test('only available inventory rows offer live examples, including agent and home patterns', async () => {
  await page.goto(url + '#inventory?lang=en');
  assert.equal(await page.locator('[data-inventory][data-coverage=shared]:not(:has(a,.destinations span))').count(),0);
  assert.equal(await page.locator('[data-inventory][data-coverage=study] a').count(),0);
  // Both the element and attribute hosts expose the same interactive controls.
  for (const [pattern, selector] of [
    ['suggestions','button.keanu-agent-suggestions-item'],
    ['reasoning','summary.keanu-agent-reasoning-summary'],
    ['link-dialog','button.keanu-agent-markdown-link'],
    ['home-confirmation','[role=dialog], [role=alertdialog]'],
  ]) {
    await page.goto(url + '#inventory?lang=en');
    await page.locator('[data-pattern="' + pattern + '"]').first().click();
    const frame = page.frameLocator('#preview');
    await frame.locator(selector).first().waitFor();
    if (pattern === 'link-dialog') {
      await frame.locator(selector).click();
      await frame.locator('.keanu-agent-markdown-address').waitFor();
    } else if (pattern === 'suggestions') {
      await frame.locator(selector).first().click();
      await frame.locator('output').waitFor();
    } else if (pattern === 'reasoning') {
      await frame.locator(selector).press('Enter');
      await frame.locator('.keanu-agent-reasoning-text').waitFor();
    }
  }
});

test('compare live styles side by side without changing the selected adapter', async () => {
  await page.goto(url+'#button?style=quiet&framework=react&mode=compare');
  await page.frameLocator('#preview').locator('html[data-keanu-style=quiet] main button').first().waitFor();
  await page.frameLocator('#comparison').locator('html[data-keanu-style=lucid] main button').first().waitFor();
  await page.locator('#against').selectOption('print');
  await page.frameLocator('#comparison').locator('html[data-keanu-style=print] main button').first().waitFor();
  assert.match(await page.locator('#comparison').getAttribute('src'),/examples\/react/);
});

test('all preset specimens fill the same space regardless of their name', async () => {
  await page.setViewportSize({width:1320, height:880});
  await page.goto(url + '#styles');
  await page.locator('.preset').first().waitFor();
  const widths = await page.locator('.preset').evaluateAll(nodes=>nodes.map(node=>node.clientWidth));
  assert.equal(widths.length,18);
  assert.ok(Math.max(...widths)-Math.min(...widths) <= 1);
});

test('Mac is a reusable style beside Lucid, independently of framework, theme and screen studies', async () => {
  await page.setViewportSize({width:320, height:760});
  await page.goto(url + '#styles');
  await page.locator('.preset').first().waitFor();
  assert.deepEqual((await page.locator('.styles h2').allTextContents()).slice(0,3), ['Quiet','Lucid','Mac']);
  await page.locator('.styles .mac').click();
  await page.frameLocator('#preview').locator('html[data-keanu-style=mac] main').waitFor();
  assert.match(await page.locator('#rail [data-id=styles]').getAttribute('href'), /style=mac/);
  for (const [component, framework] of [['sidebar','angular'],['assistant','react']]) {
    await page.goto(url + '#styles?framework=' + framework + '&lang=en&theme=dark');
    await page.locator('.style-comparisons a[href*="style=mac"][href^="#' + component + '?"]').click();
    for (const [frame, style] of [['preview','mac'],['comparison','lucid']]) {
      await page.frameLocator('#' + frame).locator('html[data-keanu-style=' + style + '][data-keanu-theme=dark] main').waitFor();
      assert.ok((await page.locator('#' + frame).getAttribute('src')).includes('examples/' + framework + '/en/'));
    }
  }
  await page.goto(url + '#screens?style=mac&variant=mac');
  await page.locator('main[data-view=inputs] #preview').waitFor();
  assert.match(await page.locator('#preview').getAttribute('src'), /style=mac/);
  assert.equal(await page.locator('[href$=".png"]').count(),0);
});

test('Tide and Studio compare the same live examples on a phone', async () => {
  await page.setViewportSize({width:320, height:760});
  for (const [component, framework, lang] of [['sidebar','react','it'],['assistant','angular','en']]) {
    await page.goto(url + '#styles?framework=' + framework + '&lang=' + lang + '&theme=dark');
    await page.locator('.preset').first().waitFor();
    assert.deepEqual((await page.locator('.styles h2').allTextContents()).slice(3,5), ['Tide','Studio']);
    assert.match(await page.locator('.tile:has(.preset.tide) p').innerText(),/iPhone/);
    const action = page.locator('.style-comparisons [data-pair=tide] a[href^="#' + component + '?"]');
    assert.ok((await action.boundingBox()).height >= 44);
    await action.click();
    for (const [frame, style] of [['preview','tide'],['comparison','studio']]) {
      await page.frameLocator('#' + frame).locator('html[data-keanu-style=' + style + '][data-keanu-theme=dark] main').waitFor();
      assert.ok((await page.locator('#' + frame).getAttribute('src')).includes('examples/' + framework + '/' + lang + '/'));
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
});

test('style search opens real previews by design reference on any device', async () => {
  await page.setViewportSize({width:1330,height:840});
  for (const [term, style] of [['iPhone','tide'],['Swiss','studio'],['Tide','tide'],['svizzero','studio']]) {
    await page.goto(url + '#overview?framework=react&lang=en');
    await page.locator('#search').fill(term);
    assert.ok(await page.locator('#results a[href*="style=' + style + '"]').count());
    await page.locator('#search').press('Enter');
    await page.frameLocator('#preview').locator('html[data-keanu-style=' + style + '] main').waitFor();
    assert.ok((await page.locator('#rail [data-id=styles]').getAttribute('href')).includes('style=' + style));
  }
});

test('six directions compare matching live examples and preserve the AI-native sidecar setup', async () => {
  await page.setViewportSize({width:320, height:760});
  await page.goto(url + '#styles?framework=react&lang=it&theme=dark');
  await page.locator('.preset').first().waitFor();
  assert.deepEqual((await page.locator('.styles h2').allTextContents()).slice(5,11),
    ['Expressive','Fluent','Linear','Spatial','Editorial Luxury','AI-native']);
  for (const style of ['expressive','fluent','linear','spatial','editorial','ai-native']) {
    const tile = page.locator('.tile:has(.preset.' + style + ')');
    const compare = tile.locator('a[href*="mode=compare"]');
    assert.ok((await compare.boundingBox()).height >= 44);
    assert.ok((await compare.getAttribute('aria-label')).includes((await compare.innerText()).trim()));
    assert.ok((await compare.getAttribute('href')).includes('style=' + style));
    assert.ok((await tile.locator('p').innerText()).length > 32);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await page.locator('.tile:has(.preset.ai-native) a[href*="mode=compare"]').click();
  await page.locator('main[data-view=assistant] #comparison').waitFor();
  assert.equal(await page.locator('#style').inputValue(), 'ai-native');
  assert.equal(await page.locator('#layout').inputValue(), 'sidecar');
  for (const [frame,style] of [['preview','ai-native'],['comparison','linear']]) {
    await page.frameLocator('#' + frame).locator('html[data-keanu-style="' + style + '"] .keanu-assistant').waitFor();
    assert.match(await page.locator('#' + frame).getAttribute('src'), /layout=sidecar/);
  }
  await page.locator('[data-mode=code]').click();
  await page.locator('#menu').click();
  await page.locator('#rail [data-id=setup]').click();
  await page.locator('main[data-view=setup]').waitFor();
  assert.match(await page.locator('pre').first().innerText(), /data-keanu-style="ai-native"/);
});

test('style references work in search across English and Italian', async () => {
  await page.setViewportSize({width:1340, height:840});
  await page.goto(url + '#overview?lang=en');
  for (const [term,style] of [['Material 3 Expressive','expressive'],['Windows','fluent'],['Linear','linear'],
    ['spaziale','spatial'],['Editorial Luxury','editorial'],['AI native','ai-native']]) {
    await page.locator('#search').fill(term);
    assert.equal(await page.locator('#results a[href*="style=' + style + '"]').count(), 1, term);
  }
});

test('desktop rail groups, shortcut and saved examples survive navigation', async () => {
  await page.setViewportSize({width:1330,height:840});
  await page.goto(url + '#overview?lang=en');
  const menu = page.locator('#menu');
  assert.equal(await menu.getAttribute('aria-expanded'), 'true');
  await menu.click();
  assert.equal(await page.locator('#rail').isVisible(), false);
  await page.keyboard.press('Control+k');
  assert.equal(await page.locator('#search').evaluate(input=>document.activeElement===input),true);
  await page.locator('#search').fill('kpi');
  await page.keyboard.press('Enter');
  await page.locator('main[data-view=kpi]').waitFor();
  await page.locator('[data-save=kpi]').click();
  assert.deepEqual(await page.evaluate(() => JSON.parse(window.localStorage.getItem('catalogue.saved'))), ['kpi']);
  await page.reload();
  await page.locator('#rail [data-id=saved]').click();
  await page.locator('main[data-view=saved] [data-id=kpi]').waitFor();
  await page.locator('[data-save=kpi]').click();
  assert.equal(await page.locator('main [data-id=kpi]').count(),0);
  assert.equal(await page.evaluate(() => window.localStorage.getItem('catalogue.saved')), null);
  await page.locator('#bar [data-id=overview]').click();
  await page.locator('[data-display=list]').click();
  await page.locator('.catalogue-list').waitFor();
  await page.locator('#results details').first().locator('summary').click();
  assert.equal(await page.locator('#results details').first().evaluate(details=>details.open),false);
});

test('inventory groups and evidence are searchable alongside the 2026 studies',async()=>{
  await page.goto(url+'#inventory?lang=en');
  assert.ok(await page.locator('[data-extension]').count()>0);
  assert.equal(await page.locator('[data-inventory]').count(),116);
  await page.locator('#availability').selectOption('planned');
  assert.equal(await page.locator('[data-coverage=shared]:visible').count(),0);
  await page.locator('#availability').selectOption('all');
  await page.locator('#filter').fill('fork');
  assert.ok(await page.locator('[data-extension]:visible').count()>0);
  assert.equal(await page.locator('[data-inventory]:visible').count(),0);
});

test('assistant layouts and application navigation examples can be shared',async()=>{
  await page.goto(url+'#assistant?layout=sidecar');
  assert.equal(await page.locator('#layout option').count(),5);
  assert.equal(await page.locator('#layout').inputValue(),'sidecar');
  await page.locator('#layout').selectOption('floating');
  await page.frameLocator('#preview').locator('.keanu-assistant-toggle').waitFor();
  await page.goto(url+'#sidebar?collapsed=true');
  assert.ok(await page.locator('#collapsed').isChecked());
  assert.match(await page.locator('#preview').getAttribute('src'),/collapsed=true/);
  await page.goto(url+'#page-header?stacked=true');
  assert.ok(await page.locator('#stacked').isChecked());
  assert.match(await page.locator('#preview').getAttribute('src'),/stacked=true/);
});

test('compact header and each favourite expose independent accessible names', async () => {
  await page.setViewportSize({width:320,height:780});
  await page.goto(url+'#overview?lang=en');
  await page.getByRole('link',{name:'keanUI'}).waitFor();
  assert.equal(await page.locator('#bar').getByRole('link',{name:'React'}).count(),1);
  const star = page.locator('[data-save=sidebar]');
  assert.match(await star.getAttribute('aria-label'), /Sidebar/i);
  await star.click();
  assert.match(await star.getAttribute('aria-label'), /Sidebar/i);
  await star.click();
});

test('filter state survives language and renderer changes before opening a specific demo',async()=>{
  await page.setViewportSize({width:1320,height:840});
  await page.goto(url+'#inventory');
  await page.locator('#category').selectOption('Agent');
  await page.locator('#availability').selectOption('shared');
  await page.locator('#filter').fill('sidecar');
  await page.locator('#language').click();
  await page.locator('#bar [data-framework=react]').click();
  await page.reload();
  assert.equal(await page.locator('#matches').innerText(),'1');
  assert.equal(await page.locator('#filter').inputValue(),'sidecar');
  assert.equal(await page.locator('#availability').inputValue(),'shared');
  assert.equal(await page.locator('#category').inputValue(),'Agent');
  await page.locator('[data-extension=assistant-sidecar] a[href^="#assistant"]').click();
  await page.frameLocator('#preview').locator('html[lang=en] main').first().waitFor();
  assert.match(await page.locator('#preview').getAttribute('src'),/examples\/react\/en\/.*layout=sidecar/);
});

test('phone preview keeps the current tab and language label accessible', async () => {
  await page.setViewportSize({width:320,height:760});
  for (const lang of ['it','en']) {
    await page.goto(url+'#button?lang='+lang);
    const language = page.locator('#language');
    assert.ok((await language.getAttribute('aria-label')).includes(await language.innerText()));
    const frame = page.locator('#preview');
    assert.ok((await frame.boundingBox()).y < 520);
    await page.locator('[data-mode=code]').click();
    await page.locator('[data-mode=api]').click();
    const tab = page.locator('[data-mode=api][aria-current]');
    const box = await tab.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=320);
  }
});

test('filtered downloads contain the visible inventory and no visitor data',async()=>{
  await page.goto(url+'#inventory?category=Agent&availability=shared&find=sidecar');
  assert.match(await page.locator('#availability option[value=shared]').innerText(),/\(1\)$/);
  assert.match(await page.locator('#matches').innerText(),/^1$/);
  const csv = page.locator('[data-export=csv]');
  assert.equal(await csv.count(),1);
  async function download(format) {
    const started = page.waitForEvent('download');
    await page.locator('[data-export='+format+']').click();
    const file = await started;
    assert.equal(file.suggestedFilename(),'keanui.'+format);
    return readFileSync(await file.path(),'utf8');
  }
  const single = JSON.parse(await download('json'));
  assert.equal(single.length,1);
  assert.equal(single[0].example,'#assistant?layout=sidecar');
  assert.match(single[0].evidence,/assistant.ts/);
  assert.equal(single[0].keywords,undefined);
  await page.locator('#filter').fill('');
  const lines = (await download('csv')).trim().split(/\r?\n/);
  assert.equal(lines.length,1+Number(await page.locator('#matches').innerText()));
  assert.ok(lines.every(row=>row.startsWith('"')));
  await page.locator('#filter').fill('zzzzzzzzzzzz');
  assert.ok(await csv.isDisabled());
});

test('integration explains ownership and preserves the selected recipe across adapters and languages', async () => {
  await page.setViewportSize({width:320,height:780});
  await page.goto(url + '#dialog?mode=code');
  await page.locator('.ownership').waitFor();
  assert.match(await page.locator('.ownership').innerText(), /KeanuSheets/);
  await page.locator('#bar [data-framework=react]').click();
  await page.locator('.ownership').filter({hasText:'useSheets'}).waitFor();
  assert.match(await page.locator('.ownership').innerText(), /useSheets/);
  await page.goto(url + '#assistant?mode=code&framework=react&style=lucid');
  await page.locator('[data-connect=agent]').click();
  await page.locator('main[data-view=guides] h1', {hasText:'Assistente AG-UI'}).waitFor();
  assert.match(await page.locator('pre').innerText(), /useAssistant/);
  await page.locator('#bar [data-framework=angular]').click();
  await page.locator('#language').click();
  await page.locator('html[lang=en] main[data-view=guides]').waitFor();
  assert.match(await page.locator('pre:visible').last().innerText(), /provideAssistant/);
  assert.equal(await page.title(),'AG-UI assistant · keanUI');
  for (const recipe of ['validation','lookup','agent','mcp','records','upload','appearance','reorder']) {
    await page.locator('main [href^="#guides"]').first().click();
    await page.locator('[data-recipe='+recipe+']').click();
    await page.locator('main pre:visible').first().waitFor();
    assert.ok(page.url().includes('recipe='+recipe));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, recipe);
  }
  await page.locator('#menu').click();
  await page.locator('#rail [data-id=setup]').click();
  await page.locator('main[data-view=setup]').waitFor();
  assert.equal(await page.locator('main [download], main [data-recipe]').count(), 0);
  assert.ok(await page.locator('main [href^="#styles"]').isVisible());
  const link = page.locator('a[data-elements]');
  assert.match(await link.getAttribute('href'), /elements\/\?lang=en.*style=lucid/);
  const response = await page.request.get(new URL(await link.getAttribute('href'), url).href);
  assert.equal(response.status(), 200);
  assert.match(await response.text(), /<!doctype html>/i);
});

test('quick search resolves a named hook in the correct adapter and keeps a portable link', async () => {
  await page.setViewportSize({width:1250,height:800});
  await page.goto(url + '#overview?lang=en');
  await page.locator('#search').fill('useDataTable');
  await page.locator('#search').press('Enter');
  await page.locator('main[data-view=guides] h1', {hasText:'Data table'}).waitFor();
  assert.match(await page.locator('pre').innerText(), /useDataTable/);
  await page.reload();
  await page.locator('#bar [data-framework=angular]').click();
  await page.locator('main[data-view=guides] pre:visible', {hasText:'injectDataTable'}).waitFor();
  assert.match(await page.locator('pre:visible').last().innerText(), /injectDataTable/);
  await page.goto(url + '#inventory?lang=en&find=validation');
  await page.locator('[data-inventory][data-coverage=shared] a[href*="recipe=validation"]:visible').first().click();
  assert.match(await page.locator('pre:visible').last().innerText(), /ReactiveFormsModule/);
});

test('guide selection advice is bilingual, linked and downloadable under a prefix', async () => {
  await page.setViewportSize({width:320,height:780});
  await page.goto(url+'#choice?lang=en&framework=react&style=lucid');
  await page.locator('[data-guide] summary').click();
  assert.match(await page.locator('[data-guide]').innerText(),/submit/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  await page.locator('[data-related=switch]').click();
  assert.match(page.url(), /#switch\?.*framework=react.*style=lucid/);
  await page.locator('#language').click();
  await page.locator('[data-guide] summary').click();
  const advice = await page.locator('[data-guide]').innerText();
  await page.locator('#menu').click();
  await page.locator('#rail [data-id=ai]').click();
  await page.locator('main[data-view=ai]').waitFor();
  const started = page.waitForEvent('download');
  await page.locator('main [href="guide.json"][download]').click();
  const download = await started;
  const guide = JSON.parse(readFileSync(await download.path(), 'utf8'));
  assert.ok(advice.includes(guide.components.switch.it.when));
  await page.setViewportSize({width:1250,height:840});
  await page.locator('#search').fill('keanu-web-segments');
  await page.locator('#search').press('Enter');
  await page.locator('main[data-view=segmented-control]').waitFor();
});

test('all HTML guide fragments upgrade with the optional bundle alone', async () => {
  const guide = JSON.parse(readFileSync(dist+'guide.json','utf8'));
  const fragments = Object.values(guide.components).map(entry=>entry.adapters.html).filter(Boolean);
  const target = url+'elements/guide.html';
  // Give the examples the same relative URLs that a copied integration has beside both assets.
  await page.route(target, route=>route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><html lang="en">'+guide.setup.html+'<body>'+fragments.map(item=>item.code).join('\n')+'</body></html>',
  }));
  try {
    await page.goto(target);
    for (const {binding} of fragments) {
      assert.ok(await page.locator(binding).first().evaluate(element=>element.matches(':defined')),binding);
    }
    await page.locator('keanu-web-table').getByText('Atlas').first().waitFor({state:'attached'});
    assert.equal(await page.locator('keanu-web-field input').getAttribute('type'),'email');
  } finally {
    await page.unroute(target);
  }
});

test('exact component names take priority over mentions in alternative guidance', async () => {
  await page.setViewportSize({width:1250,height:840});
  await page.goto(url+'#overview?lang=en');
  for (const [term,id] of [['switch','switch'],[JSON.parse(readFileSync(dist+'guide.json','utf8')).components.table.it.name,'table'],['keanu-web-button','button']]) {
    await page.locator('#search').fill(term);
    assert.equal(await page.locator('#results a').first().getAttribute('data-id'), id);
  }
});

test('search discovers integrations by protocol or validation task in either language', async () => {
  await page.setViewportSize({width:1250,height:800});
  await page.goto(url + '#overview?lang=en&framework=react');
  for (const [term,recipe] of [['elicitation','mcp'],['MCP Apps','mcp'],['custom validator','validation'],['validatore','validation']]) {
    await page.locator('#search').fill(term);
    assert.equal(await page.locator('#results a[href*="recipe='+recipe+'"]').count(), 1, term);
  }
  await page.locator('#search').fill('elicitation');
  await page.locator('#search').press('Enter');
  await page.locator('main[data-view=guides] h1', {hasText:'MCP Apps'}).waitFor();
  assert.match(await page.locator('pre').innerText(), /useAssistant/);
});

test('Card search, live appearance and copied code agree in each adapter', async () => {
  await page.setViewportSize({width: 1260,height: 800});
  for (const framework of ['angular','react']) {
    await page.goto(url + '#overview?framework=' + framework + '&style=lucid');
    const card = JSON.parse(readFileSync(dist+'guide.json','utf8')).components.card;
    await page.locator('#search').fill(framework === 'angular' ? 'keanuCard' : card.it.name);
    await page.locator('#search').press('Enter');
    await page.frameLocator('#preview').locator('.keanu-card[data-surface=panel][data-padding=standard]').first().waitFor();
    await page.locator('#surface').selectOption('raised');
    await page.frameLocator('#preview').locator('.keanu-card[data-surface=raised][data-padding=standard]').first().waitFor();
    await page.locator('#padding').selectOption('none');
    await page.frameLocator('#preview').locator('.keanu-card[data-surface=raised][data-padding=none]').first().waitFor();
    await page.locator('[data-mode=code]').click();
    await page.locator('pre:visible').first().waitFor();
    assert.match(await page.locator('pre:visible').first().innerText(), /surface="raised" padding="none"/);
  }
});

test('AI resources group the skills and JSON guide separately from installation', async () => {
  await page.goto(url + '#overview?lang=en');
  await page.locator('#search').fill('keanu-refactor');
  await page.locator('#search').press('Enter');
  const skill = page.locator('a[download][href="skills/keanu-refactor/SKILL.md"]');
  await skill.waitFor();
  assert.equal(await page.locator('main h1').innerText(), 'AI resources');
  assert.equal(await page.locator('main [download]').count(), 3);
  assert.equal(await page.locator('main pre').count(), 0);
  assert.match(await page.locator('.recipe-lead').innerText(), /local repository checkout/);
  const instructions = await page.request.get(await skill.evaluate(el => el.href));
  assert.equal(await instructions.text(),
    readFileSync(new URL('../../../skills/keanu-refactor/SKILL.md', import.meta.url), 'utf8'));
});

test('new page and component examples open from quick search with shareable variants', async () => {
  await page.setViewportSize({width:1250,height:840});
  for (const framework of ['angular', 'react']) {
    await page.goto(url + '#overview?lang=en&framework=' + framework);
    for (const [term,id] of [['login','login-page'], ['password field','password-field'], ['cookies','consent'], ['offline','courtesy-page'], ['carousel','carousel']]) {
      await page.locator('#search').fill(term);
      await page.locator('#search').press('Enter');
      await page.locator('main[data-view="' + id + '"]').waitFor();
      await page.frameLocator('#preview').locator('.keanu-' + id).first().waitFor();
      if (id === 'password-field') {
        const field = page.frameLocator('#preview').locator('.keanu-password-field');
        const input = field.locator('input');
        assert.equal(await input.getAttribute('type'), 'password');
        await input.fill('fictional');
        await field.getByRole('button', { name: 'Show password' }).click();
        await field.locator('input[type=text]').waitFor();
        assert.equal(await input.getAttribute('type'), 'text');
        await field.getByRole('button', { name: 'Hide password' }).click();
        await field.locator('input[type=password]').waitFor();
        assert.equal(await input.getAttribute('type'), 'password');
        assert.equal(await input.inputValue(), 'fictional');
      }
      if (id === 'courtesy-page' || id === 'carousel') {
        const [key,value] = id === 'courtesy-page' ? ['status','503'] : ['pageLayout','compact'];
        if (id === 'carousel') {
          await page.locator('select[data-option="pageLayout"]').selectOption('poster');
          await page.frameLocator('#preview').locator('.keanu-carousel[data-layout="poster"]').waitFor();
        }
        await page.locator('select[data-option="' + key + '"]').selectOption(value);
        await page.locator('#preview[src*="' + key + '=' + value + '"]').waitFor();
        await page.locator('[data-mode=code]').click();
        await page.locator('pre:visible').first().waitFor();
        assert.ok((await page.locator('pre:visible').allInnerTexts()).some(text=>text.includes(value)));
      }
    }
  }
});

test('the 12 foundations use real, windowed examples and the same route as the detail', async () => {
  await page.setViewportSize({width: 1330, height: 780});
  for (const framework of ['angular','react']) {
    await page.goto(url + '#overview?group=essentials&lang=en&framework='+framework+'&style=print&density=compact&theme=dark');
    await page.locator('main[data-view=overview]').waitFor();
    assert.equal(await page.locator('.grid .tile').count(), 12);
    const sample = page.locator('[data-sample=button] iframe');
    const control = sample.contentFrame().locator('main button');
    await control.first().waitFor();
    assert.equal(await control.count(), 1);
    assert.match(await control.innerText(), /New project/);
    const src = await sample.getAttribute('src');
    assert.match(src, new RegExp('examples/' + framework + '/en/'));
    for (const option of ['style=print','density=compact','theme=dark']) assert.ok(src.includes(option));
    await page.locator('.grid [data-id=button]').click();
    await page.locator('main[data-view=button] #preview').waitFor();
    assert.equal(await page.locator('#preview').getAttribute('src'), src);
  }
  await page.goto(url + '#overview');
  await page.locator('[data-sample=button] iframe').waitFor();
  assert.equal(await page.locator('[data-sample]').count(), 59);
  assert.ok(await page.locator('[data-sample] iframe').count() < 59);
  const last = page.locator('[data-sample]').last();
  await last.scrollIntoViewIfNeeded();
  await last.locator('iframe').waitFor();
  await page.locator('[data-sample=button] iframe').waitFor({state:'detached'});
  await page.locator('[data-display=list]').click();
  await page.locator('.catalogue-list').waitFor();
  assert.equal(await page.locator('main iframe').count(), 0);
});

test('page thumbnails fit the non-scrolling sample window', async () => {
  await page.setViewportSize({width:1440,height:940});
  await page.goto(url + '#overview?group=pages');
  for (const id of ['login-page','courtesy-page']) {
    const example = page.frameLocator(`[data-sample="${id}"] iframe`).locator('main[data-example]');
    await example.waitFor();
    const overflow = await example.evaluate(async () => {
      await document.fonts.ready;
      const root = document.documentElement;
      return Math.max(root.scrollHeight - root.clientHeight, root.scrollWidth - root.clientWidth);
    });
    assert.ok(overflow <= 2, id + ' overflows by ' + overflow + 'px');
  }
});

test('disabled settings survive the code tab in both adapters', async () => {
  for (const framework of ['angular','react']) {
    for (const id of ['button','field','switch','password-field','choice','choices','segmented-control']) {
      await page.goto(url + '#' + id + '?framework='+framework+'&mode=code&disabled=true');
      const code = page.locator('main[data-view="'+id+'"] pre:visible');
      await code.first().waitFor();
      assert.match((await code.allInnerTexts()).join('\n'), /\bdisabled\b/, framework + ' ' + id);
    }
  }
});

test('adding a configured example creates a list entry without saving a favourite', async () => {
  await page.setViewportSize({width: 320,height: 800});
  await page.goto(url + '#button?lang=en&disabled=true&framework=react');
  await page.locator('main[data-view=button]').waitFor();
  assert.equal(await page.locator('[data-add=button]').count(),1);
  await page.locator('[data-add=button]').click();
  assert.equal(await page.locator('#list-count').textContent(), '1');
  assert.equal(await page.locator('main').getByRole('link', {name:/My list.*1/}).count(), 1);
  assert.equal(await page.locator('[data-save=button]').getAttribute('aria-pressed'),'false');
  await page.locator('main [href^="#list"]').first().click();
  await page.locator('main[data-view=list]').waitFor();
  await page.reload();
  await page.locator('main[data-view=list]').waitFor();
  assert.equal(await page.locator('#list-count').textContent(), '1');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth));
  assert.match(await page.locator('main').innerText(),/Button/i);
  assert.match(await page.locator('#list-output').innerText(), /<Button disabled/);
});

test('overview ignores detail-only controls when building samples and links', async () => {
  await page.goto(url + '#overview?group=forms&disabled=true');
  const src = await page.locator('[data-sample=switch]').getAttribute('data-src');
  await page.locator('.grid [data-id=switch]').click();
  assert.equal(await page.locator('#preview').getAttribute('src'), src);
});

test('compact header and breadcrumb links keep 44px touch targets', async () => {
  await page.goto(url + '#table?lang=en');
  await page.locator('main[data-view=table] .trail').waitFor();
  for (const width of [320,375,561,1111,1440]) {
    await page.setViewportSize({width,height:800});
    const sizes = await page.locator('#bar a:visible, #bar button:visible, .trail a:visible').evaluateAll(nodes =>
      nodes.filter(node => node.offsetWidth < 44 || node.offsetHeight < 44).map(node => node.outerHTML.slice(0,90)));
    assert.deepEqual(sizes, [], String(width));
    assert.ok(await page.evaluate(() => document.querySelector('#bar').scrollWidth <= window.innerWidth));
  }
});

test('back from a component restores the current tile at phone width', async () => {
  await page.setViewportSize({width:320,height:740});
  await page.goto(url + '#overview?group=actions');
  const tile = page.locator('.grid [data-id=copy-feedback]');
  await tile.scrollIntoViewIfNeeded();
  const top = await page.evaluate(() => window.scrollY);
  assert.ok(top > 0);
  await tile.click();
  await page.locator('main[data-view=copy-feedback]').waitFor();
  await page.goBack();
  await tile.waitFor();
  assert.equal(await page.evaluate(() => window.scrollY), top);
  assert.ok(await tile.evaluate(el => el === document.activeElement));
  await tile.click();
  await page.locator('.trail a[href^="#overview"]').first().click();
  await page.locator('main[data-view=overview]').waitFor();
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  assert.ok(await page.locator('main').evaluate(el => el === document.activeElement));
});

test('HTML snippets use the documented subset and keep disabled controls disabled', async () => {
  await page.goto(url + '#button?lang=en&disabled=true');
  await page.locator('main[data-view=button]').waitFor();
  await page.locator('[data-mode=code]').click();
  await page.locator('main pre:visible').first().waitFor();
  assert.equal(await page.locator('[data-mode=html]').count(),1);
  await page.locator('[data-mode=html]').click();
  await page.locator('[data-mode=html][aria-current]').waitFor();
  assert.match(await page.locator('pre').innerText(), /<keanu-web-button\b[^>]*disabled/);
  await page.goto(url+'#dialog?mode=html');
  await page.locator('main[data-view=dialog]').waitFor();
  assert.equal(await page.locator('[data-mode=html]').count(),0);
  assert.equal(await page.locator('#preview').count(),1);
});

test('the Inputs study is a working form gallery with links to the very same controls', async () => {
  for (const framework of ['angular','react']) {
    await page.setViewportSize({width:1550, height:950});
    await page.goto(url + '#screens?study=catalogue-inputs&lang=en&framework=' + framework);
    assert.equal(await page.locator('a[href$=".png"]').count(), 0);
    const preview = page.frameLocator('#preview');
    await preview.locator('.keanu-input-select').first().waitFor({timeout:5000});
    assert.equal(await preview.locator('[data-family]').count(), 11);
    const select = preview.locator('.keanu-input-select');
    await select.getByRole('option', {name:/Old mill conversion/}).click();
    assert.equal(await select.getByRole('combobox').inputValue(), 'Old mill conversion');
    const multi = preview.locator('.keanu-input-multiselect');
    await multi.getByRole('combobox').click();
    await multi.getByRole('option', {name:/Gio Conti/}).click();
    assert.equal(await multi.locator('[role=option][aria-selected=true]').count(),3);
    await preview.locator('[data-family=multiselect] h2 a').click();
    await page.locator('main[data-view=multiselect]').waitFor();
    assert.match(await page.locator('#preview').getAttribute('src'), new RegExp('examples/' + framework + '/en/'));
    await page.frameLocator('#preview').locator('.keanu-input-multiselect').waitFor();
    await page.locator('[data-mode=code]').click();
    assert.match(await page.locator('main pre:visible').first().innerText(),/Multiselect/);
    await page.locator('[data-mode=api]').click();
    const api = await page.locator('.api').innerText();
    assert.match(api, /placeholder/);
    assert.match(api, framework === 'angular' ? /valueChange/ : /onValueChange/);
  }
});

test('live input geometry follows the original Northwind controls in both frameworks', async () => {
  const view = await browser.newPage({viewport:{width:1440,height:950}, reducedMotion:'reduce'});
  const metrics = async live => {
    await view.locator(live ? '.keanu-input-select' : '.states').waitFor();
    await view.evaluate(() => document.fonts.ready);
    return view.evaluate(live => {
      const fields = [...document.querySelectorAll(live ? '[data-family]' : '.state')].slice(0,11);
      const box = node => {
        const rect = node.getBoundingClientRect();
        const css = window.getComputedStyle(node);
        return [rect.width,rect.height,css.fontSize,css.borderRadius,css.backgroundColor,css.borderTopColor];
      };
      const parts = ['input','layer','item','multi','token','stepper','cell','range-input','range-layer',
        'day','cal-layer','time-layer','track-wrap','segmented','toggle','layer-foot','label','group-label','check'];
      return {
        parts: Object.fromEntries(parts.map(part => [part,box(fields[0].parentElement.querySelector((live ? '.keanu-ic-' : '.')+part))])),
        rows: fields.map(field => Math.round(field.getBoundingClientRect().height)),
      };
    },live);
  };
  try {
    await view.goto(new URL('../../../docs/research/2026-12/ui-2026/mockups/catalogue-inputs.html',import.meta.url).href);
    const expected = await metrics(false);
    const errors = [];
    view.on('pageerror', error => errors.push(error.message));
    let first;
    for (const framework of ['angular','react']) {
      await view.goto(url + 'examples/' + framework + '/en/?embed=inputs&style=quiet&theme=light');
      // Quiet gives these fields the height of the native ones; the reference is their compact form.
      await view.evaluate(() => {
        for (const [name,value] of [['height','36px'],['corner','10px'],['text','0.875rem']])
          document.documentElement.style.setProperty('--keanu-field-' + name,value);
      });
      const actual = await metrics(true);
      const rendering = await view.screenshot({fullPage:true, animations:'disabled'});
      // The reference shows this particular field focused. Move real focus after measuring open popovers.
      const number = view.locator('.keanu-ic-stepper').first();
      await number.locator('input').focus();
      actual.parts.stepper = await number.evaluate(node => {
        const rect = node.getBoundingClientRect();
        const css = window.getComputedStyle(node);
        return [rect.width,rect.height,css.fontSize,css.borderRadius,css.backgroundColor,css.borderTopColor];
      });
      assert.deepEqual(actual.parts,expected.parts,framework);
      assert.deepEqual(actual.rows,expected.rows,framework);
      if (first) assert.ok(first.equals(rendering),'Angular and React must agree in the same browser');
      first = rendering;
      await view.setViewportSize({width:320,height:760});
      await view.goto(url + 'examples/' + framework + '/it/?embed=inputs&style=quiet&theme=dark');
      await view.locator('.keanu-input-otp-input').first().waitFor();
      assert.equal(await view.evaluate(()=>document.documentElement.scrollWidth),320);
      await view.setViewportSize({width:1440,height:950});
    }
    assert.deepEqual(errors,[]);
  } finally { await view.close(); }
});

test('choosing a date in the gallery does not move the target under the pointer',async()=>{
  await page.setViewportSize({width:1440,height:950});
  await page.goto(url + 'examples/react/en/?embed=inputs&style=quiet&theme=light');
  const day = page.locator('.keanu-input-date-picker button[value="2026-12-17"]');
  await day.click({timeout:4000});
  assert.match(await page.locator('.keanu-input-date-picker [role=combobox]').innerText(),/17 Dec/);
});

test('the mobile inputs route exposes all 13 code examples without scrolling a second page', async () => {
  await page.setViewportSize({width:390,height:844});
  await page.goto(url + '#inputs?lang=it');
  const preview = page.frameLocator('#preview');
  await preview.locator('.keanu-input-select').first().waitFor();
  const links = await preview.locator('[data-family] h2 a').evaluateAll(nodes=>nodes.map(node=>node.hash.split('?')[0]));
  assert.equal(new Set(links).size,13);
  await page.waitForFunction(()=>document.querySelector('#preview').offsetHeight > 2000, null, {timeout:2000});
  assert.equal(await preview.locator('body').evaluate(node=>node.scrollHeight <= window.innerHeight+1),true);
});

test('the gallery updates the shift and allows another attempt after an expired code',async()=>{
  for (const framework of ['angular','react']) {
    await page.setViewportSize({width:1440,height:950});
    await page.goto(url + 'examples/'+framework+'/en/?embed=inputs&style=quiet&theme=light');
    const shift = page.locator('[data-family=time-picker]');
    await shift.getByRole('option',{name:'08:15'}).click();
    await shift.getByText(/8 h 45 min/).waitFor({timeout:2000});
    const retry = page.getByRole('button',{name:'Send a new code'});
    await retry.click({timeout:2000});
    await page.getByText(/Local demo/).waitFor({timeout:2000});
    assert.equal(await page.locator('.keanu-input-otp-input input').last().inputValue(),'');
  }
});
