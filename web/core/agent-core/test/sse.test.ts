import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { AgentCoreError } from '../src/errors.ts';
import { parseSse, readBody, type SseEvent } from '../src/sse.ts';

const encoder = new TextEncoder();

async function* each<T>(items: readonly T[]): AsyncGenerator<T> {
  for (const item of items) yield item;
}

async function collect(chunks: readonly Uint8Array[]): Promise<SseEvent[]> {
  const events: SseEvent[] = [];
  for await (const event of parseSse(each(chunks))) events.push(event);
  return events;
}

const parse = (text: string) => collect([encoder.encode(text)]);

/** Cuts bytes at the given offsets (any order, any repeats). */
function cut(bytes: Uint8Array, offsets: readonly number[]): Uint8Array[] {
  const points = [...new Set(offsets.map((offset) => offset % (bytes.length + 1)))].sort((a, b) => a - b);
  const chunks: Uint8Array[] = [];
  let from = 0;
  for (const point of [...points, bytes.length]) {
    chunks.push(bytes.slice(from, point));
    from = point;
  }
  return chunks;
}

describe('parseSse', () => {
  test('one event per blank line, with its id', async () => {
    assert.deepEqual(await parse('id: 1\ndata: {"a":1}\n\nid: 2\ndata: {"b":2}\n\n'), [
      { id: '1', data: '{"a":1}' },
      { id: '2', data: '{"b":2}' },
    ]);
  });

  test('an event without an id does not inherit the previous one', async () => {
    assert.deepEqual(await parse('id: 7\ndata: a\n\ndata: b\n\n'), [{ id: '7', data: 'a' }, { data: 'b' }]);
  });

  test('several data lines join with a line feed', async () => {
    assert.deepEqual(await parse('data: one\ndata: two\ndata:\n\n'), [{ data: 'one\ntwo\n' }]);
  });

  test('comments, event names and retry are ignored', async () => {
    assert.deepEqual(await parse(': keep-alive\n\nevent: message\nretry: 3000\ndata: x\n\n: bye\n'), [{ data: 'x' }]);
  });

  test('only one leading space is removed from a value, and a field needs no space', async () => {
    assert.deepEqual(await parse('data:  two spaces\n\ndata:none\n\n'), [{ data: ' two spaces' }, { data: 'none' }]);
  });

  test('a field name with no colon has an empty value', async () => {
    assert.deepEqual(await parse('data\n\n'), [{ data: '' }]);
  });

  test('a blank line with no data field dispatches nothing', async () => {
    assert.deepEqual(await parse('id: 3\n\n\n\ndata: x\n\n'), [{ data: 'x' }]);
  });

  test('an id holding a NUL is ignored', async () => {
    assert.deepEqual(await parse('id: 1\0\ndata: x\n\n'), [{ data: 'x' }]);
  });

  test('CR, LF and CRLF all end a line', async () => {
    const expected = [{ id: '1', data: 'a\nb' }, { data: 'c' }];
    for (const end of ['\n', '\r', '\r\n']) {
      assert.deepEqual(await parse(['id: 1', 'data: a', 'data: b', '', 'data: c', '', ''].join(end)), expected, JSON.stringify(end));
    }
  });

  test('a CRLF cut between its two bytes is one line ending, not a blank line', async () => {
    const events = await collect([encoder.encode('data: a\r'), encoder.encode('\ndata: b\r\n\r'), encoder.encode('\n')]);
    assert.deepEqual(events, [{ data: 'a\nb' }]);
  });

  test('a CR at the end of a chunk followed by text is a line ending on its own', async () => {
    assert.deepEqual(await collect([encoder.encode('data: a\r'), encoder.encode('\r'), encoder.encode('data: b\r\r')]), [
      { data: 'a' },
      { data: 'b' },
    ]);
  });

  test('a character cut inside its UTF-8 bytes is put back together', async () => {
    const bytes = encoder.encode('data: café \u{1f44d}\n\n');
    for (let at = 1; at < bytes.length; at++) {
      assert.deepEqual(await collect([bytes.slice(0, at), bytes.slice(at)]), [{ data: 'café \u{1f44d}' }], `cut at ${at}`);
    }
  });

  test('a byte order mark at the start is not part of the first field', async () => {
    assert.deepEqual(await collect([new Uint8Array([0xef, 0xbb]), new Uint8Array([0xbf]), encoder.encode('data: x\n\n')]), [{ data: 'x' }]);
  });

  test('an event the stream ends inside is discarded', async () => {
    assert.deepEqual(await parse('data: whole\n\ndata: half\n'), [{ data: 'whole' }]);
  });

  test('empty chunks change nothing', async () => {
    assert.deepEqual(await collect([new Uint8Array(), encoder.encode('data: x\r'), new Uint8Array(), encoder.encode('\n\n')]), [{ data: 'x' }]);
  });

  // The value of a field: any text without a line ending. A leading space would be eaten by the parser.
  const value = fc.string({ unit: 'grapheme', maxLength: 30 }).filter((text) => !/[\r\n\0]/.test(text) && !text.startsWith(' '));
  const event = fc.record({ id: fc.option(fc.nat({ max: 9999 }).map(String), { nil: undefined }), data: fc.array(value, { minLength: 1, maxLength: 3 }) });
  const stream = fc.array(event, { maxLength: 8 });
  const ending = fc.constantFrom('\n', '\r', '\r\n');

  function serialise(events: readonly { id: string | undefined; data: readonly string[] }[], end: string, keepAlive: boolean): string {
    return events
      .map((item) => [...(keepAlive ? [': keep-alive'] : []), ...(item.id === undefined ? [] : [`id: ${item.id}`]), ...item.data.map((line) => `data: ${line}`), '', ''].join(end))
      .join('');
  }
  const expected = (events: readonly { id: string | undefined; data: readonly string[] }[]) =>
    events.map((item) => (item.id === undefined ? { data: item.data.join('\n') } : { id: item.id, data: item.data.join('\n') }));

  test('property: any cut of the bytes gives the same events', async () => {
    await fc.assert(
      fc.asyncProperty(stream, ending, fc.boolean(), fc.array(fc.nat(), { maxLength: 40 }), async (events, end, keepAlive, offsets) => {
        const bytes = encoder.encode(serialise(events, end, keepAlive));
        assert.deepEqual(await collect(cut(bytes, offsets)), expected(events));
      }),
      { numRuns: 300 },
    );
  });

  test('property: one byte at a time gives the same events, whatever the line ending', async () => {
    await fc.assert(
      fc.asyncProperty(stream, ending, async (events, end) => {
        const bytes = encoder.encode(serialise(events, end, false));
        assert.deepEqual(await collect(Array.from(bytes, (byte) => new Uint8Array([byte]))), expected(events));
      }),
      { numRuns: 100 },
    );
  });

  test('property: line endings may change from line to line', async () => {
    await fc.assert(
      fc.asyncProperty(stream, fc.infiniteStream(ending), async (events, endings) => {
        const lines = serialise(events, '\n', false).split('\n').slice(0, -1);
        const text = lines.map((line) => line + String(endings.next().value)).join('');
        // A CR followed by a blank LF-terminated line reads as one CRLF: the rule below is the parser's own.
        const normal = text.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
        assert.deepEqual(await parse(text), await parse(normal));
      }),
      { numRuns: 200 },
    );
  });
});

