// One block of markdown becomes a tree of the closed kinds. Links and images
// pass the policy, references resolve through the same checks, HTML is
// dropped, positions point into the whole text, and a tree too deep or too
// large becomes its own text. Nothing here ever throws.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { NODE_KINDS, type SafeNode } from '../src/nodes.ts';
import { collectDefinitions, parseBlock, parseDetailed } from '../src/parse.ts';
import { DEFAULT_POLICY, renderPolicy, type PolicyRule, type RenderPolicy } from '../src/policy.ts';
import { kindsOf, nodesOf } from './oracle.ts';

const parse = (source: string, policy: RenderPolicy = DEFAULT_POLICY) => parseBlock(source, policy);
const text = (value: string, start: number, end = start + value.length) => ({ type: 'text', text: value, pos: [start, end] });
const images = renderPolicy({ images: { allowPrefixes: ['https://images.example.com/assets/'] } });
const degraded = (source: string, policy: RenderPolicy = DEFAULT_POLICY, offset = 0) => {
  const result = parseDetailed(source, policy, { offset });
  assert.equal(result.degraded, true, 'degraded');
  assert.deepEqual(result.nodes, [{ type: 'paragraph', children: [text(source, offset)] }]);
};

describe('blocks', () => {
  test('a paragraph of text keeps where its text came from', () => {
    assert.deepEqual(parse('Hello world'), [{ type: 'paragraph', children: [text('Hello world', 0)] }]);
  });

  test('headings of every level', () => {
    const nodes = parse('# One\n\n## Two\n\n### Three\n\n#### Four\n\n##### Five\n\n###### Six');
    assert.deepEqual(
      nodes.map((node) => (node.type === 'heading' ? node.level : 0)),
      [1, 2, 3, 4, 5, 6],
    );
    assert.deepEqual(nodes[0], { type: 'heading', level: 1, children: [text('One', 2)] });
  });

  test('lists: unordered, ordered with their start, tasks with their state', () => {
    assert.deepEqual(parse('- a\n- b'), [
      {
        type: 'list',
        ordered: false,
        items: [
          { children: [{ type: 'paragraph', children: [text('a', 2)] }] },
          { children: [{ type: 'paragraph', children: [text('b', 6)] }] },
        ],
      },
    ]);
    const [ordered] = parse('3. three\n4. four');
    assert.ok(ordered?.type === 'list');
    assert.equal(ordered.ordered, true);
    assert.equal(ordered.start, 3);
    const [tasks] = parse('- [x] done\n- [ ] open\n- plain');
    assert.ok(tasks?.type === 'list');
    assert.deepEqual(
      tasks.items.map((item) => item.checked),
      [true, false, undefined],
    );
    assert.ok(!('checked' in (tasks.items[2] ?? {})));
  });

  test('a blockquote holds blocks', () => {
    assert.deepEqual(parse('> quoted'), [{ type: 'blockquote', children: [{ type: 'paragraph', children: [text('quoted', 2)] }] }]);
  });

  test('code keeps a plain language name and drops any other', () => {
    assert.deepEqual(parse('```ts\nconst a = 1;\n```'), [{ type: 'code', lang: 'ts', text: 'const a = 1;' }]);
    assert.deepEqual(parse('```c++ title="x"\nint a;\n```'), [{ type: 'code', lang: 'c++', text: 'int a;' }]);
    assert.deepEqual(parse('```\nplain\n```'), [{ type: 'code', text: 'plain' }]);
    for (const lang of ['js"', 'javascript:alert(1)', 'a'.repeat(33), 'x<y']) {
      assert.deepEqual(parse('```' + lang + '\nlet a;\n```'), [{ type: 'code', text: 'let a;' }], lang);
    }
    assert.deepEqual(parse('    indented'), [{ type: 'code', text: 'indented' }]);
  });

  test('a table: alignment, a header, and rows as wide as the header', () => {
    const [table] = parse('| a | b | c |\n|:--|:-:|--:|\n| 1 | 2 | 3 | 4 |\n| 5 |');
    assert.deepEqual(table, {
      type: 'table',
      align: ['left', 'center', 'right'],
      header: [[text('a', 2)], [text('b', 6)], [text('c', 10)]],
      rows: [
        [[text('1', 30)], [text('2', 34)], [text('3', 38)]],
        [[text('5', 48)], [], []],
      ],
    });
    const [plain] = parse('| a |\n|---|');
    assert.deepEqual(plain, { type: 'table', align: [null], header: [[text('a', 2)]], rows: [] });
  });

  test('a rule', () => {
    assert.deepEqual(parse('***'), [{ type: 'rule' }]);
  });

  test('math only when the policy turns it on', () => {
    const math = renderPolicy({ math: true });
    assert.deepEqual(parse('$$\nx^2\n$$', math), [{ type: 'math', text: 'x^2' }]);
    assert.deepEqual(parse('Area $\\pi r^2$', math), [
      { type: 'paragraph', children: [text('Area ', 0), { type: 'inlineMath', text: '\\pi r^2', pos: [5, 14] }] },
    ]);
    assert.deepEqual(kindsOf(parse('$$\nx^2\n$$\n\nArea $x$')), new Set(['paragraph', 'text']));
  });

  test('an empty block is an empty tree; so is a value that is not a string', () => {
    assert.deepEqual(parse(''), []);
    assert.deepEqual(parse(undefined as unknown as string), []);
  });
});

