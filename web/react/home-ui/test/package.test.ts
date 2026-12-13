// The skeleton proves the toolchain: the package compiles, and its test runs on Node.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as library from '../src/index.ts';

test('the skeleton exports nothing yet', () => {
  assert.deepEqual(Object.keys(library), []);
});