describe('parseSse: size and time', () => {
  const refused = (error: unknown) => error instanceof AgentCoreError && error.code === 'malformed_frame';
  async function read(chunks: AsyncIterable<Uint8Array>, maxEventSize?: number): Promise<SseEvent[]> {
    const events: SseEvent[] = [];
    for await (const event of parseSse(chunks, maxEventSize === undefined ? {} : { maxEventSize })) events.push(event);
    return events;
  }

  test('a large event in small chunks is read in time that grows with its size, not its square', async () => {
    // Six mebibytes in pieces the size of a network packet: about four and a half thousand chunks.
    const piece = encoder.encode('x'.repeat(1400));
    const pieces = Math.ceil((6 * 1024 * 1024) / piece.length);
    async function* chunks() {
      yield encoder.encode('data: "');
      for (let index = 0; index < pieces; index++) yield piece;
      yield encoder.encode('"\n\n');
    }
    const started = performance.now();
    const [event] = await read(chunks());
    assert.equal(event?.data.length, pieces * piece.length + 2);
    assert.ok(performance.now() - started < 3000, `took ${Math.round(performance.now() - started)} ms`);
  });

  test('a line that never ends is refused once it passes the limit, and the rest is not read', async () => {
    let pulled = 0;
    async function* endless() {
      // Bounded only so that a parser without a limit ends this test instead of filling the memory.
      for (; pulled < 1000; pulled++) yield encoder.encode('x'.repeat(1024));
    }
    await assert.rejects(read(endless(), 64 * 1024), refused);
    assert.ok(pulled <= 65, `read ${pulled} chunks`);
  });

  test('data lines that never reach a blank line are refused at the limit', async () => {
    async function* endless() {
      for (let chunk = 0; chunk < 100; chunk++) yield encoder.encode('data: x\n'.repeat(1000));
    }
    await assert.rejects(read(endless(), 100_000), refused);
  });

  test('a complete line longer than the limit is refused even when it came in one chunk', async () => {
    await assert.rejects(read(each([encoder.encode(`: ${'x'.repeat(200)}\ndata: a\n\n`)]), 100), refused);
    assert.deepEqual(await read(each([encoder.encode(`data: ${'x'.repeat(94)}\n\n`)]), 100), [{ data: 'x'.repeat(94) }]);
  });

  test('the default limit is eight mebibytes of text', async () => {
    const at = 8 * 1024 * 1024;
    assert.deepEqual((await read(each([encoder.encode(`data:${'x'.repeat(at - 5)}\n\n`)])))[0]?.data.length, at - 5);
    await assert.rejects(read(each([encoder.encode(`data:${'x'.repeat(at)}\n\n`)])), refused);
  });

  test('property: events within the limit are read and one past it is refused, however the bytes are cut', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 32, max: 400 }).chain((limit) =>
          fc.record({
            limit: fc.constant(limit),
            sizes: fc.array(fc.oneof(fc.integer({ min: 0, max: limit - 16 }), fc.integer({ min: limit + 1, max: 3 * limit })), { maxLength: 6 }),
            lines: fc.integer({ min: 1, max: 3 }),
          }),
        ),
        fc.array(fc.nat(), { maxLength: 30 }),
        async ({ limit, sizes, lines }, offsets) => {
          // An event is `lines` data lines sharing its size: past the limit, the line or the event is too long.
          const events = sizes.map((size) => Array.from({ length: lines }, (_, line) => 'x'.repeat(Math.floor(size / lines) + (line < size % lines ? 1 : 0))));
          const text = events.map((data) => `${data.map((line) => `data: ${line}\n`).join('')}\n`).join('');
          const fits = sizes.findIndex((size) => size > limit);
          const expectedEvents = (fits < 0 ? events : events.slice(0, fits)).map((data) => ({ data: data.join('\n') }));
          const got: SseEvent[] = [];
          let error: unknown;
          try {
            for await (const event of parseSse(each(cut(encoder.encode(text), offsets)), { maxEventSize: limit })) got.push(event);
          } catch (caught) {
            error = caught;
          }
          assert.deepEqual(got, expectedEvents);
          assert.equal(error === undefined, fits < 0);
          if (error !== undefined) assert.ok(refused(error));
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('readBody', () => {
  test('yields the chunks of a response body and releases it when the reader leaves early', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(encoder.encode('data: x\n\n'));
      },
      cancel() {
        cancelled = true;
      },
    });
    for await (const event of parseSse(readBody(body))) {
      assert.deepEqual(event, { data: 'x' });
      break;
    }
    assert.equal(cancelled, true);
  });

  test('ends when the body ends', async () => {
    const body = new Response('data: a\n\ndata: b\n\n').body;
    assert.ok(body);
    const events: SseEvent[] = [];
    for await (const event of parseSse(readBody(body))) events.push(event);
    assert.deepEqual(events, [{ data: 'a' }, { data: 'b' }]);
  });
});