describe('inlines', () => {
  test('emphasis, strong, strikethrough with two tildes only, code', () => {
    assert.deepEqual(parse('*a* **b** ~~c~~ ~d~ `e`'), [
      {
        type: 'paragraph',
        children: [
          { type: 'emphasis', children: [text('a', 1)] },
          text(' ', 3),
          { type: 'strong', children: [text('b', 6)] },
          text(' ', 9),
          { type: 'delete', children: [text('c', 12)] },
          text(' ~d~ ', 15),
          { type: 'inlineCode', text: 'e', pos: [20, 23] },
        ],
      },
    ]);
  });

  test('a hard break', () => {
    assert.deepEqual(parse('a  \nb'), [{ type: 'paragraph', children: [text('a', 0), { type: 'break' }, text('b', 4)] }]);
  });

  test('positions are source ranges: escapes and entities keep the range of what was written', () => {
    assert.deepEqual(parse('a\\*b &amp; c'), [{ type: 'paragraph', children: [text('a*b & c', 0, 12)] }]);
  });

  test('the offset of the block is added to every position', () => {
    assert.deepEqual(parseBlock('*a* `b`', DEFAULT_POLICY, { offset: 100 }), [
      { type: 'paragraph', children: [{ type: 'emphasis', children: [text('a', 101)] }, text(' ', 103), { type: 'inlineCode', text: 'b', pos: [104, 107] }] },
    ]);
    assert.deepEqual(parseBlock('x', DEFAULT_POLICY, { offset: -3 }), [{ type: 'paragraph', children: [text('x', 0)] }]);
    assert.deepEqual(parseBlock('x', DEFAULT_POLICY, { offset: 1.5 }), [{ type: 'paragraph', children: [text('x', 0)] }]);
  });

  test('a link keeps its checked address, its host and whether it leaves the application', () => {
    assert.deepEqual(parse('[Docs](https://Example.com/docs)'), [
      {
        type: 'paragraph',
        children: [{ type: 'link', href: 'https://example.com/docs', host: 'example.com', external: true, children: [text('Docs', 1)] }],
      },
    ]);
    const internal = renderPolicy({ links: { allowPrefixes: ['https://example.com/'] } });
    assert.equal(nodesOf(parse('[Docs](https://example.com/docs)', internal), 'link')[0]?.external, false);
  });

  test('a refused link becomes its text', () => {
    assert.deepEqual(parse('[Open *it*](javascript:alert(1))'), [
      { type: 'paragraph', children: [text('Open ', 1), { type: 'emphasis', children: [text('it', 7)] }] },
    ]);
  });

  test('literal addresses: https and e-mail become links, www (http) stays text', () => {
    assert.deepEqual(kindsOf(parse('See https://example.com/a.')), new Set(['paragraph', 'text', 'link']));
    assert.equal(nodesOf(parse('Write to a@example.com.'), 'link')[0]?.href, 'mailto:a@example.com');
    assert.deepEqual(kindsOf(parse('Visit www.example.com now')), new Set(['paragraph', 'text']));
  });

  test("images are blocked by default and keep only their alternative text", () => {
    assert.deepEqual(parse('![A *chart*](https://images.example.com/assets/c.png "t")'), [
      { type: 'paragraph', children: [{ type: 'blockedImage', alt: 'A chart' }] },
    ]);
  });

  test('an image the allow-list matches is kept', () => {
    assert.deepEqual(parse('![Chart](https://images.example.com/assets/c.png)', images), [
      { type: 'paragraph', children: [{ type: 'image', src: 'https://images.example.com/assets/c.png', alt: 'Chart' }] },
    ]);
    assert.deepEqual(nodesOf(parse('![](https://evil.example/assets/c.png)', images), 'blockedImage'), [{ type: 'blockedImage', alt: '' }]);
  });
});

