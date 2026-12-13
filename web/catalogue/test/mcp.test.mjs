import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const { chromium } = createRequire(new URL('../../guards/package.json', import.meta.url))('playwright');

// A test proxy on a second origin, with a script-only inner sandbox. No external traffic.
const proxy = `<script>
const origin = 'https://chat.test';
const inner = document.createElement('iframe');
inner.sandbox = 'allow-scripts';
addEventListener('message', ({source,origin:from,data}) => {
  if (source === parent && from === origin) {
    if (data.method === 'ui/notifications/sandbox-resource-ready') {
      inner.srcdoc = data.params.html;
      document.body.append(inner);
    } else inner.contentWindow.postMessage(data,'*');
  } else if (source === inner.contentWindow && from === 'null') parent.postMessage(data, origin);
});
parent.postMessage({jsonrpc:'2.0', method:'ui/notifications/sandbox-proxy-ready',params:{}},origin);
</script>`;

const app = `<body><script>
const send = (method,params,id) => parent.postMessage({jsonrpc:'2.0',method,params,id},'*');
addEventListener('message', ({data}) => {
  if (data.id === 1 && data.result?.protocolVersion === '2026-01-26') {
    send('ui/notifications/initialized',{});
    send('tools/call',{name:'unavailable'},2);
    send('ui/notifications/size-changed',{height:9000});
  }
  if (data.method === 'ui/notifications/tool-input') document.title = data.params.arguments.city;
  if (data.method === 'ui/notifications/tool-result') document.body.textContent = data.params.content[0].text;
  if (data.id === 2) document.body.dataset.error = data.error.code;
});
send('ui/initialize',{appInfo:{name:'Weather',version:'1'},appCapabilities:{},protocolVersion:'2026-01-26'},1);
</script>`;

test('MCP Apps use only the selected sandbox and deliver the public result after initialization', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.setDefaultTimeout(5000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.href === 'https://chat.test/') return route.fulfill({ contentType: 'text/html', body: '<main></main>' });
    if (url.href === 'https://sandbox.test/') return route.fulfill({ contentType: 'text/html', body: proxy });
    if (url.origin === 'https://chat.test' && /^\/(index|app|elicitation)\.js$/.test(url.pathname)) {
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL('../../core/agent-core/dist/mcp' + url.pathname, import.meta.url)) });
    }
    return route.abort();
  });
  await page.goto('https://chat.test/');
  await page.evaluate(async html => {
    const {createMcpHost} = await import('/index.js');
    const host = createMcpHost({threadId:'t1',serverName:'Weather',proxyUrl:'https://sandbox.test/'});
    const id = host.openApp({
      title:'Week',resource:{uri:'ui://weather/week',mimeType:'text/html;profile=mcp-app',text:html},
      arguments:{city:'Rome'},result:{content:[{type:'text',text:'Sunny'}]},
    });
    host.mountApp(id,document.querySelector('main'),()=>{document.title='failed';});
    window.closeWidget = () => host.closeApp(id);
  },app);
  const inner = page.frameLocator('main iframe').frameLocator('iframe');
  await inner.locator('body').filter({hasText:'Sunny'}).waitFor();
  assert.equal(await inner.locator('body').evaluate(() => document.title),'Rome');
  assert.equal(await inner.locator('body').getAttribute('data-error'),'-32601');
  assert.equal(await page.locator('main iframe').getAttribute('height'),'800');
  await page.evaluate(() => {
    const data = {jsonrpc:'2.0',method:'ui/notifications/size-changed',params:{height:120}};
    window.dispatchEvent(new window.MessageEvent('message',{source:window,origin:'https://sandbox.test',data}));
    window.dispatchEvent(new window.MessageEvent('message',{source:document.querySelector('iframe').contentWindow,origin:'https://other.test',data}));
  });
  assert.equal(await page.locator('main iframe').getAttribute('height'),'800');
  await page.evaluate(() => window.closeWidget());
  assert.equal(await page.locator('iframe').count(),0);
});
