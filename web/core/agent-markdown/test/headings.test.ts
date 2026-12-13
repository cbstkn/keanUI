// The outline an answer's headings make under the heading of their message: never a level skipped.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { levelsBefore, parseBlock, placeHeadings, renderPolicy, splitBlocks, type SafeNode } from '../src/index.ts';

const POLICY = renderPolicy({});
const blocks = (markdown: string): SafeNode[][] => splitBlocks(markdown).map((block) => parseBlock(block.source, POLICY));
const placed = (markdown: string, base = 3): number[] => {
  const all = blocks(markdown);
  const before = levelsBefore(all, base);
  return all.flatMap((nodes, index) => [...placeHeadings(nodes, base, before[index] ?? base).levels.values()]);
};

describe('placeHeadings and levelsBefore', () => {
  test('a heading sits under the message: # is one below it, and the levels below follow in turn', () => {
    assert.deepEqual(placed('# One\n\n## Two\n\n### Three\n\n#### Four\n\n###### Six'), [4, 5, 6, 6, 6]);
    assert.deepEqual(placed('# One\n\n## Two', 2), [3, 4]);
  });

  test('an answer that starts deeper, or jumps, still reads as an outline', () => {
    assert.deepEqual(placed('## Terms\n\ntext\n\n#### Notice\n\n# Top\n\n### Detail'), [4, 5, 4, 5]);
  });

  test('headings in a quotation and in the items of a list count, in the order of the text', () => {
    assert.deepEqual(placed('> ### Quoted\n\n- item\n\n  ##### In a list\n\n## After'), [4, 5, 5]);
  });

  test('a block without a heading passes the level before it on', () => {
    const all = blocks('# One\n\nplain\n\n```\ncode\n```\n\n## Two');
    assert.deepEqual(levelsBefore(all, 3), [3, 4, 4, 4]);
    assert.equal(placeHeadings(all[1] ?? [], 3, 4).last, 4);
    assert.equal(placeHeadings(all[1] ?? [], 3, 4).levels.size, 0);
  });
});
