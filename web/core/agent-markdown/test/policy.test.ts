// The policy is trusted configuration, closed by default: an application may
// narrow it and add allow-lists, never widen the protocols or loosen a limit
// into nonsense.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AgentMarkdownError, DEFAULT_POLICY, NO_RULES_OFF, POLICY_RULES, renderPolicy, type RenderPolicy } from '../src/policy.ts';

const invalid = (run: () => unknown, field: RegExp) =>
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof AgentMarkdownError);
    assert.equal(error.code, 'invalid_policy');
    assert.equal(error.name, 'AgentMarkdownError');
    assert.match(error.message, field);
    return true;
  });

describe('DEFAULT_POLICY', () => {
  test('is closed: https and mailto links behind the interstitial, no image, no HTML, no math', () => {
    assert.deepEqual(DEFAULT_POLICY, {
      links: { protocols: ['https:', 'mailto:'], confirmExternal: true },
      images: 'block',
      rawHtml: 'drop',
      math: false,
      maxDepth: 12,
      maxNodes: 4000,
    });
  });

  test('cannot be changed by whoever imports it', () => {
    assert.ok(Object.isFrozen(DEFAULT_POLICY));
    assert.ok(Object.isFrozen(DEFAULT_POLICY.links));
    assert.ok(Object.isFrozen(DEFAULT_POLICY.links.protocols));
  });
});

describe('renderPolicy', () => {
  test('without overrides is the default policy', () => {
    assert.deepEqual(renderPolicy(), DEFAULT_POLICY);
    assert.deepEqual(renderPolicy({}), DEFAULT_POLICY);
  });

  test('narrows the protocols, without repeating one', () => {
    assert.deepEqual(renderPolicy({ links: { protocols: ['mailto:'] } }).links.protocols, ['mailto:']);
    assert.deepEqual(renderPolicy({ links: { protocols: ['https:', 'https:'] } }).links.protocols, ['https:']);
    assert.deepEqual(renderPolicy({ links: { protocols: [] } }).links.protocols, []);
  });

  test('refuses to widen the protocols, whatever the types say', () => {
    for (const protocols of [['javascript:'], ['https:', 'http:'], ['HTTPS:'], ['data:'], 'https:']) {
      invalid(() => renderPolicy({ links: { protocols: protocols as unknown as RenderPolicy['links']['protocols'] } }), /links\.protocols/);
    }
  });

  test('keeps the link allow-list, normalised', () => {
    const policy = renderPolicy({ links: { allowPrefixes: ['https://Docs.Example.com/guide/', 'https://example.com/'] } });
    assert.deepEqual(policy.links.allowPrefixes, ['https://docs.example.com/guide/', 'https://example.com/']);
    assert.ok(Object.isFrozen(policy.links.allowPrefixes));
    assert.equal(policy.links.confirmExternal, true);
  });

  test('may turn the interstitial off', () => {
    assert.equal(renderPolicy({ links: { confirmExternal: false } }).links.confirmExternal, false);
    invalid(() => renderPolicy({ links: { confirmExternal: 'no' as unknown as boolean } }), /confirmExternal/);
  });

  test('refuses a prefix that is not an https origin with a folder path', () => {
    const bad = [
      'http://images.example.com/assets/',
      'https://images.example.com/assets',
      'https://user@images.example.com/assets/',
      'https://images.example.com/assets/?v=1',
      'https://images.example.com/assets/#top',
      'https://images.example.com/a%2fb/',
      '/assets/',
      'images.example.com/assets/',
      'javascript:alert(1)//',
      '',
    ];
    for (const prefix of bad) {
      invalid(() => renderPolicy({ links: { allowPrefixes: [prefix] } }), /links\.allowPrefixes/);
      invalid(() => renderPolicy({ images: { allowPrefixes: [prefix] } }), /images\.allowPrefixes/);
    }
    invalid(() => renderPolicy({ links: { allowPrefixes: 'https://example.com/' as unknown as string[] } }), /links\.allowPrefixes/);
    invalid(() => renderPolicy({ links: { allowPrefixes: [42 as unknown as string] } }), /links\.allowPrefixes/);
  });

  test('takes an image allow-list with an optional proxy', () => {
    const proxy = (url: string) => `https://example.com/proxy?u=${encodeURIComponent(url)}`;
    const policy = renderPolicy({ images: { allowPrefixes: ['https://images.example.com/assets/'], proxy } });
    assert.deepEqual(policy.images, { allowPrefixes: ['https://images.example.com/assets/'], proxy });
    assert.ok(Object.isFrozen(policy.images));
    assert.deepEqual(renderPolicy({ images: { allowPrefixes: [] } }).images, { allowPrefixes: [] });
    assert.equal(renderPolicy({ images: 'block' }).images, 'block');
  });

  test('refuses an image policy of another shape', () => {
    for (const images of ['allow', null, 42, {}, { allowPrefixes: 'https://images.example.com/assets/' }]) {
      invalid(() => renderPolicy({ images: images as unknown as RenderPolicy['images'] }), /images/);
    }
    invalid(
      () => renderPolicy({ images: { allowPrefixes: [], proxy: 'https://example.com/' as unknown as (url: string) => string } }),
      /images\.proxy/,
    );
  });

  test('sets math and the limits', () => {
    const policy = renderPolicy({ math: true, maxDepth: 3, maxNodes: 10 });
    assert.equal(policy.math, true);
    assert.equal(policy.maxDepth, 3);
    assert.equal(policy.maxNodes, 10);
    assert.equal(policy.rawHtml, 'drop');
    assert.ok(Object.isFrozen(policy));
  });

  test('refuses a limit that is not a whole number of at least one, and math that is not a boolean', () => {
    for (const value of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '12']) {
      invalid(() => renderPolicy({ maxDepth: value as number }), /maxDepth/);
      invalid(() => renderPolicy({ maxNodes: value as number }), /maxNodes/);
    }
    invalid(() => renderPolicy({ math: 'yes' as unknown as boolean }), /math/);
  });
});

describe('the rules a test may switch off', () => {
  test('are named, and none is off unless a test says so', () => {
    assert.deepEqual(
      [...POLICY_RULES].sort(),
      ['absolute', 'code-lang', 'credentials', 'external', 'image-allow-list', 'image-block', 'link-text', 'max-depth', 'max-nodes', 'prefix-match', 'protocol', 'raw-html', 'references'],
    );
    for (const rule of POLICY_RULES) assert.equal(NO_RULES_OFF(rule), false);
  });
});
