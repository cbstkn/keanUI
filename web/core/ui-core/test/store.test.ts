// The one reactive primitive: a value, its listeners, and the `useSyncExternalStore` contract (the same value until a change).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createStore, mapStore } from '../src/index.ts';

test('a store gives its value and tells its listeners after each change', () => {
  const store = createStore(1);
  const seen: number[] = [];
  const stop = store.subscribe(() => seen.push(store.get()));
  store.set(2);
  store.set((value) => value + 1);
  stop();
  store.set(10);
  assert.deepEqual(seen, [2, 3]);
  assert.equal(store.get(), 10);
});

test('a value equal to the current one changes nothing and tells nobody', () => {
  const value = { a: 1 };
  const store = createStore(value);
  let calls = 0;
  store.subscribe(() => calls++);
  store.set(value);
  store.set((current) => current);
  assert.equal(calls, 0);
  assert.equal(store.get(), value);
});

test('a listener that stops while it is called does not stop the others', () => {
  const store = createStore(0);
  const calls: string[] = [];
  const stopFirst = store.subscribe(() => {
    calls.push('first');
    stopFirst();
  });
  store.subscribe(() => calls.push('second'));
  store.set(1);
  store.set(2);
  assert.deepEqual(calls, ['first', 'second', 'second']);
});

test('a mapped store computes once per change of its source, and gives the same value between changes', () => {
  const source = createStore({ items: [1, 2, 3] });
  let runs = 0;
  const total = mapStore(source, ({ items }) => {
    runs++;
    return { sum: items.reduce((a, b) => a + b, 0) };
  });
  const first = total.get();
  assert.equal(first.sum, 6);
  assert.equal(total.get(), first);
  let told = 0;
  total.subscribe(() => told++);
  source.set({ items: [4] });
  assert.equal(total.get().sum, 4);
  assert.equal(told, 1);
  assert.equal(runs, 2);
});

test('a listener subscribed twice is told once per change, and stays until both subscriptions stop', () => {
  const store = createStore(0);
  let calls = 0;
  const listener = (): void => {
    calls++;
  };
  const stopOne = store.subscribe(listener);
  const stopTwo = store.subscribe(listener);
  store.set(1);
  stopOne();
  stopOne();
  store.set(2);
  stopTwo();
  store.set(3);
  assert.equal(calls, 2);
});
