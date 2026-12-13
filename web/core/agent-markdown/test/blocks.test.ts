// The line scanner that cuts the text of a part into blocks. Only the last
// block is open; every other block is closed and never changes as the text
// grows, so it is parsed once. A block ends at a blank line, except inside a
// fence, a `$$` block, an HTML block that runs to its end marker, and a list or
// indented code that goes on after the blank line.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { splitBlocks, type Block } from '../src/blocks.ts';

const sources = (markdown: string, math = false) => splitBlocks(markdown, { math }).map((block) => block.source);

describe('blocks of a whole text', () => {
  test('no text, or only blank lines, has no block', () => {
    assert.deepEqual(splitBlocks(''), []);
    assert.deepEqual(splitBlocks('\n\n  \n'), []);
  });

  test('each block has its index as key, its source, where it starts, and only the last is open', () => {
    const text = '# Title\n\nOne line\nand another\n\n- item';
    assert.deepEqual(splitBlocks(text), [
      { key: '0', source: '# Title', closed: true, offset: 0 },
      { key: '1', source: 'One line\nand another', closed: true, offset: 9 },
      { key: '2', source: '- item', closed: false, offset: 31 },
    ] satisfies Block[]);
    for (const block of splitBlocks(text)) assert.equal(text.slice(block.offset, block.offset + block.source.length), block.source);
  });

  test('leading and repeated blank lines belong to no block', () => {
    const blocks = splitBlocks('\n\n  \nA\n\n\n\nB\n');
    assert.deepEqual(
      blocks.map(({ source, offset }) => [source, offset]),
      [
        ['A', 5],
        ['B', 10],
      ],
    );
  });

  test('a line of whitespace counts as blank; Windows line ends work', () => {
    assert.deepEqual(sources('A\n \t \nB'), ['A', 'B']);
    assert.deepEqual(sources('A\r\n\r\nB\r\nC'), ['A', 'B\r\nC']);
  });

  test('a block without a blank line after a fence, a heading or a table stays one block', () => {
    assert.deepEqual(sources('# A\nText\n```\ncode\n```\nMore'), ['# A\nText\n```\ncode\n```\nMore']);
  });
});

describe('fences', () => {
  test('a fenced code block keeps its blank lines', () => {
    assert.deepEqual(sources('Intro\n\n```ts\nconst a = 1;\n\n\nconst b = 2;\n```\n\nAfter'), [
      'Intro',
      '```ts\nconst a = 1;\n\n\nconst b = 2;\n```',
      'After',
    ]);
  });

  test('a fence closes only with its own marker, at least as long', () => {
    assert.deepEqual(sources('````\n```\n\nx\n````\n\nAfter'), ['````\n```\n\nx\n````', 'After']);
    assert.deepEqual(sources('~~~\n```\n\nx\n~~~\n\nAfter'), ['~~~\n```\n\nx\n~~~', 'After']);
    assert.deepEqual(sources('```\n``` not a closer\n\nx\n```\n\nAfter'), ['```\n``` not a closer\n\nx\n```', 'After']);
  });

  test('a fence may be indented up to three spaces; four is indented code', () => {
    assert.deepEqual(sources('   ```\na\n\nb\n   ```\n\nAfter'), ['   ```\na\n\nb\n   ```', 'After']);
    assert.deepEqual(sources('    ```\n\nAfter'), ['    ```', 'After']);
  });

  test('a backtick fence whose info has a backtick is not a fence', () => {
    assert.deepEqual(sources('``` a`b\n\nAfter'), ['``` a`b', 'After']);
  });

  test('a fence that is still open runs to the end and is the open tail', () => {
    const blocks = splitBlocks('Intro\n\n```py\nprint(1)\n\n# more');
    assert.deepEqual(
      blocks.map(({ source, closed }) => [source, closed]),
      [
        ['Intro', true],
        ['```py\nprint(1)\n\n# more', false],
      ],
    );
  });

  test('a fence inside a list item keeps the item together', () => {
    assert.deepEqual(sources('1. Install:\n\n   ```sh\n   npm i\n\n   npm test\n   ```\n\nAfter'), [
      '1. Install:\n\n   ```sh\n   npm i\n\n   npm test\n   ```',
      'After',
    ]);
    assert.deepEqual(sources('- ```\n  a\n\n  b\n  ```\n\nAfter'), ['- ```\n  a\n\n  b\n  ```', 'After']);
  });

  test('a fence in a list item ends with the item', () => {
    assert.deepEqual(sources('- ```\n  a\nb\n\nAfter'), ['- ```\n  a\nb', 'After']);
  });

  test('a fence in a quote ends with the quote', () => {
    assert.deepEqual(sources('> ```\n> a\n\nAfter'), ['> ```\n> a', 'After']);
  });
});

