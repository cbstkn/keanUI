import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { compareKeys } from '../src/parity/compare.mjs';

const script = readFileSync(new URL('../src/parity/in-page.mjs', import.meta.url), 'utf8');

test('a short host and its custom element keep the same part and focus paths, including their children', () => {
  const child = { localName: 'button', children: [], classList: ['keanu-button'] };
  const host = { localName: 'div', children: [child], classList: ['keanu-page-header'] };
  for (const element of [child, host]) {
    element.classList.contains = name => element.classList.includes(name);
    element.getBoundingClientRect = () => ({width: 44});
    element.getAttributeNames = () => element === host && host.localName === 'div' ? ['kpageheader'] : ['kbutton'];
  }
  const document = { body: { children: [host] }, activeElement: child };
  const window = { MutationObserver: class { observe() { /* Static fixture. */ } } };
  runInNewContext(script, { window, document, getComputedStyle: () => ({}) });
  const names = { classes: ['keanu-page-header', 'keanu-button'], hosts: { kpageheader: 'keanu-page-header' } };
  const read = () => ({
    parts: window.parityChecks.parts({ ...names, overlay: [], styles: [] }),
    focus: window.parityChecks.focus(names),
  });
  const short = read();
  host.localName = 'keanu-page-header';
  assert.deepEqual(short, read());
  assert.equal(short.focus.part, '<keanu-page-header>#0 > .keanu-button#0');
});

function regionLog(ancestor) {
  const region = {
    textContent: '',
    getAttribute: (name) => (name === 'role' ? 'status' : null),
    closest: (selector) => (ancestor && selector.split(',').some((item) => item.trim() === ancestor) ? {} : null),
  };
  let onMutation;
  const window = {
    MutationObserver: class {
      constructor(callback) {
        this.callback = callback;
      }
      observe() {
        onMutation = this.callback;
      }
    },
    performance: { now: () => 0 },
  };
  runInNewContext(script, { window, document: { querySelectorAll: () => [region] } });
  assert.equal(window.parityChecks.said().length, 0);
  region.textContent = 'Page 3';
  onMutation();
  return window.parityChecks.said();
}

test('live-region logs distinguish exposed announcements from identical text under aria-hidden or inert', () => {
  const step = { key: 'Enter', focus: 'heading "Orders"', part: 'main > h2', open: [] };
  const angular = [{ ...step, said: regionLog(null) }];
  for (const ancestor of ['[aria-hidden="true"]', '[inert]']) {
    const react = [{ ...step, said: regionLog(ancestor) }];
    assert.equal(compareKeys(angular, react).length, 1, ancestor);
  }
});
