// Addresses from a model are untrusted. A link is kept only when it is an
// absolute https or mailto address without credentials; an image only when an
// allow-list matches its origin and path. Everything else is refused.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { DEFAULT_POLICY, renderPolicy, type PolicyRule, type RenderPolicy } from '../src/policy.ts';
import { checkImage, checkLink, checkUrl, matchesPrefix, parsePrefix } from '../src/url.ts';

const links = DEFAULT_POLICY.links;
const only = (rule: PolicyRule) => (candidate: PolicyRule) => candidate === rule;
const allowList = renderPolicy({
  links: { allowPrefixes: ['https://docs.example.com/guide/'] },
  images: { allowPrefixes: ['https://images.example.com/assets/'] },
});

describe('checkUrl', () => {
  test('keeps an https address, normalised, with its host, as external', () => {
    assert.deepEqual(checkUrl('https://Example.com/a b?q=1#top', links), {
      href: 'https://example.com/a%20b?q=1#top',
      host: 'example.com',
      external: true,
    });
  });

  test('keeps a mailto address; it has no host', () => {
    assert.deepEqual(checkUrl('mailto:someone@example.com', links), { href: 'mailto:someone@example.com', host: '', external: true });
  });

  test('refuses every other protocol, in any case and however it is hidden', () => {
    const refused = [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      '\u0000javascript:alert(1)',
      '\u001Fjavascript:alert(1)',
      'java\tscript:alert(1)',
      'java\nscript:alert(1)',
      'javascript\r:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'DATA:text/html;base64,PHNjcmlwdD4=',
      'vbscript:msgbox(1)',
      'VBScript:msgbox(1)',
      'file:///etc/passwd',
      'http://example.com/',
      'HTTP://example.com/',
      'ftp://example.com/',
      'blob:https://example.com/0b1c',
      'ws://example.com/',
      'tel:+15550100',
      'chrome://settings',
    ];
    for (const href of refused) assert.equal(checkUrl(href, links), null, JSON.stringify(href));
  });

  test('refuses relative, protocol-relative and bare addresses', () => {
    for (const href of ['/account/delete', '//evil.example/x', 'evil.example/x', '#top', '?token=1', '../up', '', ' ', 'https:', 'https://']) {
      assert.equal(checkUrl(href, links), null, JSON.stringify(href));
    }
  });

  test('refuses credentials, even an empty password', () => {
    for (const href of ['https://bank.example:secret@evil.example/', 'https://admin@evil.example/', 'https://:pw@evil.example/', 'https://a:@evil.example/']) {
      assert.equal(checkUrl(href, links), null, href);
    }
  });

  test('accepts the whitespace and controls the URL standard strips, and returns the stripped address', () => {
    assert.deepEqual(checkUrl(' https://example.com/ ', links), { href: 'https://example.com/', host: 'example.com', external: true });
    assert.deepEqual(checkUrl('\u0001https://exa\tmple.com/', links), { href: 'https://example.com/', host: 'example.com', external: true });
  });

  test('gives the host as the parser reads it: punycode for other scripts, folded full-width letters', () => {
    assert.equal(checkUrl('https://\u0430pple.example/', links)?.host, 'xn--pple-43d.example');
    assert.equal(checkUrl('https://\uFF45\uFF58\uFF41\uFF4D\uFF50\uFF4C\uFF45.com/', links)?.host, 'example.com');
    assert.equal(checkUrl('https://bank.example.evil.example/', links)?.host, 'bank.example.evil.example');
  });

  test('follows a narrowed policy', () => {
    const mailOnly = renderPolicy({ links: { protocols: ['mailto:'] } }).links;
    assert.equal(checkUrl('https://example.com/', mailOnly), null);
    assert.equal(checkUrl('mailto:a@example.com', mailOnly)?.href, 'mailto:a@example.com');
    assert.equal(checkUrl('https://example.com/', renderPolicy({ links: { protocols: [] } }).links), null);
  });

  test('never trusts a protocol the types forbid, even in a policy built by hand', () => {
    const widened = { ...links, protocols: ['javascript:', 'https:'] } as unknown as RenderPolicy['links'];
    assert.equal(checkUrl('javascript:alert(1)', widened), null);
  });

  test('marks a link internal only when the allow-list matches its origin and path', () => {
    const policy = allowList.links;
    assert.equal(checkUrl('https://docs.example.com/guide/start', policy)?.external, false);
    assert.equal(checkUrl('https://DOCS.example.com:443/guide/start', policy)?.external, false);
    assert.equal(checkUrl('https://docs.example.com/guide', policy)?.external, true);
    assert.equal(checkUrl('https://docs.example.com/guide/../admin/', policy)?.external, true);
    assert.equal(checkUrl('https://docs.example.com/guide/%2e%2e/admin/', policy)?.external, true);
    assert.equal(checkUrl('https://docs.example.com/guide/..%2fadmin/', policy)?.external, true);
    assert.equal(checkUrl('https://docs.example.com.evil.example/guide/', policy)?.external, true);
    assert.equal(checkUrl('https://docs.example.com:8443/guide/', policy)?.external, true);
    assert.equal(checkUrl('mailto:docs@example.com', policy)?.external, true);
  });

  test('refuses what is not a string', () => {
    assert.equal(checkUrl(42 as unknown as string, links), null);
    assert.equal(checkUrl(undefined as unknown as string, links), null);
  });

  test('property: no string yields a protocol outside the policy, credentials or an address that is not absolute', () => {
    const noise = fc.oneof(
      fc.string(),
      fc.webUrl({ withQueryParameters: true, withFragments: true }),
      fc.tuple(
        fc.constantFrom('', ' ', '\t', '\u0000', '\u001F', '\n', '\u00A0', '\uFEFF'),
        fc.constantFrom('javascript', 'JavaScript', 'data', 'vbscript', 'https', 'HTTPS', 'mailto', 'http', 'file', 'java\tscript', ''),
        fc.constantFrom(':', '://', ':\\\\', '&#58;', '%3A', ''),
        fc.constantFrom('', 'user:pw@', '@', '//'),
        fc.string(),
      ).map((parts) => parts.join('')),
    );
    const policies = [links, renderPolicy({ links: { protocols: ['mailto:'] } }).links, renderPolicy({ links: { protocols: ['https:'] } }).links];
    fc.assert(
      fc.property(noise, fc.constantFrom(...policies), (href, policy) => {
        const result = checkUrl(href, policy);
        if (result === null) return;
        const url = new URL(result.href);
        assert.ok((policy.protocols as readonly string[]).includes(url.protocol), result.href);
        assert.ok(['https:', 'mailto:'].includes(url.protocol), result.href);
        assert.equal(url.username + url.password, '', result.href);
        assert.equal(url.href, result.href);
        assert.equal(result.host, url.hostname);
      }),
      { numRuns: 2000 },
    );
  });
});