describe('link text', () => {
  test('loses bidi controls and zero-width characters, inside emphasis and code too', () => {
    const [paragraph] = parse('[\u202Epay\u200Bpal\u2066 *x\u200Cy* `a\uFEFFb` ![i\u2060j](https://evil.example/p.png)](https://evil.example/)');
    assert.ok(paragraph?.type === 'paragraph');
    const link = paragraph.children[0];
    assert.ok(link?.type === 'link');
    assert.deepEqual(link.children, [
      text('paypal ', 1, 11),
      { type: 'emphasis', children: [text('xy', 12, 15)] },
      text(' ', 16),
      { type: 'inlineCode', text: 'ab', pos: [17, 22] },
      text(' ', 22),
      { type: 'blockedImage', alt: 'ij' },
    ]);
  });

  test('keeps a joiner between emoji, and drops one between letters', () => {
    const family = '\u{1F469}\u200D\u{1F4BB}';
    assert.equal(nodesOf(parse(`[${family} team](https://example.com/)`), 'text')[0]?.text, `${family} team`);
    assert.equal(nodesOf(parse('[\u{1F44D}\u{1F3FD}\u200D\u{1F525}](https://example.com/)'), 'text')[0]?.text, '\u{1F44D}\u{1F3FD}\u200D\u{1F525}');
    assert.equal(nodesOf(parse('[a\u200Db](https://example.com/)'), 'text')[0]?.text, 'ab');
    assert.equal(nodesOf(parse('[\u{1F469}\u200Db](https://example.com/)'), 'text')[0]?.text, '\u{1F469}b');
  });

  test('the text of a refused link, no longer a link, is left as written', () => {
    assert.equal(nodesOf(parse('[a\u200Bb](javascript:x)'), 'text')[0]?.text, 'a\u200Bb');
  });

  test('alternative text of a blocked image loses them too', () => {
    assert.deepEqual(parse('![\u202Eevil](https://evil.example/p.png)'), [{ type: 'paragraph', children: [{ type: 'blockedImage', alt: 'evil' }] }]);
  });
});

describe('raw HTML', () => {
  test('a block of HTML is dropped whole', () => {
    assert.deepEqual(parse('<script>alert(1)</script>'), []);
    assert.deepEqual(parse('<div>\n*hi*\n</div>'), []);
    assert.deepEqual(parse('<!-- note -->'), []);
  });

  test('inline tags are dropped and the text between them stays', () => {
    assert.deepEqual(parse('Read <a href="javascript:alert(1)">this</a> now'), [
      { type: 'paragraph', children: [text('Read ', 0), text('this', 35), text(' now', 43)] },
    ]);
  });

  test('HTML written as entities or code is text, as written', () => {
    assert.deepEqual(nodesOf(parse('&lt;b&gt; and `<i>`'), 'text')[0]?.text, '<b> and ');
    assert.equal(nodesOf(parse('&lt;b&gt; and `<i>`'), 'inlineCode')[0]?.text, '<i>');
  });
});

