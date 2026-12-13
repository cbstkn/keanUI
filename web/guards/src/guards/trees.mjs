/**
 * The accessibility tree of every screen and state, held to a recording: a phone and a desktop, in each language.
 * A change to what a reader meets (a role, a name, a state, a text) fails here until the recording is made again on
 * purpose (`keanu-ui-guards record-trees`), in a commit of its own that says why. When they differ, the trees found
 * are written to `trees.json` in the gallery's folder of pictures.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';

import { holdTrees, readTrees } from '../compare.mjs';
import { LOCALES, runs, startGallery, visit } from '../gallery.mjs';
import { recordTrees, treeLooks } from '../record.mjs';

/** Registers the tree guard of a gallery (`defineGallery`), held to the recording at `recording`, with the test runner. */
export function trees(config, recording) {
  test('every screen and state has the accessibility tree of the recording, on a phone and a desktop, in both languages', async () => {
    const expected = readTrees(recording);
    assert.ok(expected, `No recording at ${recording}: make one with keanu-ui-guards record-trees.`);
    const gallery = await startGallery(config);
    try {
      const found = await recordTrees({ gallery, screens: config.screens, looks: treeLooks(LOCALES), visit, runs });
      // On a difference the trees found go next to the pictures, to compare with the recording or to keep as it.
      const out = join(config.screenshots, 'trees.json');
      const differences = holdTrees(expected, found, out);
      console.log(`${Object.values(found).reduce((sum, look) => sum + Object.keys(look).length, 0)} trees compared, ${differences.length} differ.`);
      assert.deepEqual(differences, [], `The trees found are in ${out}.`);
    } finally {
      await gallery.close();
    }
  });
}