describe('checkImage', () => {
  test("refuses every image under 'block'", () => {
    assert.equal(checkImage('https://images.example.com/assets/a.png', 'block'), null);
  });

  test('keeps an https image under the allow-list, normalised', () => {
    assert.equal(checkImage('https://IMAGES.example.com/assets/a b.png?v=1', allowList.images), 'https://images.example.com/assets/a%20b.png?v=1');
  });

  test('refuses images outside the allow-list, over http, with credentials or not absolute', () => {
    for (const src of [
      'https://evil.example/assets/a.png',
      'https://images.example.com/private/a.png',
      'https://images.example.com/assets/../private/a.png',
      'https://images.example.com/assets/%2e%2e/private/a.png',
      'https://images.example.com/assets/..%2Fprivate/a.png',
      'https://images.example.com/assets/..%5cprivate/a.png',
      'https://images.example.com/assets/..\\private/a.png',
      'https://images.example.com.evil.example/assets/a.png',
      'http://images.example.com/assets/a.png',
      'https://u:p@images.example.com/assets/a.png',
      'data:image/png;base64,AAAA',
      '/assets/a.png',
      '',
    ]) {
      assert.equal(checkImage(src, allowList.images), null, src);
    }
  });

  test('refuses what is not a string', () => {
    assert.equal(checkImage(42 as unknown as string, allowList.images), null);
    assert.equal(checkImage(null as unknown as string, 'block', only('image-block')), null);
  });

  test('sends a kept image through the proxy, and refuses it when the proxy fails', () => {
    const proxied = renderPolicy({
      images: { allowPrefixes: ['https://images.example.com/assets/'], proxy: (url) => `https://example.com/img?u=${encodeURIComponent(url)}` },
    });
    assert.equal(checkImage('https://images.example.com/assets/a.png', proxied.images), 'https://example.com/img?u=https%3A%2F%2Fimages.example.com%2Fassets%2Fa.png');
    assert.equal(checkImage('https://evil.example/a.png', proxied.images), null);
    const throwing = { allowPrefixes: ['https://images.example.com/assets/'], proxy: () => { throw new Error('down'); } };
    assert.equal(checkImage('https://images.example.com/assets/a.png', throwing), null);
    const wrong = { allowPrefixes: ['https://images.example.com/assets/'], proxy: () => 42 as unknown as string };
    assert.equal(checkImage('https://images.example.com/assets/a.png', wrong), null);
  });

  test('refuses a prefix that a hand-built policy got wrong, instead of matching too much', () => {
    for (const prefix of ['https://images.example.com/assets', 'http://images.example.com/', 'not a url', 'https://images.example.com/?q', 'https://u@images.example.com/']) {
      assert.equal(checkImage('https://images.example.com/assets/a.png', { allowPrefixes: [prefix] }), null, prefix);
    }
  });
});

