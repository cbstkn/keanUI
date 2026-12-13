#!/usr/bin/env node
/**
 * The guards' tools for a person at a terminal:
 *
 *   keanu-ui-guards record-trees <gallery config module> <recording.json>   record the trees of every state
 *   keanu-ui-guards compare-pictures <before folder> <after folder> [diffs folder]
 *
 * A gallery config module is the one its tests import (`test/gallery.config.mjs`), exporting `defineGallery(…)`.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { compareRuns, LOCALES, recordTrees, runs, startGallery, treeLooks, visit } from '../src/index.mjs';

const [command, ...args] = process.argv.slice(2);

if (command === 'record-trees' && args.length === 2) {
  const config = (await import(pathToFileURL(resolve(args[0])).href)).default;
  const gallery = await startGallery(config);
  try {
    const recording = await recordTrees({ gallery, screens: config.screens, looks: treeLooks(LOCALES), visit, runs });
    writeFileSync(resolve(args[1]), JSON.stringify(recording, null, 1) + '\n');
    console.log(`Recorded ${Object.values(recording).reduce((sum, look) => sum + Object.keys(look).length, 0)} trees in ${args[1]}.`);
  } finally {
    await gallery.close();
  }
} else if (command === 'compare-pictures' && (args.length === 2 || args.length === 3)) {
  const result = compareRuns(resolve(args[0]), resolve(args[1]), { diffs: args[2] && resolve(args[2]) });
  console.log(JSON.stringify({ ...result, differ: result.differ.sort((a, b) => b.pixels - a.pixels) }, null, 2));
  process.exitCode = result.differ.length || result.missing.length ? 1 : 0;
} else {
  console.error('Usage: keanu-ui-guards record-trees <gallery config module> <recording.json>\n       keanu-ui-guards compare-pictures <before> <after> [diffs]');
  process.exitCode = 2;
}
