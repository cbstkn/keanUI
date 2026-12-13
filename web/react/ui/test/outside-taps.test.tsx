// The pointer cursor iOS needs on the body while an overlay listens for taps outside it.
import { afterEach, expect, it } from 'vitest';

import { watchOutsideTaps } from '../src/bindings/outside-taps.ts';

const agent = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
const onIos = (ios: boolean) =>
  Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: ios ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' : 'Mozilla/5.0 (X11; Linux x86_64)' });

afterEach(() => {
  if (agent) Object.defineProperty(window.navigator, 'userAgent', agent);
  document.body.style.cursor = '';
});

it('keeps the pointer cursor while any overlay is open, and gives back the cursor the body had once the last closes', () => {
  onIos(true);
  document.body.style.cursor = 'text';
  const menu = watchOutsideTaps();
  const sheet = watchOutsideTaps();
  expect(document.body.style.cursor).toBe('pointer');
  menu();
  menu();
  expect(document.body.style.cursor).toBe('pointer');
  sheet();
  expect(document.body.style.cursor).toBe('text');
});

it('changes nothing elsewhere', () => {
  onIos(false);
  const done = watchOutsideTaps();
  expect(document.body.style.cursor).toBe('');
  done();
  expect(document.body.style.cursor).toBe('');
});
