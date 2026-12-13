import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';

import { createThread } from '../src/controller.ts';
import { agUiHttpTransport } from '../src/transport.ts';

import { frames, sse } from './corpus.ts';

test('HTTP resumes a partial SSE reply exactly once without posting a second run', { timeout: 10000 }, async (t) => {
  const events = frames('plain-text');
  const requests: string[] = [];
  const server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    request.resume();
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    // The first HTTP response ends successfully before the model has finished.
    response.end(sse(requests.length === 1 ? events.slice(0, 3) : events.slice(3)));
  });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const transport = agUiHttpTransport({ baseUrl: `http://127.0.0.1:${address.port}/api` });
  const ids = ['r1', 'u1'];
  const controller = createThread({ threadId: 't1', transport, idGenerator: () => ids.shift() ?? assert.fail('unexpected id'), retry: { attempts: 1, delayMs: 0 } });
  const seen: string[] = [];
  const unsubscribe = controller.subscribe(() => {
    const { run, messages } = controller.getSnapshot();
    const part = messages['turn:r1']?.parts[0];
    if (part?.type === 'text') seen.push(`${run.status}:${part.text}`);
  });
  t.after(unsubscribe);
  await controller.send({ text: 'What is the notice period?' });
  assert.deepEqual(requests, ['POST /api/agent/threads/t1/runs', 'GET /api/agent/threads/t1/runs/r1/events?after=3']);
  assert.ok(seen.includes('streaming:The notice period '));
  assert.ok(seen.includes('reconnecting:The notice period '));
  assert.equal(seen.at(-1), 'idle:The notice period is thirty days.');
});