describe('references and definitions', () => {
  test('full, collapsed and shortcut references resolve and pass the same checks', () => {
    const links = nodesOf(parse('[A][d] [d][] [d]\n\n[d]: https://example.com/docs'), 'link');
    assert.deepEqual(
      links.map((link) => link.href),
      ['https://example.com/docs', 'https://example.com/docs', 'https://example.com/docs'],
    );
    assert.deepEqual(kindsOf(parse('[A][d]\n\n[d]: javascript:alert(1)')), new Set(['paragraph', 'text']));
    assert.deepEqual(kindsOf(parse('[A][d]\n\n[d]: /relative')), new Set(['paragraph', 'text']));
  });

  test('image references are blocked like images, and kept under an allow-list', () => {
    assert.deepEqual(nodesOf(parse('![c][i]\n\n[i]: https://evil.example/p.png'), 'blockedImage'), [{ type: 'blockedImage', alt: 'c' }]);
    assert.deepEqual(nodesOf(parse('![c][i]\n\n[i]: https://images.example.com/assets/c.png', images), 'image'), [
      { type: 'image', src: 'https://images.example.com/assets/c.png', alt: 'c' },
    ]);
  });

  test('a definition never renders, and the first of two wins', () => {
    assert.deepEqual(parse('[d]: https://example.com/a'), []);
    assert.equal(nodesOf(parse('[x][d]\n\n[d]: https://example.com/a\n[D]: https://example.com/b'), 'link')[0]?.href, 'https://example.com/a');
  });

  test('definitions of earlier blocks come from the context, and leave positions alone', () => {
    const context = { offset: 50, definitions: '[d]: https://example.com/docs' };
    assert.deepEqual(parseBlock('See [the docs][d].', DEFAULT_POLICY, context), [
      {
        type: 'paragraph',
        children: [
          text('See ', 50),
          { type: 'link', href: 'https://example.com/docs', host: 'example.com', external: true, children: [text('the docs', 55)] },
          text('.', 67),
        ],
      },
    ]);
  });

  test('an earlier definition wins over one in the block, as in the whole document', () => {
    const links = nodesOf(parseBlock('[x][d]\n\n[d]: https://example.com/late', DEFAULT_POLICY, { definitions: '[d]: https://example.com/early' }), 'link');
    assert.equal(links[0]?.href, 'https://example.com/early');
  });

  test('only definitions are taken from the context, and an open block cannot swallow them', () => {
    const context = { definitions: 'Injected *text*\n\n[d]: https://example.com/docs' };
    assert.deepEqual(kindsOf(parseBlock('[x][d]', DEFAULT_POLICY, context)), new Set(['paragraph', 'link', 'text']));
    assert.ok(!JSON.stringify(parseBlock('[x][d]', DEFAULT_POLICY, context)).includes('Injected'));
    assert.deepEqual(parseBlock('```js\nlet a;', DEFAULT_POLICY, context), [{ type: 'code', lang: 'js', text: 'let a;' }]);
    assert.deepEqual(parseBlock('Plain', DEFAULT_POLICY, { definitions: 'no definition here' }), [{ type: 'paragraph', children: [text('Plain', 0)] }]);
  });
});

describe('collectDefinitions', () => {
  test('is empty when a block defines nothing', () => {
    assert.equal(collectDefinitions('Just text [not](https://example.com/)'), '');
    assert.equal(collectDefinitions('```\n[d]: https://example.com/\n```'), '');
    assert.equal(collectDefinitions(''), '');
  });

  test('rewrites every definition, nested ones too, one per line, first one first', () => {
    const source = '[a]: https://example.com/a "Title"\n\n> [b]: <https://example.com/b c>\n\n- [c]: mailto:c@example.com\n\n[A]: https://example.com/again';
    assert.equal(collectDefinitions(source), '[a]: <https://example.com/a>\n[b]: <https://example.com/b c>\n[c]: <mailto:c@example.com>');
  });

  test('escapes what would change the address, so that it parses back the same', () => {
    const source = '[x\\]y]: <https://example.com/?a=1&amp;b=\\<2\\>\\\\>';
    const collected = collectDefinitions(source);
    assert.equal(collected, '[x\\]y]: <https://example.com/?a=1\\&b=\\<2\\>\\\\>');
    assert.equal(collectDefinitions(collected), collected);
    assert.equal(nodesOf(parseBlock('[go][X\\]Y]', DEFAULT_POLICY, { definitions: collected }), 'link')[0]?.href, 'https://example.com/?a=1&b=%3C2%3E\\');
  });

  test('keeps a refused address: the reference still meets the check where it is used', () => {
    assert.equal(collectDefinitions('[r]: javascript:alert(1)'), '[r]: <javascript:alert(1)>');
  });
});

