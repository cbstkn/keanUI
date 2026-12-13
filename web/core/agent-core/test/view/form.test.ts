// The form of a question the run asks: drawn from a flat schema, else none, and the answer it gives.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { JsonObject } from '../../src/index.ts';
import { flatFields, formAnswer, readJson, type FormField } from '../../src/view/index.ts';

const SCHEMA: JsonObject = {
  type: 'object',
  required: ['city', 'nights', 7],
  properties: {
    city: { type: 'string', title: 'City' },
    nights: { type: 'integer', title: '  ' },
    budget: { type: 'number' },
    breakfast: { type: 'boolean' },
    room: { enum: ['single', 'double', null] },
  },
};

describe('flatFields', () => {
  test('draws one field for each property of a flat object, in order, with its title or its name', () => {
    assert.deepEqual(flatFields(SCHEMA), [
      { name: 'city', label: 'City', kind: 'string', required: true, options: [] },
      { name: 'nights', label: 'nights', kind: 'integer', required: true, options: [] },
      { name: 'budget', label: 'budget', kind: 'number', required: false, options: [] },
      { name: 'breakfast', label: 'breakfast', kind: 'boolean', required: false, options: [] },
      { name: 'room', label: 'room', kind: 'enum', required: false, options: ['single', 'double', null] },
    ]);
  });

  test('a list of required names that is not a list requires nothing', () => {
    assert.ok(flatFields({ ...SCHEMA, required: 'city' })?.every((field) => !field.required));
  });

  test('anything that is not a flat object of known kinds has no form', () => {
    const cases: readonly (JsonObject | undefined)[] = [
      undefined,
      { type: 'array' },
      { type: 'object' },
      { type: 'object', properties: [] },
      { type: 'object', properties: {} },
      { type: 'object', properties: { a: 'text' } },
      { type: 'object', properties: { a: { type: 'object' } } },
      { type: 'object', properties: { a: { type: ['string', 'null'] } } },
      { type: 'object', properties: { a: { enum: [] } } },
      { type: 'object', properties: { a: { enum: [{ nested: true }] } } },
    ];
    for (const schema of cases) assert.equal(flatFields(schema), null, JSON.stringify(schema));
  });
});

describe('formAnswer', () => {
  const fields = flatFields(SCHEMA) as readonly FormField[];

  test('reads each field as its kind: trimmed text, numbers, a checkbox, the choice whose text was picked', () => {
    assert.deepEqual(formAnswer(fields, { city: ' Lyon ', nights: '3', budget: '120.5', breakfast: true, room: 'double' }), {
      payload: { city: 'Lyon', nights: 3, budget: 120.5, breakfast: true, room: 'double' },
    });
  });

  test('leaves out an empty optional field and sends an unticked box as false', () => {
    assert.deepEqual(formAnswer(fields, { city: 'Lyon', nights: '2', budget: ' ' }), { payload: { city: 'Lyon', nights: 2, breakfast: false } });
  });

  test('names every field that is missing or not what its kind reads', () => {
    assert.deepEqual(formAnswer(fields, { nights: '2.5', budget: 'cheap', room: 'suite' }), { invalid: ['city', 'nights', 'budget', 'room'] });
    assert.deepEqual(formAnswer(fields, { city: 'Lyon', nights: 'Infinity' }), { invalid: ['nights'] });
  });

  test('a choice of null is picked by its text', () => {
    assert.deepEqual(formAnswer(fields, { city: 'Lyon', nights: '1', room: 'null' }), { payload: { city: 'Lyon', nights: 1, breakfast: false, room: null } });
  });
});

test('readJson reads JSON text and gives nothing for anything else', () => {
  assert.deepEqual(readJson('{"a":[1,true,null]}'), { a: [1, true, null] });
  assert.equal(readJson('{a:'), undefined);
});
