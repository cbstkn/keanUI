import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

import { AgentCoreError } from '../src/errors.ts';
import { agUiHttpTransport, fakeTransport, manualClock, systemClock } from '../src/transport.ts';
import type { RunInput, SequencedEvent } from '../src/wire.ts';

import { frames, sse } from './corpus.ts';

const never = new AbortController().signal;
const input: RunInput = { threadId: 't 1', runId: 'r/1', messages: [] };

async function all<T>(stream: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of stream) items.push(item);
  return items;
}

interface Request {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}
/** A fetch that records what it was asked and answers from a list. */
function server(...responses: Response[]) {
  const requests: Request[] = [];
  const fetch = (async (url: string | URL | globalThis.Request, init: RequestInit = {}) => {
    requests.push({ url: String(url), method: init.method ?? 'GET', headers: Object.fromEntries(new Headers(init.headers)), body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined });
    const response = responses.shift();
    assert.ok(response, 'an unexpected request');
    return response;
  }) as typeof globalThis.fetch;
  return { fetch, requests };
}
const stream = (body: string, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
const problem = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/problem+json' } });

async function rejects(work: Promise<unknown>, code: string, status?: number): Promise<AgentCoreError> {
  try {
    await work;
  } catch (error) {
    assert.ok(error instanceof AgentCoreError, String(error));
    assert.equal(error.code, code);
    assert.equal(error.status, status);
    return error;
  }
  return assert.fail('expected a rejection');
}

describe('agUiHttpTransport', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  test('run posts the input and yields each frame with the sequence number of its id', async () => {
    const recording = frames('plain-text');
    const { fetch, requests } = server(stream(sse(recording)));
    const transport = agUiHttpTransport({ baseUrl: '/api/', fetch, headers: async () => ({ Authorization: 'Bearer synthetic' }) });
    assert.deepEqual(await all(transport.run(input, never)), recording);
    assert.deepEqual(requests, [
      {
        url: '/api/agent/threads/t%201/runs',
        method: 'POST',
        headers: { accept: 'text/event-stream', authorization: 'Bearer synthetic', 'content-type': 'application/json' },
        body: input,
      },
    ]);
  });

  test('frames without an id are numbered as they arrive, from 1 for a run and after the last for a replay', async () => {
    const body = 'data: {"type":"A"}\n\n: keep-alive\n\ndata: {"type":"B"}\n\n';
    const { fetch } = server(stream(body), stream(body));
    const transport = agUiHttpTransport({ baseUrl: '', fetch });
    assert.deepEqual((await all(transport.run(input, never))).map((frame) => frame.seq), [1, 2]);
    assert.deepEqual((await all(transport.resume('t1', 'r1', 7, never))).map((frame) => frame.seq), [8, 9]);
  });

  test('replay asks for the frames after a sequence number and yields nothing on 204', async () => {
    const { fetch, requests } = server(new Response(null, { status: 204 }), stream('id: 5\ndata: {"type":"X"}\n\n'));
    const transport = agUiHttpTransport({ baseUrl: 'https://example.test/api', fetch });
    assert.deepEqual(await all(transport.resume('t1', 'r/1', 4, never)), []);
    assert.deepEqual(await all(transport.resume('t1', 'r/1', 4, never)), [{ seq: 5, event: { type: 'X' } }]);
    assert.equal(requests[0]?.url, 'https://example.test/api/agent/threads/t1/runs/r%2F1/events?after=4');
    assert.equal(requests[0]?.method, 'GET');
    assert.equal(requests[0]?.headers['content-type'], undefined);
  });

  test('a refusal before the stream is an error with the status and the problem body', async () => {
    const body = { type: 'about:blank', title: 'Conflict', status: 409, code: 'run_active' };
    const { fetch } = server(problem(409, body), new Response('nope', { status: 500 }));
    const transport = agUiHttpTransport({ baseUrl: '', fetch });
    const error = await rejects(all(transport.run(input, never)), 'rejected', 409);
    assert.deepEqual(error.problem, body);
    assert.equal(error.message, 'HTTP 409');
    assert.equal((await rejects(all(transport.run(input, never)), 'rejected', 500)).problem, undefined);
  });

  test('a problem body that is not JSON after all is left out', async () => {
    const { fetch } = server(new Response('<html>', { status: 502, headers: { 'Content-Type': 'application/json' } }));
    const error = await rejects(all(agUiHttpTransport({ baseUrl: '', fetch }).run(input, never)), 'rejected', 502);
    assert.equal(error.problem, undefined);
  });

  test('a success that is not an event stream is refused: 200 alone proves nothing', async () => {
    const { fetch } = server(new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }), new Response('plain', { status: 200, headers: {} }));
    const transport = agUiHttpTransport({ baseUrl: '', fetch });
    await rejects(all(transport.run(input, never)), 'rejected', 200);
    await rejects(all(transport.run(input, never)), 'rejected', 200);
  });

  test('a frame that is not JSON is malformed', async () => {
    const { fetch } = server(stream('id: 1\ndata: {"type":\n\n'));
    await rejects(all(agUiHttpTransport({ baseUrl: '', fetch }).run(input, never)), 'malformed_frame');
  });

  test('a frame larger than the limit is malformed, and the limit is the application\'s to set', async () => {
    const big = `id: 1\ndata: {"type":"RUN_STARTED","threadId":"t1","runId":"${'r'.repeat(100)}"}\n\n`;
    const { fetch } = server(stream(big), stream(big));
    await rejects(all(agUiHttpTransport({ baseUrl: '', fetch, maxFrameSize: 100 }).run(input, never)), 'malformed_frame');
    assert.equal((await all(agUiHttpTransport({ baseUrl: '', fetch }).run(input, never))).length, 1);
  });

  test('cancel posts to the run and reports a refusal', async () => {
    const { fetch, requests } = server(new Response(null, { status: 202 }), problem(403, { title: 'Forbidden' }));
    const transport = agUiHttpTransport({ baseUrl: '/api', fetch });
    await transport.cancel('t1', 'r1');
    assert.deepEqual([requests[0]?.method, requests[0]?.url], ['POST', '/api/agent/threads/t1/runs/r1/cancel']);
    await rejects(transport.cancel('t1', 'r1'), 'rejected', 403);
  });

  test('the active run is its id, or nothing when the server has none or does not know the thread', async () => {
    const { fetch, requests } = server(
      new Response('{"runId":"r9","lastSeq":12}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      new Response(null, { status: 204 }),
      problem(404, { title: 'Not found' }),
      problem(500, { title: 'Broken' }),
      new Response('{"run":"r9"}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
    const transport = agUiHttpTransport({ baseUrl: '/api', fetch });
    assert.ok(transport.activeRun);
    assert.deepEqual(await transport.activeRun('t1'), { runId: 'r9' });
    assert.equal(await transport.activeRun('t1'), null);
    assert.equal(await transport.activeRun('t1'), null);
    await rejects(transport.activeRun('t1'), 'rejected', 500);
    await rejects(transport.activeRun('t1'), 'malformed_frame');
    await rejects(transport.activeRun('t1'), 'malformed_frame');
    assert.equal(requests[0]?.url, '/api/agent/threads/t1/active-run');
  });

  test('without a fetch of its own it uses the global one, looked up at call time', async () => {
    const transport = agUiHttpTransport({ baseUrl: '' });
    const { fetch, requests } = server(stream(''));
    globalThis.fetch = fetch;
    assert.deepEqual(await all(transport.run(input, never)), []);
    assert.equal(requests.length, 1);
  });

  test('a response without a body yields nothing', async () => {
    const empty = new Response(null, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
    const { fetch } = server(empty);
    assert.deepEqual(await all(agUiHttpTransport({ baseUrl: '', fetch }).run(input, never)), []);
  });
});

describe('fakeTransport', () => {
  const two = frames('approval-single');

  test('each run plays the next run of the recording', async () => {
    const transport = fakeTransport(two);
    const first = await all(transport.run(input, never));
    const second = await all(transport.run(input, never));
    assert.deepEqual([...first, ...second], two);
    assert.equal((first.at(-1)?.event as { type: string }).type, 'RUN_FINISHED');
    assert.deepEqual(await all(transport.run(input, never)), []);
    assert.deepEqual(transport.calls.map((call) => call.method), ['run', 'run', 'run']);
  });

  test('resume plays a run from its log after a sequence number, each frame once', async () => {
    const transport = fakeTransport(frames('duplicate-replay'));
    assert.deepEqual((await all(transport.resume('t1', 'r1', 3, never))).map((frame) => frame.seq), [4, 5, 6, 7, 8]);
    assert.deepEqual(await all(transport.resume('t1', 'unknown', 0, never)), []);
    assert.deepEqual(transport.calls[0], { method: 'resume', threadId: 't1', runId: 'r1', afterSeq: 3 });
  });

  test('the first run can be cut short once, as a lost connection', async () => {
    const transport = fakeTransport(frames('plain-text'), { dropAfter: 2 });
    assert.equal((await all(transport.run(input, never))).length, 2);
    assert.equal((await all(transport.resume('t1', 'r1', 2, never))).length, 4);
  });

  test('the first run can be refused once', async () => {
    const refusal = new AgentCoreError('rejected', 'HTTP 503', { status: 503 });
    const transport = fakeTransport(frames('plain-text'), { reject: refusal });
    await assert.rejects(all(transport.run(input, never)), refusal);
    assert.equal((await all(transport.run(input, never))).length, 6);
  });

  test('a manual clock holds the stream between frames', async () => {
    const clock = manualClock(1000);
    const transport = fakeTransport(frames('plain-text'), { clock, delayMs: 10 });
    const seen: SequencedEvent[] = [];
    const done = (async () => {
      for await (const frame of transport.run(input, never)) seen.push(frame);
    })();
    await clock.advance(0);
    assert.equal(seen.length, 0);
    await clock.advance(25);
    assert.equal(seen.length, 2);
    assert.equal(clock.now(), 1025);
    await clock.advance(1000);
    await done;
    assert.equal(seen.length, 6);
  });

  test('an abort ends a held stream with an AbortError', async () => {
    const clock = manualClock();
    const abort = new AbortController();
    const transport = fakeTransport(frames('plain-text'), { clock, delayMs: 10 });
    const done = all(transport.run(input, abort.signal));
    await clock.advance(10);
    abort.abort();
    await assert.rejects(done, { name: 'AbortError' });
  });

  test('a run can wait at a frame until cancel is called', async () => {
    const transport = fakeTransport(frames('cancelled'), { holdAt: 7 });
    const seen: number[] = [];
    const done = (async () => {
      for await (const frame of transport.run(input, never)) seen.push(frame.seq);
    })();
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.deepEqual(seen, [1, 2, 3, 4, 5, 6]);
    await transport.cancel('t1', 'r1');
    await done;
    assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8]);
  });

  test('the active run is what the timing says', async () => {
    assert.equal(await fakeTransport([]).activeRun?.('t1'), null);
    assert.deepEqual(await fakeTransport([], { activeRunId: 'r1' }).activeRun?.('t1'), { runId: 'r1' });
  });

  test('a stream aborted between two frames stops there', async () => {
    const abort = new AbortController();
    const transport = fakeTransport(frames('plain-text'));
    const seen: number[] = [];
    await assert.rejects(async () => {
      for await (const frame of transport.run(input, abort.signal)) {
        seen.push(frame.seq);
        abort.abort();
      }
    }, { name: 'AbortError' });
    assert.deepEqual(seen, [1]);
  });
});