describe('limits', () => {
  test('a tree at the depth limit is kept; one level more is its own text', () => {
    const two = renderPolicy({ maxDepth: 2 });
    assert.deepEqual(parse('a', two), [{ type: 'paragraph', children: [text('a', 0)] }]);
    degraded('*a*', two);
    const four = renderPolicy({ maxDepth: 4 });
    assert.equal(parseDetailed('- a', four).degraded, false);
    degraded('- a', renderPolicy({ maxDepth: 3 }));
    assert.equal(parseDetailed('| a |\n|---|\n| b |', renderPolicy({ maxDepth: 3 })).degraded, false);
    degraded('| a |\n|---|\n| b |', renderPolicy({ maxDepth: 2 }));
  });

  test('a tree at the node limit is kept; one node more is its own text', () => {
    assert.equal(parseDetailed('a *b*', renderPolicy({ maxNodes: 4 })).degraded, false);
    degraded('a *b*', renderPolicy({ maxNodes: 3 }));
    assert.equal(parseDetailed('| a |\n|---|\n| b |', renderPolicy({ maxNodes: 5 })).degraded, false);
    degraded('| a |\n|---|\n| b |', renderPolicy({ maxNodes: 4 }));
    assert.equal(parseDetailed('- a\n- b', renderPolicy({ maxNodes: 7 })).degraded, false);
    degraded('- a\n- b', renderPolicy({ maxNodes: 6 }));
  });

  test('a degraded block keeps its offset', () => {
    degraded('> '.repeat(20) + 'deep', DEFAULT_POLICY, 9);
  });

  test('deep quotes, nested lists and nested emphasis are degraded', () => {
    degraded('> '.repeat(13) + 'deep');
    degraded(Array.from({ length: 20 }, (_, level) => `${'  '.repeat(level)}- x`).join('\n'));
    degraded('*a '.repeat(200) + 'b*'.repeat(200));
  });

  test('blocks the parser would spend long on are degraded before parsing', () => {
    const started = performance.now();
    degraded('*a '.repeat(4000) + 'b*'.repeat(4000));
    degraded('|' + ' a |'.repeat(10_000) + '\n|' + '---|'.repeat(10_000) + '\n|' + ' b |'.repeat(10_000));
    degraded('[a]('.repeat(4000));
    degraded('- '.repeat(4000) + 'x');
    degraded('> 1. '.repeat(2000) + 'x');
    degraded(Array.from({ length: 300 }, (_, level) => `${'  '.repeat(level)}- x`).join('\n'));
    assert.ok(performance.now() - started < 1000, 'the guard answers before the parser runs');
  });

  test('the guard counts per paragraph, and leaves code alone', () => {
    const list = Array.from({ length: 300 }, (_, item) => `- **Item ${item}**: *about* it`).join('\n');
    assert.equal(parseDetailed(list, DEFAULT_POLICY).degraded, false);
    const table = ['| a | b |', '|---|---|', ...Array.from({ length: 300 }, (_, row) => `| **${row}** | *x* |`)].join('\n');
    assert.equal(parseDetailed(table, DEFAULT_POLICY).degraded, false);
    const code = '```\n' + 'x = a * b [c] | d > e;\n'.repeat(3000) + '```';
    assert.deepEqual(kindsOf(parse(code)), new Set(['code']));
    const quotedCode = '> ```\n' + '> >>>>>>>>>>>>>>>\n'.repeat(3) + '> ```';
    assert.equal(parseDetailed(quotedCode, DEFAULT_POLICY).degraded, false);
    const headings = Array.from({ length: 300 }, (_, item) => `## *A${item}* **b**`).join('\n');
    assert.equal(parseDetailed(headings, DEFAULT_POLICY).degraded, false);
  });

  test('the guard counts a list and its item as two levels, and a rule of dashes as none', () => {
    assert.equal(parseDetailed('- '.repeat(5) + 'x', renderPolicy({ maxDepth: 12 })).degraded, false);
    degraded('- '.repeat(6) + 'x', renderPolicy({ maxDepth: 11 }));
    degraded('> '.repeat(12) + '- x');
    assert.deepEqual(parse('- - - - - - - - - - - - - - -'), [{ type: 'rule' }]);
    assert.deepEqual(parse('* * * * * * * * * * * * * * *'), [{ type: 'rule' }]);
    assert.deepEqual(parse('Above\r\n\r\n- - - - - - - - - - - - - - -\r\n'), [{ type: 'paragraph', children: [text('Above', 0)] }, { type: 'rule' }]);
    const indented = ['- a', '  - b', '    - c', '      - d'].join('\n');
    assert.equal(parseDetailed(indented, DEFAULT_POLICY).degraded, false);
    const fenced = '- ```\n  ' + '- '.repeat(20) + '\n  ```';
    assert.equal(parseDetailed(fenced, DEFAULT_POLICY).degraded, false);
  });

  test('a small limit still lets the guard parse small blocks', () => {
    assert.equal(parseDetailed('*a* *b* *c* [d] [e]', renderPolicy({ maxNodes: 12 })).degraded, false);
  });
});