describe('parsePrefix and matchesPrefix', () => {
  test('a prefix is an https origin with a folder path, nothing more', () => {
    assert.equal(parsePrefix('https://images.example.com/assets/')?.href, 'https://images.example.com/assets/');
    assert.equal(parsePrefix('https://images.example.com/')?.href, 'https://images.example.com/');
    assert.equal(parsePrefix(7 as unknown as string), null);
    assert.equal(parsePrefix('https://images.example.com/a%5Cb/'), null);
  });

  test('matches on origin and path, never on the text of the address', () => {
    const url = new URL('https://images.example.com/private/a.png');
    const raw = 'https://images.example.com/assets/../private/a.png';
    assert.equal(matchesPrefix(raw, url, 'https://images.example.com/assets/'), false);
    assert.equal(matchesPrefix(raw, url, 'https://images.example.com/'), true);
  });
});

describe('each rule can be switched off for the mutation test, and then lets its attack through', () => {
  test('protocol', () => {
    assert.equal(checkLink('javascript:alert(1)', links, only('protocol'))?.href, 'javascript:alert(1)');
  });

  test('absolute', () => {
    assert.deepEqual(checkLink('/account/delete', links, only('absolute')), { href: '/account/delete', host: '', external: true });
  });

  test('credentials', () => {
    assert.equal(checkLink('https://a:b@evil.example/', links, only('credentials'))?.href, 'https://a:b@evil.example/');
    assert.equal(checkImage('https://a:b@images.example.com/assets/x.png', allowList.images, only('credentials')), 'https://a:b@images.example.com/assets/x.png');
  });

  test('external', () => {
    assert.equal(checkLink('https://evil.example/', links, only('external'))?.external, false);
  });

  test('prefix-match', () => {
    const raw = 'https://docs.example.com/guide/../admin/';
    assert.equal(checkLink(raw, allowList.links, only('prefix-match'))?.external, false);
    assert.equal(matchesPrefix(raw, new URL(raw), 'https://docs.example.com/guide/', only('prefix-match')), true);
  });

  test('image-block', () => {
    assert.equal(checkImage('https://evil.example/p.png', 'block', only('image-block')), 'https://evil.example/p.png');
    assert.equal(checkImage('http://evil.example/p.png', 'block', only('image-block')), null);
    assert.equal(checkImage('/p.png', 'block', only('image-block')), null);
  });

  test('image-allow-list', () => {
    assert.equal(checkImage('https://evil.example/p.png', allowList.images, only('image-allow-list')), 'https://evil.example/p.png');
  });
});
