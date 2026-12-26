import assert from 'node:assert/strict';
import { test } from 'node:test';

import { areaChart } from '../src/index.ts';

const points = (...values: number[]) => values.map((value, index) => ({ label: `${index + 1}`, value }));

test('a step chart gives every value its own width, the last one too', () => {
  // The view box is 1000 by 300 with 12 left above the highest value.
  assert.equal(areaChart(points(50, 100), 'step').line, 'M0 156H500V12H1000');
});

test('a line chart joins the values from edge to edge', () => {
  assert.equal(areaChart(points(0, 100), 'line').line, 'M0 300L1000 12');
});

test('the area closes on zero, also when values go below it', () => {
  assert.equal(areaChart(points(50, 100), 'step').area, 'M0 156H500V12H1000V300H0Z');
  assert.equal(areaChart(points(100, -100), 'line').area, 'M0 12L1000 300V156H0Z');
});

test('at most four labels name the axis, the first and the last always', () => {
  assert.deepEqual(areaChart(points(...Array.from({ length: 24 }, (_, i) => i)), 'step').ticks, ['1', '9', '16', '24']);
  assert.deepEqual(areaChart(points(1, 2), 'step').ticks, ['1', '2']);
});

test('fewer than two finite values draw nothing, and equal values stay a flat area', () => {
  assert.deepEqual(areaChart(points(4, Number.NaN), 'step'), { line: '', area: '', ticks: [] });
  assert.equal(areaChart(points(0, 0), 'line').line, 'M0 300L1000 300');
});
