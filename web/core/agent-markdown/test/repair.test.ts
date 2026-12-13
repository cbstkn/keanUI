// The open tail of a streaming answer is repaired before it is parsed, so that
// half a construct never shows its markers as text: open fences and `$$`
// blocks close, open emphasis and code close at the end, a trailing marker
// that opens nothing yet goes, an unfinished link shows its words and an
// unfinished image nothing. Repairing twice is repairing once, and a
// well-formed source is left as it is.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { repairPasses, repairTail } from '../src/repair.ts';

const cases = (pairs: readonly (readonly [string, string])[], math = false) => {
  for (const [source, expected] of pairs) {
    const repaired = repairTail(source, { math });
    assert.equal(repaired, expected, JSON.stringify(source));
    assert.equal(repairTail(repaired, { math }), repaired, `idempotent: ${JSON.stringify(source)}`);
  }
};

describe('open blocks', () => {
  test('an open fence closes with its own marker', () => {
    cases([
      ['```ts\nconst a', '```ts\nconst a\n```'],
      ['```', '```\n```'],
      ['~~~~\nx\n```', '~~~~\nx\n```\n~~~~'],
      ['Intro\n```\nx **y', 'Intro\n```\nx **y\n```'],
      ['```\nx\n', '```\nx\n```'],
    ]);
  });

  test('a fence in a list item closes at the item’s indent', () => {
    cases([['1. Run:\n   ```sh\n   npm i', '1. Run:\n   ```sh\n   npm i\n   ```']]);
  });

  test('with math, an open `$$` block closes', () => {
    cases([['$$\nx^2', '$$\nx^2\n$$']], true);
    cases([['- $$\n  x^2', '- $$\n  x^2\n  $$']], true);
    cases([['$$\nx^2', '$$\nx^2']], false);
  });
});

describe('open inline marks in the last line', () => {
  test('strong, emphasis, strikethrough and code close at the end', () => {
    cases([
      ['Done **bo', 'Done **bo**'],
      ['a *b', 'a *b*'],
      ['a __b', 'a __b__'],
      ['a _b', 'a _b_'],
      ['a ~~b', 'a ~~b~~'],
      ['a `b', 'a `b`'],
      ['a ``b ` c', 'a ``b ` c``'],
      ['***a', '***a***'],
    ]);
  });

  test('nested marks close in reverse order, and nothing inside code counts', () => {
    cases([
      ['**a *b', '**a *b***'],
      ['**a `b *c', '**a `b *c`**'],
      ['_a **b ~~c', '_a **b ~~c~~**_'],
    ]);
  });

  test('a mark closes against the last word, not after a space', () => {
    cases([
      ['**bold ', '**bold**'],
      ['*it.  ', '*it.*'],
    ]);
  });

  test('what cannot open is left alone', () => {
    cases([
      ['snake_case_name', 'snake_case_name'],
      ['2 * 3 = 6', '2 * 3 = 6'],
      ['a \\*b', 'a \\*b'],
      ['a ** b', 'a ** b'],
      ['see https://example.com/_private', 'see https://example.com/_private'],
      ['see <https://example.com/*x>', 'see <https://example.com/*x>'],
      ['~ five', '~ five'],
    ]);
  });

  test('a paragraph over several lines is one context; a heading or an item line is its own', () => {
    cases([
      ['**bold\nmore', '**bold\nmore**'],
      ['> a **b', '> a **b**'],
      ['> a **b\n> c', '> a **b\n> c**'],
      ['- a **b', '- a **b**'],
      ['- a\n  **b', '- a\n  **b**'],
      ['## Ti **x', '## Ti **x**'],
      ['# A *b\nText', '# A *b\nText'],
      ['- [ ] task *a', '- [ ] task *a*'],
      ['- [x]', '- [x]'],
    ]);
  });
});

describe('trailing markers that open nothing yet', () => {
  test('are dropped', () => {
    cases([
      ['Done **', 'Done '],
      ['Text [', 'Text '],
      ['a `', 'a '],
      ['a ``', 'a '],
      ['x ~', 'x '],
      ['word**', 'word'],
      ['*', ''],
      ['a ** **', 'a ** '],
      ['a **b** _', 'a **b** '],
    ]);
  });

  test('a closing run stays', () => {
    cases([
      ['a **b**', 'a **b**'],
      ['`code`', '`code`'],
    ]);
  });

  test('with math, a trailing dollar opens nothing yet', () => {
    cases([['costs $', 'costs ']], true);
    cases([['costs $', 'costs $']], false);
    cases([['a $x', 'a $x']], false);
  });
});

