import assert from 'node:assert/strict';
import { test } from 'node:test';

import { answerElicitation, initialElicitationValues, parseElicitation } from '../../src/mcp/elicitation.ts';

function form(properties: unknown, required: unknown = []) {
  const request = parseElicitation({ message: 'Choose', requestedSchema: { type: 'object', properties, required } });
  assert.equal(request.mode, 'form');
  return request;
}

test('absent mode means form, defaults are editable and only declared answers are returned', () => {
  const request = form({
    city: { type: 'string', title: 'Destination', description: 'Where to?', default: 'Bath' },
    nights: { type: 'integer', minimum: 1, maximum: 3, default: 1 },
    cost: { type: 'number', minimum: 0 },
    direct: { type: 'boolean', default: false },
    note: { type: 'string' },
  }, ['city', 'direct']);
  assert.equal(request.fields[0]?.label, 'Destination');
  assert.equal(request.fields[0]?.description, 'Where to?');
  assert.equal(request.fields[1]?.label, 'nights');
  assert.equal(request.fields[1]?.maximum, 3);
  assert.equal(request.fields[1]?.minimum, 1);
  assert.deepEqual(initialElicitationValues(request), { city: 'Bath', nights: '1', direct: false });
  assert.deepEqual(answerElicitation(request, { city: 'Rome', nights: '3', cost: '1.25', direct: false, note: ' ', hidden: 'ignored' }),
    { content: { city: 'Rome', nights: 3, cost: 1.25, direct: false } });
  assert.deepEqual(answerElicitation(request, { direct: true, city: 'Rome' }), { content: { city: 'Rome', direct: true } });
  assert.deepEqual(answerElicitation(request, { city: '', nights: '1.5', cost: '-0.1' }), { invalid: ['city', 'nights', 'cost', 'direct'] });
  assert.deepEqual(answerElicitation(request, { city: true, nights: '4', cost: '0xf', direct: 'false' }), { invalid: ['city', 'nights', 'cost', 'direct'] });
  for (const n of ['9007199254740993', '1e999', 'NaN', '0']) {
    assert.deepEqual(answerElicitation(request, { ...initialElicitationValues(request), nights: n }), { invalid: ['nights'] });
  }
});

test('explicit form can omit required and use a dictionary with no prototype', () => {
  const request = parseElicitation({
    mode: 'form', message: 'Choose', requestedSchema: {
      type: 'object', additionalProperties: false,
      properties: Object.assign(Object.create(null), { color: { type: 'string', enum: ['blue', 'green'] } }),
    },
  });
  assert.deepEqual(answerElicitation(request, {}), { content: {} });
  assert.deepEqual(answerElicitation(request, { color: 'green' }), { content: { color: 'green' } });
});

test('both generations of single select return identifiers, multiple choices are bounded unique lists', () => {
  const request = form({
    a: { type: 'string', enum: ['a', 'b'], enumNames: ['Apple', 'Berry'] },
    b: { type: 'string', oneOf: [{ const: 'p', title: 'Pear' }], default: 'p' },
    c: { type: 'array', minItems: 1, maxItems: 1, items: { type: 'string', enum: ['x', 'y'] }, default: ['x'] },
    d: { type: 'array', items: { anyOf: [{ const: 'y', title: 'Yes' }] } },
  }, ['c']);
  assert.deepEqual(request.fields[0]?.options[1], { value: 'b', label: 'Berry' });
  assert.deepEqual(request.fields[1]?.options[0], { value: 'p', label: 'Pear' });
  assert.deepEqual(request.fields[3]?.options[0], { value: 'y', label: 'Yes' });
  const first = initialElicitationValues(request);
  assert.deepEqual(first, { b: 'p', c: ['x'] });
  if (Array.isArray(first.c)) first.c.push('y');
  assert.deepEqual(initialElicitationValues(request), { b: 'p', c: ['x'] });
  assert.deepEqual(answerElicitation(request, { a: 'b', b: 'p', c: ['y'], d: ['y'] }), { content: { a: 'b', b: 'p', c: ['y'], d: ['y'] } });
  assert.deepEqual(answerElicitation(request, { a: 'Berry', b: 'z', c: ['x', 'y'], d: ['y', 'y'] }), { invalid: ['a', 'b', 'c', 'd'] });
  for (const c of [[], ['z'], 'x', true]) assert.deepEqual(answerElicitation(request, { c }), { invalid: ['c'] });
  assert.deepEqual(answerElicitation(request, { c: ['x'], d: [] }), { content: { c: ['x'] } });
});

