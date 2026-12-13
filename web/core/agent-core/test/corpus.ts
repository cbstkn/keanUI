// The recorded streams of contracts/agent-stream/fixtures: the contract this package is held to.
import { readFileSync } from 'node:fs';

import type { Thread } from '../src/thread.ts';
import type { SequencedEvent } from '../src/wire.ts';

const FIXTURES = new URL('../../../../contracts/agent-stream/fixtures/', import.meta.url);

export interface Recording {
  readonly name: string;
  readonly title: string;
  readonly ends: 'closed' | 'truncated' | 'rejected';
  /** One-based lines that are wrong on purpose. */
  readonly invalidLines?: readonly number[];
}

const read = (file: string) => readFileSync(new URL(file, FIXTURES), 'utf8');

export const recordings: readonly Recording[] = (JSON.parse(read('index.json')) as { fixtures: Recording[] }).fixtures;

export function frames(name: string): SequencedEvent[] {
  return read(`${name}.jsonl`)
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as SequencedEvent);
}

export function golden(name: string): Thread {
  return JSON.parse(read(`${name}.golden.json`)) as Thread;
}

/** A recording as the bytes a server would send: one SSE event per frame, the sequence number as its id. */
export function sse(recording: readonly SequencedEvent[]): string {
  return recording.map((frame) => `id: ${frame.seq}\ndata: ${JSON.stringify(frame.event)}\n\n`).join('');
}