describe('unfinished links, images and references', () => {
  test('an unfinished link shows its words', () => {
    cases([
      ['See [docs](https://exa', 'See docs'],
      ['See [docs](', 'See docs'],
      ['See [do', 'See do'],
      ['See [docs][', 'See docs'],
      ['See [docs]', 'See docs'],
      ['See ![a picture]', 'See '],
      ['See [docs][re', 'See docs'],
      ['See [**bo', 'See **bo**'],
      ['[a [b', 'a b'],
      ['See [a](https://x.example/(y', 'See a'],
      ['See [a](https://x.example/\\)y', 'See a'],
      ['See [a][b\\]c', 'See a'],
    ]);
  });

  test('an unfinished image shows nothing', () => {
    cases([
      ['a ![alt](https://img', 'a '],
      ['a ![al', 'a '],
      ['![a][r', ''],
      ['x ![', 'x '],
    ]);
  });

  test('finished links, images and brackets are kept', () => {
    cases([
      ['See [docs](https://docs.example.com/a_(b)) now', 'See [docs](https://docs.example.com/a_(b)) now'],
      ['See [docs][ref] and ![x](https://i.example/a.png "t")', 'See [docs][ref] and ![x](https://i.example/a.png "t")'],
      ['`[not a link`', '`[not a link`'],
      ['a \\[b', 'a \\[b'],
      ['See [a][b] now', 'See [a][b] now'],
    ]);
  });
});

describe('tables', () => {
  test('a header row without its delimiter row yet shows nothing', () => {
    cases([
      ['| Item | Va', ''],
      ['| Item | Value |', ''],
      ['| Item | Value |\n|---', ''],
      ['| Item | Value |\n|---|', ''],
      ['Intro\n| a |', 'Intro'],
      ['| a |\n| b', ''],
    ]);
  });

  test('a table with its delimiter row is kept, and so is a row being written', () => {
    cases([
      ['| Item | Value |\n|---|--', '| Item | Value |\n|---|--'],
      ['| a | b |\n|:-|-:|\n| 1 | 2', '| a | b |\n|:-|-:|\n| 1 | 2'],
      ['| a | b |\n|---|---|\n| **x', '| a | b |\n|---|---|\n| **x**'],
    ]);
  });
});

describe('well-formed sources', () => {
  test('are returned unchanged', () => {
    cases([
      ['Done **bold**.', 'Done **bold**.'],
      ['# Title', '# Title'],
      ['- a\n- b', '- a\n- b'],
      ['***', '***'],
      ['Title\n---', 'Title\n---'],
      ['[x](https://a.example)', '[x](https://a.example)'],
      ['Text with `code`.', 'Text with `code`.'],
      ['a\n\n```\nx\n```', 'a\n\n```\nx\n```'],
      ['| a |\n|---|\n| 1 |', '| a |\n|---|\n| 1 |'],
      ['> quote **b**', '> quote **b**'],
      ['', ''],
    ]);
    cases(
      [
        ['$$\nx\n$$', '$$\nx\n$$'],
        ['a $x$ b', 'a $x$ b'],
        ['a $x *y', 'a $x *y$'],
        ['**a $x', '**a $x$**'],
        ['a $x$$', 'a $x$$ $'],
      ],
      true,
    );
  });
});

describe('found by the properties', () => {
  test('a code span whose text ends in a backtick closes after a space', () => {
    cases([
      ['`*``', '`*`` `'],
      ['``*`', '``*` ``'],
    ]);
  });
});

describe('marks and links', () => {
  test('marks inside a finished link stay inside it; marks before it close after it', () => {
    cases([
      ['[**a](https://x.example/) b', '[**a](https://x.example/) b'],
      ['x **[a](https://x.example/) b', 'x **[a](https://x.example/) b**'],
    ]);
  });
});

describe('what is not markdown text', () => {
  test('a value that is not a string repairs to nothing', () => {
    assert.equal(repairTail(undefined as unknown as string), '');
  });

  test('an open HTML block is left as it is: it is dropped whole', () => {
    cases([['<!-- note **a', '<!-- note **a']]);
  });

  test('the passes are bounded', () => {
    assert.equal(repairPasses('**a\n| b', false, 1), '**a');
    assert.equal(repairPasses('**a\n| b', false, 3), '**a**');
  });
});
