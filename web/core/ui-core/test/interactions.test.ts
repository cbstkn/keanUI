import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createHotkeyHandler, createDragDrop, createPreferences, createTheme, hotkeyOf } from '../src/interactions.ts';

test('preferences hydrate only validated data, isolate keys and tolerate restricted storage', () => {
  const values = new Map([['size', '2']]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  const prefs = createPreferences('size', 1, (v): v is number => typeof v === 'number');
  assert.equal(prefs.get(), 1);
  const stop = prefs.connect(() => storage);
  assert.equal(prefs.get(), 2);
  prefs.set(3);
  assert.equal(values.get('size'), '3');
  prefs.reset();
  assert.equal(values.size, 0);
  assert.equal(prefs.get(), 1);
  stop();
  for (const bad of ['"string"', '{']) {
    values.set('size', bad);
    prefs.connect(() => storage)();
    assert.equal(prefs.get(), 1);
  }
  prefs.connect(() => { throw Error('private'); })();
  prefs.connect(() => ({ ...storage, setItem() { throw Error('full'); }, removeItem() { throw Error('blocked'); } }));
  prefs.set(4);
  assert.equal(prefs.get(), 4);
  prefs.reset();
  assert.equal(prefs.get(), 1);
});

test('theme respects server defaults, applies explicit values, restores attributes on detach', () => {
  const attrs = new Map([['data-keanu-brand', 'harbor'], ['data-keanu-theme', 'dark']]);
  const target = {
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => attrs.set(name, value),
    removeAttribute: (name: string) => attrs.delete(name),
  };
  const theme = createTheme({ style: 'quiet' });
  const stop = theme.connect(target);
  assert.equal(attrs.get('data-keanu-theme'), 'dark');
  theme.patch({ theme: 'system', brand: 'meadow' });
  assert.equal(attrs.get('data-keanu-brand'), 'meadow');
  assert.equal(attrs.has('data-keanu-theme'), false);
  theme.patch({theme: 'light'});
  assert.equal(attrs.get('data-keanu-theme'), 'light');
  theme.reset();
  assert.equal(attrs.get('data-keanu-theme'), 'dark');
  assert.equal(attrs.get('data-keanu-style'), 'quiet');
  stop();
  theme.patch({ style: 'ink' });
  assert.deepEqual([...attrs].sort(), [['data-keanu-brand','harbor'],['data-keanu-theme','dark']]);
});

test('modifier shortcuts skip text input, composition, conflicts and repeat', () => {
  const key = { key: 'P', ctrlKey: true };
  assert.equal(hotkeyOf(key), 'mod+p');
  assert.equal(hotkeyOf({key:'Enter',metaKey:true,shiftKey:true}), 'mod+shift+enter');
  for (const invalid of [{key:'a'}, {...key, repeat:true}, {...key, altKey:true}, {...key, defaultPrevented:true}, {...key,isComposing:true}, {...key,metaKey:true}]) {
    assert.equal(hotkeyOf(invalid), undefined);
  }
  assert.equal(hotkeyOf(key, true), undefined);
});

test('reorder supports drag cancellation, replacement, buttons and invalid destinations', () => {
  const original = ['a','b','c'];
  const list = createDragDrop(original);
  list.drop(1);
  list.start(-1);
  assert.equal(list.get().dragging, null);
  list.start(2);
  list.drop(0);
  assert.deepEqual(list.get(), {items:['c','a','b'], dragging:null});
  list.start(0);
  list.cancel();
  list.drop(2);
  list.move(3,0);
  list.move(0,0);
  list.move(0,-1);
  assert.deepEqual(list.get().items, ['c','a','b']);
  list.move(0,2);
  assert.deepEqual(list.get().items, original);
  list.start(0);
  list.replace(['x']);
  assert.deepEqual(list.get(), {items:['x'],dragging:null});
  assert.deepEqual(original,['a','b','c']);
});

test('hotkey handlers preserve browser defaults unless a known chord matches outside editors', () => {
  let handled = 0;
  let prevented = 0;
  const handle = createHotkeyHandler({'mod+s': () => handled++});
  const event = { key: 's', ctrlKey:true, preventDefault:()=>prevented++, composedPath:()=>[{}] };
  handle({...event,key:'k'});
  handle({...event,composedPath:()=>[{matches:()=>true}]});
  handle({...event,composedPath:()=>[{isContentEditable:true}]});
  handle(event);
  assert.equal(handled,1);
  assert.equal(prevented,1);
});