describe('clocks', () => {
  test('the system clock sleeps and tells the time', async () => {
    const before = systemClock.now();
    await systemClock.sleep(2);
    assert.ok(systemClock.now() >= before);
  });

  test('the system clock stops sleeping when aborted, before or during', async () => {
    const abort = new AbortController();
    const sleeping = systemClock.sleep(60_000, abort.signal);
    abort.abort();
    await assert.rejects(sleeping, { name: 'AbortError' });
    await assert.rejects(systemClock.sleep(60_000, abort.signal), { name: 'AbortError' });
  });

  test('a manual clock wakes sleepers in the order they fall due, and lets a woken one sleep again', async () => {
    const clock = manualClock();
    const order: string[] = [];
    void clock.sleep(30).then(() => order.push('late'));
    void clock
      .sleep(10)
      .then(() => (order.push('early'), clock.sleep(10)))
      .then(() => order.push('again'));
    await clock.advance(25);
    assert.deepEqual(order, ['early', 'again']);
    await clock.advance(5);
    await clock.advance(0);
    assert.deepEqual(order, ['early', 'again', 'late']);
  });

  test('a manual clock forgets a sleeper whose signal aborts', async () => {
    const clock = manualClock();
    const abort = new AbortController();
    const sleeping = clock.sleep(10, abort.signal);
    abort.abort();
    await assert.rejects(sleeping, { name: 'AbortError' });
    await assert.rejects(clock.sleep(10, abort.signal), { name: 'AbortError' });
    await clock.advance(20);
  });
});
