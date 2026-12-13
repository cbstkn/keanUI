// What streaming costs. A deterministic answer of 50,000 characters arrives in
// chunks of 250: the median update stays under 2 ms, and the parser's work
// grows linearly with the text (closed blocks once, the open tail per update).
// The bounds are generous; the measured numbers are printed. The measure runs
// in its own process, without the coverage instrumentation of the test run, and
// after the other test files (`pnpm test` runs this file last, alone): run beside
// them on a small machine it measures their contention, not the stream.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

interface Run {
  readonly work: number;
  readonly updates: number;
  readonly median: number;
  readonly max: number;
  readonly total: number;
}

test('a 50,000-character answer in 250-character chunks: median update under 2 ms, parse work linear', () => {
  const env = { ...process.env };
  delete env['NODE_V8_COVERAGE'];
  const output = execFileSync(process.execPath, [fileURLToPath(new URL('performance.run.ts', import.meta.url))], { env, encoding: 'utf8' });
  const { length, half, full } = JSON.parse(output) as { length: number; half: Run; full: Run };
  console.log(
    `stream: ${full.updates} updates, median ${full.median.toFixed(3)} ms, max ${full.max.toFixed(2)} ms, total ${full.total.toFixed(1)} ms; ` +
      `parser read ${full.work} characters (${(full.work / length).toFixed(2)} per character; half the text: ${half.work})`,
  );
  assert.equal(length, 50_000);
  assert.ok(full.median < 2, `median ${full.median} ms`);
  assert.ok(full.work <= 5 * length, `parse work ${full.work}`);
  assert.ok(full.work / half.work < 2.5, `work grows faster than the text: ${half.work} then ${full.work}`);
});
