import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

import { compareKeys } from '../src/parity/compare.mjs';

const script = readFileSync(new URL('../src/parity/in-page.mjs', import.meta.url), 'utf8');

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