test('formats are validated including leap days and date time offsets, lengths count Unicode code points', () => {
  const request = form({
    mark: { type: 'string', minLength: 1, maxLength: 1 },
    date: { type: 'string', format: 'date' },
    time: { type: 'string', format: 'date-time' },
    link: { type: 'string', format: 'uri' },
    email: { type: 'string', format: 'email' },
  });
  const values = { mark: '👍', date: '2028-02-29', time: '2026-03-25T13:42:00.500+01:00', link: 'https://example.test/', email: 'u@example.test' };
  assert.deepEqual(answerElicitation(request, values), { content: values });
  assert.deepEqual(answerElicitation(request, { mark: '👍a', date: '2026-02-29', time: '2026-03-25T13:42:00', link: 'relative', email: 'wrong' }),
    { invalid: ['mark', 'date', 'time', 'link', 'email'] });
  assert.deepEqual(answerElicitation(request, { date: 'abc', time: '2026-03-25T24:42:00Z' }), { invalid: ['date', 'time'] });
});

test('rejects malformed or unsafe mode, keys, defaults, unsupported constraints and ambiguous choices', () => {
  for (const params of [null, [], {}, { mode: 'other', message: 'Hi' }, { message: 'Hi', requestedSchema: { type: 'array' } },
    { message: 'Hi', url: 'https://example.test', requestedSchema: { type: 'object', properties: {} } }]) {
    assert.throws(() => parseElicitation(params), TypeError);
  }
  for (const name of ['', '__proto__', 'constructor', 'prototype', 'password', 'apiKey', 'access_token']) {
    assert.throws(() => form({ [name]: { type: 'string' } }), TypeError);
  }
  for (const required of ['x', ['y'], ['x', 'x'], [true]]) assert.throws(() => form({ x: { type: 'string' } }, required), TypeError);
  for (const field of [
    null, { type: 'object' }, { type: 'string', pattern: 'x' }, { type: 'integer', default: 1.5 },
    { type: 'boolean', title: 3 }, { type: 'boolean', default: 'yes' }, { type: 'number', default: '3' },
    { type: 'string', format: 'unknown' }, { type: 'string', minLength: -1 }, { type: 'string', maxLength: 1, default: 'long' },
    { type: 'number', minimum: 2, maximum: 1 }, { type: 'number', maximum: Infinity },
    { type: 'string', enum: [] }, { type: 'string', enum: ['a', 'a'] }, { type: 'string', enum: ['a'], enumNames: [] },
    { type: 'string', oneOf: [{ const: 'a' }] }, { type: 'string', enum: ['a'], default: 'b' },
    { type: 'array', items: { type: 'number' } }, { type: 'array', items: { anyOf: [] } },
    { type: 'array', items: { type: 'string', enum: ['a'] }, minItems: 2 },
  ]) assert.throws(() => form({ field }), TypeError);
});

test('URL mode keeps opaque IDs and never collects fields or accepts insecure destinations', () => {
  const input = { mode: 'url', message: 'Open settings', elicitationId: 'ref/42', url: 'https://example.test/settings?a=1' };
  const request = parseElicitation(input);
  assert.deepEqual(request, input);
  assert.deepEqual(initialElicitationValues(request), {});
  assert.deepEqual(answerElicitation(request, { extra: 'none' }), { content: {} });
  for (const url of ['http://example.test', 'https://u@example.test', '/relative', 'javascript:void(0)', 'https://example.test/\n']) {
    assert.throws(() => parseElicitation({ ...input, url }), TypeError);
  }
  assert.throws(() => parseElicitation({ ...input, requestedSchema: {} }), TypeError);
});
