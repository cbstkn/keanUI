import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dateFormatter, formatDate, formatReference, message } from '../src/index.ts';

test('formats Italian and English dates and instants in the supplied locale', () => {
  const instant = new Date('2026-10-05T10:00:00Z');
  assert.equal(dateFormatter('it-IT', false, 'UTC').format(instant), '05/10/2026');
  assert.equal(dateFormatter('en-GB', false, 'UTC').format(instant), '5 Oct 2026');
  assert.equal(dateFormatter('en-GB', true, 'UTC').format(instant), '5 Oct 2026, 10:00');
  assert.equal(dateFormatter('en').resolvedOptions().timeZone, new Intl.DateTimeFormat().resolvedOptions().timeZone);
});

test('keeps calendar dates in UTC and gives an explicit zone priority for instants', () => {
  const instant = '2026-10-05T22:30:00Z';
  assert.equal(formatDate('2026-10-05', 'it', false, undefined, 'America/New_York'), '05/10/2026');
  assert.equal(formatDate(instant, 'it', true, undefined, 'Europe/Rome'), '6 ott 2026, 00:30');
  assert.equal(formatDate(instant, 'it', true, 'UTC', 'Europe/Rome'), '5 ott 2026, 22:30');
});

test('preserves a readable reference and resolves internal identifiers with caller-supplied labels', () => {
  const id = '3f2b8c1e-9a4d-4f6b-8e2a-1c5d7e9f0a3b';
  const person = { id, name: 'Sample User' };
  assert.equal(formatReference(undefined, person, message), 'n/a');
  assert.equal(formatReference('ORD-2026-0042', person, message), 'ORD-2026-0042');
  assert.equal(formatReference(id, person, message), 'Sample User');
  assert.equal(formatReference(id.toUpperCase(), person, message), 'A user');
  assert.equal(formatReference(id, null, message), 'Name not available');
});

test('formats a count in the language of the page, the same in both frameworks', async () => {
  const { formatNumber } = await import('../src/index.ts');
  assert.equal(formatNumber('it', 12345), '12.345');
  assert.equal(formatNumber('en', 12345), '12,345');
  assert.equal(formatNumber('it', 7), '7');
});
