import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const fromGuards = createRequire(new URL('../../../web/guards/package.json', import.meta.url));
const { chromium } = fromGuards('playwright');
const { PNG } = fromGuards('pngjs');
const cli = fileURLToPath(new URL('build.mjs', import.meta.url));

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'frontend-preview-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  for (const [file, width] of [['desktop', 1440], ['phone', 390]]) {
    const png = new PNG({width, height:800});
    png.data.fill(255);
    writeFileSync(join(dir, file + '.png'), PNG.sync.write(png));
  }
  const screen = {
    title: {en:'Invoices', it:'Report'}, state:'empty', route:'/invoices',
    before:'desktop.png', after:'desktop.png', why:'Keep the entry point visible.',
    changes:['Replace the table with an empty state.'],
    phone:{before:'phone.png',after:'phone.png'},
  };
  const manifest = {title:'Example', revision:'8'.repeat(64), screens:[screen]};
  const input = join(dir,'input.json');
  const output = join(dir,'review.html');
  function run() {
    writeFileSync(input, JSON.stringify(manifest));
    return spawnSync(process.execPath,[cli,input,'--out',output],{encoding:'utf8'});
  }
  return {dir,manifest,screen,run,output};
}

test('invalid pairs, mismatched revisions, duplicate states and paths outside the review are rejected', t => {
  const {manifest,screen,dir,run} = fixture(t);
  symlinkSync(join(dir,'desktop.png'), join(dir,'alias.png'));
  writeFileSync(join(dir,'fake.png'),'<script>throw 1</script>');
  for (const [after, error] of [['phone.png',/size/], ['fake.png',/PNG/], ['../outside.png',/path/], ['alias.png',/path/], ['https://example.test/x.png', /path/]]) {
    screen.after = after;
    assert.match(run().stderr, error);
  }
  screen.after = screen.before;
  manifest.screens.push(screen);
  assert.match(run().stderr,/duplicate/i);
  manifest.screens.pop();
  manifest.revision = 'abc';
  assert.match(run().stderr,/revision/);
});

test('one offline HTML file compares captures, keeps per-screen notes and exports revision-bound feedback', async t => {
  const {manifest, screen, run, output} = fixture(t);
  const hostile = '</script><img src=x onerror=alert(1)>';
  manifest.screens.push({...screen, state:'ready', title:hostile, phone:undefined});
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(run().stderr,/EEXIST/);
  const doc = readFileSync(output,'utf8');
  assert.ok(doc.includes(`<meta name="refactor-revision" content="${manifest.revision}">`));
  assert.ok(!doc.includes(hostile));
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:1440,height:940}});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('file:')) errors.push(r.url().slice(0,30)); });
  await page.setContent(doc);
  assert.equal(await page.locator('html').getAttribute('lang'),'it');
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('#before').evaluate(img=>img.naturalWidth),1440);
  await page.locator('#phone').click();
  await page.waitForFunction(()=>document.querySelector('#before').naturalWidth===390);
  await page.locator('#overlay').click();
  const slider = page.getByRole('slider');
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(),'51');
  assert.match(await page.locator('#proposed').evaluate(pane=>window.getComputedStyle(pane).clipPath),/51%/);
  assert.deepEqual(await page.locator('#before').boundingBox(),await page.locator('#after').boundingBox());
  await page.locator('#pair').click();
  await page.locator('#zoom-after').click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(),0);
  assert.ok(await page.locator('#export').isDisabled());
  await page.locator('#notes').fill('Keep the title.');
  await page.locator('#screen').selectOption('1');
  assert.equal(await page.locator('#notes').inputValue(),'');
  assert.equal(await page.locator('#screen-title').innerText(),hostile);
  assert.ok(await page.locator('#phone').isDisabled());
  await page.locator('#notes').fill('Shorten the label.');
  await page.setViewportSize({width:320,height:760});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  await page.locator('#screen').selectOption('0');
  assert.equal(await page.locator('#notes').inputValue(),'Keep the title.');
  const event = page.waitForEvent('download');
  await page.locator('#export').click();
  const download = await event;
  const data = JSON.parse(readFileSync(await download.path(),'utf8'));
  assert.equal(data.revision,manifest.revision);
  assert.match(data.digest,/^[0-9a-f]{64}$/);
  assert.equal(data.approved, undefined);
  assert.deepEqual(data.notes,[
    {route:'/invoices',state:'empty',text:'Keep the title.'},
    {route:'/invoices',state:'ready',text:'Shorten the label.'},
  ]);
  assert.deepEqual(errors,[]);
});
