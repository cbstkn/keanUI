// Checklist item 25: the corpus would notice the loss of any rule. Each rule of
// the policy is switched off through the internal parameter of the parser, and
// at least one attack that names that rule must then break an invariant.
// (Off, the limits let the slow cases reach the parser; the search stops at
// the first red case, and the cheapest case of each limit comes first.)
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { POLICY_RULES, type PolicyRule } from '../src/policy.ts';
import { firstRed, runCorpus } from './oracle.ts';

describe('mutation: switching off any one rule lets an attack through', () => {
  test('with every rule on, the corpus is clean', () => {
    assert.deepEqual(
      runCorpus().filter((outcome) => outcome.violations.length > 0),
      [],
    );
  });

  for (const rule of POLICY_RULES) {
    test(`without "${rule}"`, () => {
      const red = firstRed(rule, (candidate: PolicyRule) => candidate === rule);
      assert.ok(red, `no attack of "${rule}" turned red`);
      assert.ok(red.violations.length > 0);
    });
  }
});
