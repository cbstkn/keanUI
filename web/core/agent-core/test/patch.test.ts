import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { applyPatch } from '../src/patch.ts';
import type { Json, PatchOperation } from '../src/wire.ts';

function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}
const apply = (document: Json, ...patch: PatchOperation[]) => applyPatch(freeze(document), patch);
const ok = (document: Json, ...patch: PatchOperation[]) => {
  const result = apply(document, ...patch);
  assert.ok(result.ok, JSON.stringify(result));
  return result.value;
};
const fails = (document: Json, ...patch: PatchOperation[]) => {
  const result = apply(document, ...patch);
  assert.ok(!result.ok);
  return result.failedAt;
};

describe('applyPatch (RFC 6902)', () => {
  test('add: a member, a replacement of a member, a list element, the end of a list, the whole document', () => {
    assert.deepEqual(ok({ a: 1 }, { op: 'add', path: '/b', value: 2 }), { a: 1, b: 2 });
    assert.deepEqual(ok({ a: 1, z: 0 }, { op: 'add', path: '/a', value: 2 }), { a: 2, z: 0 });
    assert.deepEqual(ok([1, 3], { op: 'add', path: '/1', value: 2 }), [1, 2, 3]);
    assert.deepEqual(ok([1], { op: 'add', path: '/-', value: 2 }), [1, 2]);
    assert.deepEqual(ok([1], { op: 'add', path: '/1', value: 2 }), [1, 2]);
    assert.deepEqual(ok({ a: 1 }, { op: 'add', path: '', value: [0] }), [0]);
    assert.deepEqual(ok({ a: { b: [{}] } }, { op: 'add', path: '/a/b/0/c', value: null }), { a: { b: [{ c: null }] } });
  });

  test('remove and replace need the target to exist', () => {
    assert.deepEqual(ok({ a: 1, b: 2 }, { op: 'remove', path: '/a' }), { b: 2 });
    assert.deepEqual(ok([1, 2, 3], { op: 'remove', path: '/1' }), [1, 3]);
    assert.deepEqual(ok({ a: 1, b: 2 }, { op: 'replace', path: '/a', value: 9 }), { a: 9, b: 2 });
    assert.deepEqual(ok([1, 2], { op: 'replace', path: '/0', value: 9 }), [9, 2]);
    assert.deepEqual(ok({ a: 1 }, { op: 'replace', path: '', value: 'whole' }), 'whole');
    assert.equal(fails({ a: 1 }, { op: 'remove', path: '/b' }), 0);
    assert.equal(fails({ a: 1 }, { op: 'replace', path: '/b', value: 1 }), 0);
    assert.equal(fails([1], { op: 'remove', path: '/1' }), 0);
    assert.equal(fails([1], { op: 'replace', path: '/-', value: 1 }), 0);
    assert.equal(fails({ a: 1 }, { op: 'remove', path: '' }), 0);
  });

  test('move and copy', () => {
    assert.deepEqual(ok({ a: { x: 1 }, b: {} }, { op: 'move', from: '/a/x', path: '/b/y' }), { a: {}, b: { y: 1 } });
    assert.deepEqual(ok([1, 2, 3], { op: 'move', from: '/0', path: '/2' }), [2, 3, 1]);
    assert.deepEqual(ok({ a: [1] }, { op: 'copy', from: '/a', path: '/b' }), { a: [1], b: [1] });
    assert.deepEqual(ok({ a: 1 }, { op: 'move', from: '/a', path: '/a' }), { a: 1 });
    assert.equal(fails({ a: { b: 1 } }, { op: 'move', from: '/a', path: '/a/b/c' }), 0);
    assert.equal(fails({ a: 1 }, { op: 'move', from: '/missing', path: '/b' }), 0);
    assert.equal(fails({ a: 1 }, { op: 'copy', from: '/missing', path: '/b' }), 0);
    assert.equal(fails({ a: 1, b: 2 }, { op: 'move', from: '/a', path: '/b/c' }), 0);
  });

  test('test compares values, whatever the order of their keys', () => {
    const document = { a: { x: 1, y: [1, { z: null }] }, n: 0 };
    assert.equal(ok(document, { op: 'test', path: '/a', value: { y: [1, { z: null }], x: 1 } }), document);
    assert.equal(ok(document, { op: 'test', path: '', value: document }), document);
    for (const value of [{ x: 1 }, { x: 1, y: [1, { z: 0 }] }, { x: 1, y: [1] }, { x: 1, y: { 0: 1, 1: { z: null } } }, { x: 1, w: [1, { z: null }] }, [1], null, 'a']) {
      assert.equal(fails(document, { op: 'test', path: '/a', value: value as Json }), 0, JSON.stringify(value));
    }
    assert.equal(fails(document, { op: 'test', path: '/missing', value: 1 }), 0);
    assert.equal(fails(document, { op: 'test', path: '/n', value: null }), 0);
  });

  test('a pointer escapes `/` as ~1 and `~` as ~0, and names the empty key', () => {
    assert.deepEqual(ok({ 'a/b': 1, 'm~n': 2, '': 3 }, { op: 'replace', path: '/a~1b', value: 0 }, { op: 'replace', path: '/m~0n', value: 0 }, { op: 'replace', path: '/', value: 0 }), { 'a/b': 0, 'm~n': 0, '': 0 });
    assert.deepEqual(ok({ '~1': 1 }, { op: 'remove', path: '/~01' }), {});
  });

  test('a list index is digits without a leading zero, inside the list', () => {
    for (const path of ['/01', '/1.0', '/-1', '/x', '/3', '/']) assert.equal(fails([1, 2], { op: 'replace', path, value: 0 }), 0, path);
    assert.equal(fails([1, 2], { op: 'add', path: '/3', value: 0 }), 0);
  });

  test('a path through something that is not a container fails', () => {
    assert.equal(fails({ a: 1 }, { op: 'add', path: '/a/b', value: 1 }), 0);
    assert.equal(fails({ a: null }, { op: 'add', path: '/a/b', value: 1 }), 0);
    assert.equal(fails({ a: 'text' }, { op: 'add', path: '/a/0/b', value: 1 }), 0);
    assert.equal(fails({}, { op: 'add', path: '/a/b/c', value: 1 }), 0);
    assert.equal(fails('text', { op: 'add', path: '/a', value: 1 }), 0);
  });

  test('inherited members are not members, and the prototype cannot be written', () => {
    assert.equal(fails({}, { op: 'test', path: '/constructor', value: 1 }), 0);
    assert.equal(fails({}, { op: 'remove', path: '/toString' }), 0);
    assert.equal(fails({}, { op: 'add', path: '/__proto__', value: { polluted: true } }), 0);
    assert.equal(fails({}, { op: 'add', path: '/__proto__/polluted', value: true }), 0);
    assert.equal(({} as Record<string, unknown>)['polluted'], undefined);
    assert.deepEqual(ok({}, { op: 'add', path: '/constructor', value: 1 }), { constructor: 1 });
  });

  test('a null in a list is a value like any other: test, copy and move reach it', () => {
    assert.deepEqual(ok({ a: [null] }, { op: 'test', path: '/a/0', value: null }), { a: [null] });
    assert.deepEqual(ok({ a: [null] }, { op: 'copy', from: '/a/0', path: '/b' }), { a: [null], b: null });
    assert.deepEqual(ok({ a: [1, null] }, { op: 'move', from: '/a/1', path: '/c' }), { a: [1], c: null });
    assert.equal(fails({ a: [null] }, { op: 'test', path: '/a/1', value: null }), 0);
  });

  test('a path or a value nested deeper than the limit fails the patch, not the stack', () => {
    const nest = (depth: number, inner: Json, list = false): Json => {
      let value = inner;
      for (let level = 0; level < depth; level++) value = list ? [value] : { a: value };
      return value;
    };
    // Called directly: the freezing helper of these tests would itself run out of stack.
    assert.deepEqual(applyPatch(nest(12_000, 1), [{ op: 'replace', path: '/a'.repeat(12_000), value: 2 }]), { ok: false, failedAt: 0 });
    assert.deepEqual(applyPatch(nest(12_000, 1), [{ op: 'copy', from: '/a'.repeat(12_000), path: '/b' }]), { ok: false, failedAt: 0 });
    assert.deepEqual(applyPatch({ a: nest(12_000, 1, true) }, [{ op: 'test', path: '/a', value: nest(12_000, 1, true) }]), { ok: false, failedAt: 0 });
    // Within the limit, depth is no reason to fail.
    assert.deepEqual(ok(nest(100, 1), { op: 'replace', path: '/a'.repeat(100), value: 2 }), nest(100, 2));
    assert.deepEqual(ok({ a: nest(100, 1, true) }, { op: 'test', path: '/a', value: nest(100, 1, true) }), { a: nest(100, 1, true) });
  });

  test('a patch is all or nothing, and says which operation failed', () => {
    const document = freeze({ list: [1], n: 0 });
    const result = applyPatch(document, [
      { op: 'add', path: '/list/-', value: 2 },
      { op: 'replace', path: '/n', value: 1 },
      { op: 'test', path: '/n', value: 0 },
    ]);
    assert.deepEqual(result, { ok: false, failedAt: 2 });
    assert.deepEqual(document, { list: [1], n: 0 });
    assert.deepEqual(applyPatch(document, []), { ok: true, value: document });
  });

  test('what a patch does not touch is shared, not copied', () => {
    const document = freeze({ kept: { big: [1, 2, 3] }, changed: { n: 0 } });
    const next = ok(document, { op: 'replace', path: '/changed/n', value: 1 }) as typeof document;
    assert.equal(next.kept, document.kept);
    assert.notEqual(next.changed, document.changed);
  });

  const json: fc.Arbitrary<Json> = fc.letrec<{ value: Json }>((tie) => ({
    value: fc.oneof({ depthSize: 'small' }, fc.constant(null), fc.boolean(), fc.integer(), fc.string(), fc.array(tie('value'), { maxLength: 4 }), fc.dictionary(fc.string({ maxLength: 4 }).filter((key) => key !== '__proto__'), tie('value'), { maxKeys: 4 })),
  })).value;
  const escape = (key: string) => key.replaceAll('~', '~0').replaceAll('/', '~1');

  test('property: add then remove gives the document back, and never changes the one passed in', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string({ maxLength: 4 }).filter((key) => key !== '__proto__'), json, { maxKeys: 4 }), fc.string({ maxLength: 6 }).filter((key) => key !== '__proto__'), json, (document, key, value) => {
        fc.pre(!Object.hasOwn(document, key));
        const path = `/${escape(key)}`;
        const added = ok(document as Json, { op: 'add', path, value });
        assert.deepEqual(ok(added, { op: 'test', path, value }), added);
        // fast-check builds dictionaries without a prototype; ours are plain objects with the same members.
        assert.deepEqual(JSON.parse(JSON.stringify(ok(added, { op: 'remove', path }))), JSON.parse(JSON.stringify(document)));
      }),
      { numRuns: 200 },
    );
  });

  test('property: a patch that ends in a failing test changes nothing', () => {
    fc.assert(
      fc.property(fc.array(json, { maxLength: 5 }), json, (list, value) => {
        const result = apply(list as Json, { op: 'add', path: '/-', value }, { op: 'add', path: '/0', value }, { op: 'test', path: `/${list.length + 2}`, value: 0 });
        assert.deepEqual(result, { ok: false, failedAt: 2 });
      }),
    );
  });
});
