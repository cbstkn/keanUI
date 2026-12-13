// A server-sent events parser for a byte stream read with fetch. EventSource
// cannot POST or send headers, so the run is read from a response body and the
// framing is ours to parse.

import { AgentCoreError } from './errors.ts';

export interface SseEvent {
  /** The `id:` field of this event, only when this event carried one. */
  readonly id?: string;
  readonly data: string;
}

export interface SseOptions {
  /**
   * The longest line, and the most data one event may gather, in characters of
   * decoded text. Past it the stream is refused (`malformed_frame`): a server
   * that never ends a line must not fill the memory. 8 MiB by default.
   */
  readonly maxEventSize?: number;
}

const LF = 10;
const CR = 13;

/**
 * Parses server-sent events from chunks of bytes cut anywhere: inside a line,
 * between a CR and its LF, inside one UTF-8 character.
 *
 * Follows the HTML standard's parsing rules, with one deliberate difference:
 * an event without its own `id:` has no id here, where the standard would hand
 * it the last one seen. The id is a sequence number, and an inherited one would
 * make a new frame look like a repeat of the previous.
 *
 * Each character is looked at once and a line is joined once, when it ends, so
 * the time grows with the size of the stream, however finely it is cut.
 * Throws `AgentCoreError` with code `malformed_frame` when a line or an event
 * passes the limit.
 */
export async function* parseSse(chunks: AsyncIterable<Uint8Array>, options: SseOptions = {}): AsyncGenerator<SseEvent, void, undefined> {
  const limit = options.maxEventSize ?? 8 * 1024 * 1024;
  const decoder = new TextDecoder('utf-8');
  const END = /[\r\n]/g;
  // The line being read, in the pieces it arrived in.
  let pieces: string[] = [];
  let length = 0;
  // A CR ended the last line of the previous chunk; a LF opening the next one belongs to it.
  let afterCr = false;
  let data: string[] | undefined;
  let size = 0;
  let id: string | undefined;
  const fits = (count: number) => {
    if (count > limit) throw new AgentCoreError('malformed_frame', 'a line or an event is longer than the limit');
    return count;
  };

  for await (const chunk of chunks) {
    const text = decoder.decode(chunk, { stream: true });
    if (text === '') continue;
    let start = afterCr && text.charCodeAt(0) === LF ? 1 : 0;
    afterCr = false;
    // The search for a line ending runs in the engine, not character by character here.
    END.lastIndex = start;
    for (let found = END.exec(text); found; found = END.exec(text)) {
      let at = found.index;
      const code = text.charCodeAt(at);
      fits(length + at - start);
      pieces.push(text.slice(start, at));
      const line = pieces.join('');
      pieces = [];
      length = 0;
      if (code === CR) {
        if (at + 1 === text.length) afterCr = true;
        else if (text.charCodeAt(at + 1) === LF) at++;
      }
      start = END.lastIndex = at + 1;

      if (line === '') {
        // A blank line dispatches what was gathered; an event with no data field is not one.
        if (data) yield id === undefined ? { data: data.join('\n') } : { id, data: data.join('\n') };
        data = undefined;
        size = 0;
        id = undefined;
        continue;
      }
      const colon = line.indexOf(':');
      if (colon === 0) continue; // a comment, such as a keep-alive
      const field = colon < 0 ? line : line.slice(0, colon);
      let value = colon < 0 ? '' : line.slice(colon + 1);
      if (value.charCodeAt(0) === 32) value = value.slice(1);
      if (field === 'data') {
        // The data of an event is its lines joined by a line feed: each one costs its length and one.
        size = fits(size + value.length + (data ? 1 : 0));
        (data ??= []).push(value);
      } else if (field === 'id' && !value.includes('\0')) id = value;
      // `event:` and `retry:` mean nothing to this protocol.
    }
    if (start < text.length) {
      length = fits(length + text.length - start);
      pieces.push(text.slice(start));
    }
  }
  // An event the stream ended in the middle of is discarded, as the standard says.
}

/** Reads a fetch response body as chunks, for browsers whose streams are not async iterable. */
export async function* readBody(body: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array, void, undefined> {
  const reader = body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    // Leaving early (a stop, an error downstream) must free the connection.
    await reader.cancel().catch(() => undefined);
  }
}
