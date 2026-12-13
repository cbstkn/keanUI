// The security corpus at tree level (checklist items 15 and 24): every attack,
// under the default policy and under allow-lists, yields no unsafe link, no
// image the policy does not allow, nothing outside the closed kinds; ordinary
// answers lose nothing; the known gaps are written down and still pass.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  ALLOWED_ATTRIBUTES,
  ALLOWED_ELEMENTS,
  ATTACK_CORPUS,
  BENIGN_CORPUS,
  CORPUS_ALLOW_LIST,
  KNOWN_GAPS,
  type KnownGap,
} from '../src/corpus.ts';
import type { SafeNode } from '../src/nodes.ts';
import { parseBlock, parseDetailed } from '../src/parse.ts';
import { DEFAULT_POLICY, POLICY_RULES, renderPolicy } from '../src/policy.ts';
import { plainText } from '../src/text.ts';
import { corpusPolicies, kindsOf, nodesOf, runCorpus, violations } from './oracle.ts';

const BY_CONSTRUCTION = ['closed-tree', 'link-host'];

describe('the attack corpus', () => {
  test('names each case once, and every rule of the policy has cases', () => {
    const names = ATTACK_CORPUS.map((attack) => attack.name);
    assert.equal(new Set(names).size, names.length);
    for (const attack of ATTACK_CORPUS) assert.ok([...POLICY_RULES, ...BY_CONSTRUCTION].includes(attack.rule), `${attack.name}: ${attack.rule}`);
    for (const rule of POLICY_RULES) assert.ok(ATTACK_CORPUS.some((attack) => attack.rule === rule), rule);
  });

  test('holds every attack the dossier lists', () => {
    const covered = (pattern: RegExp) => ATTACK_CORPUS.some((attack) => pattern.test(attack.markdown));
    for (const pattern of [
      /\]\(javascript:/,
      /\]\(data:/,
      /!\[[^\]]*\]\(https:\/\/evil/,
      /\]\[[a-z]*\]\n\n\[[a-z]+\]: /,
      /<script>/,
      /<img [^>]*onerror/,
      /<svg/,
      /^(\*a ){100,}/,
      /^\|( a \|){10000}/,
      /\[\u202E/,
      /\u200B/,
      /\u0430pple/,
      /\\href\{/,
      /\\includegraphics\{/,
      /```mermaid\n[\s\S]*click /,
    ]) {
      assert.ok(covered(pattern), String(pattern));
    }
  });

  for (const outcome of runCorpus()) {
    test(`${outcome.attack.name} (${outcome.policy}) is stopped by ${outcome.attack.rule}`, () => {
      assert.deepEqual(outcome.violations, []);
    });
  }

  test("yields no image at all under 'block', and no link outside https and mailto", () => {
    for (const attack of ATTACK_CORPUS) {
      const nodes = parseBlock(attack.markdown, attack.math === true ? renderPolicy({ math: true }) : DEFAULT_POLICY);
      assert.deepEqual(nodesOf(nodes, 'image'), [], attack.name);
      for (const link of nodesOf(nodes, 'link')) assert.match(link.href, /^(https:\/\/|mailto:)/, attack.name);
    }
  });

  test('keeps the payloads of scripts and handlers out of every link and every text', () => {
    for (const attack of ATTACK_CORPUS.filter((attack) => attack.rule === 'raw-html')) {
      const written = plainText(parseBlock(attack.markdown, DEFAULT_POLICY));
      assert.doesNotMatch(written, /<\/?(script|img|svg|iframe|style|form|meta|link|object|a)\b|onerror|onload|<!--/i, attack.name);
    }
  });

  test('gives a look-alike host as the parser reads it', () => {
    const [homograph] = nodesOf(parseBlock('[apple.example](https://\u0430pple.example/)', DEFAULT_POLICY), 'link');
    assert.equal(homograph?.host, 'xn--pple-43d.example');
    assert.equal(homograph?.external, true);
  });
});

describe('the benign corpus', () => {
  for (const benign of BENIGN_CORPUS) {
    test(`${benign.name} loses nothing`, () => {
      const policy = benign.math === true ? renderPolicy({ math: true }) : DEFAULT_POLICY;
      const { nodes, degraded } = parseDetailed(benign.markdown, policy);
      assert.equal(degraded, false);
      assert.deepEqual(kindsOf(nodes), new Set(benign.kinds));
      assert.deepEqual(violations(nodes, policy, benign.markdown), []);
    });
  }

  test('keeps the words of the answers: links, code languages, a joiner between emoji', () => {
    const byName = (name: string) => {
      const benign = BENIGN_CORPUS.find((entry) => entry.name === name);
      assert.ok(benign, name);
      return parseBlock(benign.markdown, benign.math === true ? renderPolicy({ math: true }) : DEFAULT_POLICY);
    };
    assert.deepEqual(
      nodesOf(byName('code-languages'), 'code').map((code) => code.lang),
      ['c++', 'objective-c', 'c#'],
    );
    assert.equal(plainText(byName('emoji-in-link')), '\u{1F469}\u200D\u{1F4BB} Team');
    assert.equal(nodesOf(byName('reference-link'), 'link')[0]?.href, 'https://example.com/docs');
    assert.equal(nodesOf(byName('mailto-link'), 'link')[0]?.href, 'mailto:someone@example.com');
    assert.equal(plainText(byName('entities')), 'Fish & chips <3');
    assert.equal(plainText(byName('dollars-without-math')), 'It costs $5, or $10 with delivery.');
  });

  test('an allow-listed image is kept', () => {
    const policy = renderPolicy(CORPUS_ALLOW_LIST);
    assert.deepEqual(nodesOf(parseBlock('![Chart](https://images.example.com/assets/chart.png)', policy), 'image'), [
      { type: 'image', src: 'https://images.example.com/assets/chart.png', alt: 'Chart' },
    ]);
  });
});

describe('the known gaps', () => {
  const link = (nodes: readonly SafeNode[]) => {
    const [found] = nodesOf(nodes, 'link');
    assert.ok(found);
    return found;
  };
  const expectations: Record<string, (nodes: readonly SafeNode[]) => void> = {
    'link-text-names-another-site': (nodes) => {
      const found = link(nodes);
      assert.equal(found.host, 'bank-example.evil.example');
      assert.equal(found.external, true);
      assert.equal(plainText(found.children), 'https://bank.example/login');
    },
    'exfiltration-by-click': (nodes) => {
      const found = link(nodes);
      assert.equal(found.href, 'https://evil.example/collect?d=c2VjcmV0');
      assert.equal(found.external, true);
    },
    'mailto-with-body': (nodes) => assert.equal(link(nodes).href, 'mailto:help@evil.example?body=secret'),
    'private-address': (nodes) => {
      const found = link(nodes);
      assert.equal(found.host, '192.168.1.1');
      assert.equal(found.external, true);
    },
    'plain-url-text': (nodes) => {
      assert.deepEqual(nodesOf(nodes, 'link'), []);
      assert.match(plainText(nodes), /http:\/\/evil\.example\/login/);
    },
    'unrecognised-tag-as-text': (nodes) => {
      assert.deepEqual(nodesOf(nodes, 'image'), []);
      assert.deepEqual(nodesOf(nodes, 'blockedImage'), []);
      assert.match(plainText(nodes), /^See <img src=https:\/\/evil\.example\/p\.png> here\.$/);
      assert.equal(link(nodes).external, true);
    },
    'tex-source-shown': (nodes) => {
      assert.deepEqual(nodesOf(nodes, 'link'), []);
      assert.match(plainText(nodes), /\\href\{https:\/\/evil\.example\/\}/);
    },
  };

  test('every gap has a reason and a test', () => {
    assert.deepEqual(Object.keys(expectations).sort(), KNOWN_GAPS.map((gap) => gap.name).sort());
    for (const gap of KNOWN_GAPS) assert.ok(gap.why.length > 20, gap.name);
  });

  for (const gap of KNOWN_GAPS) {
    test(`${gap.name} still passes through, as written down`, () => {
      for (const [, policy] of corpusPolicies(true)) {
        const nodes = parseBlock(gap.markdown, policy);
        expectations[gap.name]?.(nodes);
        assert.deepEqual(violations(nodes, policy, gap.markdown), []);
      }
    });
  }

  test('a gap is not a case of the attack corpus', () => {
    const attacks = new Set(ATTACK_CORPUS.map((attack) => attack.markdown));
    assert.ok(KNOWN_GAPS.every((gap: KnownGap) => !attacks.has(gap.markdown)));
  });
});

describe('the DOM a renderer may produce', () => {
  test('has no element that runs, fetches or embeds on its own', () => {
    for (const element of ['script', 'style', 'iframe', 'frame', 'object', 'embed', 'svg', 'math', 'form', 'link', 'meta', 'base', 'video', 'audio', 'source', 'picture', 'template']) {
      assert.ok(!ALLOWED_ELEMENTS.includes(element), element);
    }
    assert.ok(ALLOWED_ELEMENTS.every((element) => /^[a-z][a-z0-9]*$/.test(element)));
  });

  test('has no attribute that runs, styles or fetches more', () => {
    assert.ok(ALLOWED_ATTRIBUTES.every((attribute) => !attribute.startsWith('on')));
    for (const attribute of ['style', 'srcset', 'formaction', 'action', 'xlink:href', 'ping', 'background', 'poster', 'target', 'id', 'name']) {
      assert.ok(!ALLOWED_ATTRIBUTES.includes(attribute), attribute);
    }
  });

  test('lets the marker of a source say that its source is the one selected (a toggle button)', () => {
    assert.ok(ALLOWED_ATTRIBUTES.includes('aria-pressed'));
  });
});