describe('never throws', () => {
  const allKinds = (nodes: readonly SafeNode[]) => [...kindsOf(nodes)].every((kind) => NODE_KINDS.includes(kind));
  const fragment = fc.constantFrom(
    '*', '**', '_', '~~', '`', '```', '~~~', '$', '$$', '[', ']', '(', ')', '![', '<', '>', '|', '---', '- ', '1. ', '# ', '\n', '\n\n',
    '  ', '\\', '&amp;', '&#', 'https://example.com/', 'javascript:', '<script>', '</a>', '[x]: ', 'text', '\u202E', '\u200D', '\uD83D', '\r',
  );
  const markdownish = fc.array(fc.oneof(fragment, fc.string({ maxLength: 4 })), { maxLength: 60 }).map((parts) => parts.join(''));

  test('property: any string, any policy of the set, gives a tree of the closed kinds', () => {
    const policies = [DEFAULT_POLICY, renderPolicy({ math: true }), images, renderPolicy({ maxDepth: 3, maxNodes: 20 })];
    fc.assert(
      fc.property(fc.oneof(fc.string(), markdownish), fc.constantFrom(...policies), fc.nat(1000), (source, policy, offset) => {
        const nodes = parseBlock(source, policy, { offset, definitions: '[d]: https://example.com/' });
        assert.ok(Array.isArray(nodes));
        assert.ok(allKinds(nodes));
      }),
      { numRuns: 1500 },
    );
  });

  test('a policy that throws when read degrades the block instead', () => {
    const hostile = new Proxy(DEFAULT_POLICY, {
      get() {
        throw new Error('broken policy');
      },
    });
    degraded('Some *text*', hostile);
  });
});

describe('each rule of the parser can be switched off for the mutation test, and then lets its attack through', () => {
  const without = (rule: PolicyRule) => (candidate: PolicyRule) => candidate === rule;
  const run = (source: string, rule: PolicyRule, policy: RenderPolicy = DEFAULT_POLICY) => parseDetailed(source, policy, {}, without(rule)).nodes;

  test('raw-html: tags become text, in a paragraph and as a block', () => {
    assert.deepEqual(run('a <b>c</b>', 'raw-html'), [
      { type: 'paragraph', children: [text('a ', 0), text('<b>', 2), text('c', 5), text('</b>', 6)] },
    ]);
    assert.deepEqual(run('<script>x</script>', 'raw-html'), [{ type: 'paragraph', children: [text('<script>x</script>', 0)] }]);
  });

  test('references: a link or an image reference skips the checks', () => {
    assert.equal(nodesOf(run('[a][d]\n\n[d]: javascript:x', 'references'), 'link')[0]?.href, 'javascript:x');
    assert.equal(nodesOf(run('![a][d]\n\n[d]: https://evil.example/p.png', 'references'), 'image')[0]?.src, 'https://evil.example/p.png');
  });

  test('link-text: invisible characters stay', () => {
    assert.equal(nodesOf(run('[a\u200Bb](https://example.com/)', 'link-text'), 'text')[0]?.text, 'a\u200Bb');
    assert.equal(nodesOf(run('![\u202Ex](https://example.com/p.png)', 'link-text'), 'blockedImage')[0]?.alt, '\u202Ex');
  });

  test('code-lang: any language name stays', () => {
    assert.equal(nodesOf(run('```js"x\nlet a;\n```', 'code-lang'), 'code')[0]?.lang, 'js"x');
  });

  test('max-depth and max-nodes: the tree is kept whole', () => {
    assert.equal(parseDetailed('> '.repeat(20) + 'deep', DEFAULT_POLICY, {}, without('max-depth')).degraded, false);
    assert.equal(parseDetailed('*a* '.repeat(3000), DEFAULT_POLICY, {}, without('max-nodes')).degraded, false);
  });
});
