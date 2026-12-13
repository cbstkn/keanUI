// The figures of a KPI tile, shared by both adapters: the sparkline's path and the texts of the value, the change and
// the trend. Both frameworks print these strings as they are, so they are held here character by character.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDelta, formatKpi, KPI_SPARKLINE_HEIGHT, KPI_SPARKLINE_WIDTH, kpiDirection, sparkline, trendSummary } from '../src/index.ts';

test('the sparkline has one size for both frameworks', () => {
  assert.equal(KPI_SPARKLINE_WIDTH, 120);
  assert.equal(KPI_SPARKLINE_HEIGHT, 32);
});

test('a sparkline spaces the values evenly and scales them between the lowest and the highest, inside an inset', () => {
  const { line, last } = sparkline([12, 31, 18, 28]);
  // x from 2 to 118 in three steps; y from 30 (lowest) to 2 (highest), every coordinate to two decimals at most.
  assert.equal(line, 'M2 30L40.67 2L79.33 21.16L118 6.42');
  assert.deepEqual(last, { x: 118, y: 6.42 });
});

test('every coordinate stays inside the view box', () => {
  const { line } = sparkline([5, -3, 1e6, 0.5, 42, 7]);
  for (const [, x, y] of line.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
    assert.ok(Number(x) >= 0 && Number(x) <= KPI_SPARKLINE_WIDTH, `x ${x}`);
    assert.ok(Number(y) >= 0 && Number(y) <= KPI_SPARKLINE_HEIGHT, `y ${y}`);
  }
});

test('equal values draw a flat line in the middle; fewer than two values draw nothing; values that are not numbers are left out', () => {
  assert.equal(sparkline([4, 4, 4]).line, 'M2 16L60 16L118 16');
  assert.deepEqual(sparkline([4]), { line: '', last: null });
  assert.deepEqual(sparkline([]), { line: '', last: null });
  assert.equal(sparkline([1, Number.NaN, 3, Number.POSITIVE_INFINITY]).line, 'M2 30L118 2');
});

test('a value in the language of the page: a number, a share or a short form', () => {
  assert.equal(formatKpi('it', 12045), '12.045');
  assert.equal(formatKpi('en', 12045), '12,045');
  assert.equal(formatKpi('en', 1204.567), '1,204.57');
  assert.equal(formatKpi('en', 0.425, 'percent'), '42.5%');
  assert.equal(formatKpi('it', 0.425, 'percent'), '42,5%');
  assert.equal(formatKpi('en', 1_540_000, 'compact'), '1.5M');
  // Intl puts a no-break space before the Italian short form.
  assert.equal(formatKpi('it', 1_540_000, 'compact'), '1,5\u00a0Mln');
});

test('a change carries the sign the locale gives, none for no change', () => {
  // The sign is Intl's (signDisplay: 'exceptZero'), never written by hand: both frameworks print what the locale gives.
  const expected = (locale: string, value: number, options: Intl.NumberFormatOptions) =>
    new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', maximumFractionDigits: 1, ...options }).format(value);
  assert.equal(formatDelta('en', 0.042, 'percent'), expected('en', 0.042, { style: 'percent' }));
  assert.equal(formatDelta('en', 0.042, 'percent'), '+4.2%');
  assert.equal(formatDelta('it', -12), expected('it', -12, {}));
  assert.equal(formatDelta('en', 0), '0');
  assert.equal(formatDelta('en', 2400, 'compact'), '+2.4K');
});

test('a change points up, down or nowhere, by its sign', () => {
  assert.equal(kpiDirection(0.3), 'up');
  assert.equal(kpiDirection(-2), 'down');
  assert.equal(kpiDirection(0), 'flat');
});

test('the trend is told in words: the lowest, the highest and the last value, formatted as the value is', () => {
  assert.deepEqual(trendSummary('it', [12045, 9800, 15020, 14100]), { min: '9800', max: '15.020', last: '14.100' });
  assert.deepEqual(trendSummary('en', [0.1, 0.25, Number.NaN, 0.2], 'percent'), { min: '10%', max: '25%', last: '20%' });
  assert.equal(trendSummary('en', [3]), null);
});
