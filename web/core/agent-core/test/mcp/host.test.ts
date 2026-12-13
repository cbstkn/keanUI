import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createMcpHost, mcpAppUri } from '../../src/mcp/index.ts';

const options = { threadId: 't1', serverName: 'Calendar' };
const form = { message: 'Where?', requestedSchema: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } };
const url = { mode: 'url', message: 'Connect', elicitationId: 'a', url: 'https://connect.example.test/link' };

test('only the current prompt may settle, exactly once, with validated content', async () => {
  const host = createMcpHost(options);
  const changes: (number | undefined)[] = [];
  const off = host.subscribe(() => changes.push(host.getSnapshot().prompt?.id));
  const first = host.elicit(form);
  const second = host.elicit(form);
  const id = (host.getSnapshot().prompt?.id ?? assert.fail('No active prompt'));
  assert.deepEqual(host.respond(id, 'accept'), ['city']);
  host.respond(id, 'accept', { city: 'Rome', extra: 'ignored' });
  assert.deepEqual(await first, { action: 'accept', content: { city: 'Rome' } });
  assert.throws(() => host.respond(id, 'cancel'));
  host.respond((host.getSnapshot().prompt?.id ?? assert.fail('No active prompt')), 'decline');
  assert.deepEqual(await second, { action: 'decline' });
  off();
  assert.deepEqual(changes, [id, id + 1, undefined]);
});

test('URL intent is explicit, exact-origin, and returns no form data', async () => {
  const host = createMcpHost({ ...options, urlOrigins: ['https://connect.example.test'] });
  await assert.rejects(host.elicit({ ...url, url: 'https://connect.example.test.other.test/' }));
  const result = host.elicit(url);
  host.respond((host.getSnapshot().prompt?.id ?? assert.fail('No active prompt')), 'accept');
  assert.deepEqual(await result, { action: 'accept' });
});

test('aborts remove pending prompts and closing a thread cancels the rest', async () => {
  const host = createMcpHost(options);
  const abort = new AbortController();
  const first = host.elicit(form);
  const second = host.elicit(form, abort.signal);
  abort.abort();
  assert.deepEqual(await second, { action: 'cancel' });
  assert.deepEqual(await host.elicit(form, abort.signal), { action: 'cancel' });
  const third = host.elicit(form);
  host.cancelAll();
  assert.deepEqual(await Promise.all([first, third]), [{ action: 'cancel' }, { action: 'cancel' }]);
  assert.equal(host.getSnapshot().prompt, null);
});

test('only explicit MCP app resources open and their HTML never enters the public snapshot', () => {
  const uri = 'ui://calendar/week';
  assert.equal(mcpAppUri({ _meta: { ui: { resourceUri: uri } } }), uri);
  assert.equal(mcpAppUri({ _meta: { 'ui/resourceUri': uri } }), uri);
  assert.equal(mcpAppUri({ _meta: { ui: { resourceUri: 'https://example.test/' } } }), undefined);
  assert.equal(mcpAppUri({}), undefined);
  const input = { title: 'Calendar', resource: { uri, mimeType: 'text/html;profile=mcp-app', text: 'private' } };
  assert.throws(() => createMcpHost(options).openApp(input));
  const host = createMcpHost({ ...options, proxyUrl: 'https://sandbox.example.test/' });
  assert.throws(() => host.openApp({ ...input, resource: { ...input.resource, mimeType: 'text/html' } }));
  const id = host.openApp(input);
  assert.deepEqual(host.getSnapshot().app, { id, title: 'Calendar' });
  const next = host.openApp(input);
  host.closeApp(id);
  assert.equal(host.getSnapshot().app?.id, next);
  host.closeApp(next);
  assert.equal(host.getSnapshot().app, null);
  assert.throws(() => host.mountApp(id, {} as HTMLElement, () => undefined));
});

test('the client advertises only enabled features and can bind the host handler directly', async () => {
  const local = createMcpHost(options);
  assert.deepEqual(local.capabilities, { elicitation: { form: {} } });
  const host = createMcpHost({ ...options, proxyUrl: 'https://sandbox.example.test/', urlOrigins: ['https://connect.example.test'] });
  assert.deepEqual(host.capabilities, {
    elicitation: { form: {}, url: {} },
    extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } },
  });
  const handle = host.onElicit;
  const abort = new AbortController();
  const result = handle({ params: form }, { signal: abort.signal });
  abort.abort();
  assert.deepEqual(await result, { action: 'cancel' });
  assert.throws(() => createMcpHost({ ...options, proxyUrl: 'http://example.test/' }));
  assert.throws(() => createMcpHost({ ...options, urlOrigins: ['https://connect.example.test/some/path'] }));
});