describe('math blocks', () => {
  test('with math, a `$$` block keeps its blank lines', () => {
    assert.deepEqual(sources('$$\na\n\nb\n$$\n\nAfter', true), ['$$\na\n\nb\n$$', 'After']);
    assert.deepEqual(sources('$$$\n$$\n\nb\n$$$\n\nAfter', true), ['$$$\n$$\n\nb\n$$$', 'After']);
  });

  test('without math, or with a dollar in its meta, `$$` is text', () => {
    assert.deepEqual(sources('$$\na\n\nb\n$$'), ['$$\na', 'b\n$$']);
    assert.deepEqual(sources('$$ x $$\n\nb', true), ['$$ x $$', 'b']);
  });
});

describe('HTML blocks that run to an end marker', () => {
  test('a comment, a script, a processing instruction, a declaration and CDATA keep their blank lines', () => {
    assert.deepEqual(sources('<!--\n\nhidden\n\n-->\n\nAfter'), ['<!--\n\nhidden\n\n-->', 'After']);
    assert.deepEqual(sources('<script>\n\nx\n\n</script>\n\nAfter'), ['<script>\n\nx\n\n</script>', 'After']);
    assert.deepEqual(sources('<PRE>\n\nx\n</pre>\n\nAfter'), ['<PRE>\n\nx\n</pre>', 'After']);
    assert.deepEqual(sources('<?php\n\n?>\n\nAfter'), ['<?php\n\n?>', 'After']);
    assert.deepEqual(sources('<!DOCTYPE\n\nhtml>\n\nAfter'), ['<!DOCTYPE\n\nhtml>', 'After']);
    assert.deepEqual(sources('<![CDATA[\n\n]]>\n\nAfter'), ['<![CDATA[\n\n]]>', 'After']);
  });

  test('one that ends on its own line closes there', () => {
    assert.deepEqual(sources('<!-- a -->\n\nAfter'), ['<!-- a -->', 'After']);
  });

  test('an ordinary tag ends at the blank line', () => {
    assert.deepEqual(sources('<div>\n\nAfter'), ['<div>', 'After']);
  });
});

describe('lists and indented code go on after a blank line', () => {
  test('a loose list is one block', () => {
    assert.deepEqual(sources('- a\n\n- b\n\n  more of b\n\nAfter'), ['- a\n\n- b\n\n  more of b', 'After']);
    assert.deepEqual(sources('1. a\n\n2. b\n\n3) c'), ['1. a\n\n2. b\n\n3) c']);
  });

  test('a list that starts inside a block keeps the items that follow', () => {
    assert.deepEqual(sources('Steps:\n- a\n\n- b'), ['Steps:\n- a\n\n- b']);
  });

  test('a list ends at a blank line followed by a line that neither is an item nor is indented', () => {
    assert.deepEqual(sources('- a\n\nAfter\n\n- b'), ['- a', 'After', '- b']);
  });

  test('a list marker after a block without a list starts a new block', () => {
    assert.deepEqual(sources('Para\n\n- a'), ['Para', '- a']);
  });

  test('indented code keeps its blank lines', () => {
    assert.deepEqual(sources('    a\n\n    b\n\nAfter'), ['    a\n\n    b', 'After']);
  });

  test('a thematic break made of list characters is kept with what goes on after it', () => {
    assert.deepEqual(sources('* * *\n\n* a'), ['* * *\n\n* a']);
  });
});

describe('the last line', () => {
  test('a line without its newline belongs to the tail', () => {
    assert.deepEqual(sources('Text\n  '), ['Text\n  ']);
    assert.deepEqual(sources('A\n\nB'), ['A', 'B']);
  });

  test('a new block after a list is recognised only once its line is complete', () => {
    assert.deepEqual(sources('- a\n\n-'), ['- a\n\n-']);
    assert.deepEqual(sources('- a\n\n12'), ['- a\n\n12']);
    assert.deepEqual(sources('- a\n\n12.'), ['- a\n\n12.']);
    assert.deepEqual(sources('- a\n\n12\n'), ['- a', '12']);
    assert.deepEqual(sources('- a\n\n- b\n'), ['- a\n\n- b']);
    assert.deepEqual(sources('- a\n\nAft'), ['- a', 'Aft']);
    assert.deepEqual(sources('- a\n\n-x'), ['- a', '-x']);
  });

  test('a blank line without its newline does not end a block', () => {
    const blocks = splitBlocks('Text\n   ');
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0]?.closed, false);
  });

  test('trailing blank lines are not part of the open block', () => {
    assert.deepEqual(splitBlocks('Text\n\n'), [{ key: '0', source: 'Text', closed: false, offset: 0 }]);
  });
});

describe('blocks only append', () => {
  test('the closed blocks of every prefix are the first blocks of the whole text', () => {
    const text = '# T\n\nPara *em*\n\n- a\n\n- b\n\n  c\n\n```js\nx\n\ny\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> q\n\nEnd.';
    const whole = splitBlocks(text);
    for (let end = 0; end <= text.length; end += 1) {
      const closed = splitBlocks(text.slice(0, end)).filter((block) => block.closed);
      assert.deepEqual(closed, whole.slice(0, closed.length).map((block) => ({ ...block, closed: true })), `prefix ${end}`);
    }
  });
});
