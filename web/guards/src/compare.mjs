/**
 * Compares two runs of a gallery: the pictures of every state, pixel by pixel with anti-aliasing tolerated, and the
 * accessibility trees, which must be equal. No stored picture is needed in the repository: the earlier run is any
 * folder of pictures the guards wrote (`screenshots/`), kept aside before a change.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

/** Every `.png` under a folder, as paths relative to it, sorted. */
export function pictures(folder) {
  const found = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.png')) found.push(relative(folder, path));
    }
  };
  walk(folder);
  return found.sort();
}

/**
 * The pixels two pictures differ by. `threshold` is pixelmatch's colour distance (0 to 1); anti-aliased pixels are
 * not counted. Pictures of different sizes differ in their size, and every pixel counts.
 */
export function comparePictures(before, after, { threshold = 0.1, diff } = {}) {
  const a = PNG.sync.read(before);
  const b = PNG.sync.read(after);
  if (a.width !== b.width || a.height !== b.height) {
    return { size: { before: [a.width, a.height], after: [b.width, b.height] }, pixels: Math.max(a.width * a.height, b.width * b.height) };
  }
  const output = diff ? new PNG({ width: a.width, height: a.height }) : undefined;
  const pixels = pixelmatch(a.data, b.data, output?.data, a.width, a.height, { threshold, includeAA: false });
  if (output && pixels > 0) {
    mkdirSync(dirname(diff), { recursive: true });
    writeFileSync(diff, PNG.sync.write(output));
  }
  return { size: null, pixels };
}

/**
 * Compares every picture of two runs. Returns the pictures missing from either and those that differ, with the
 * pixels each differs by; a diff image is written for each one that differs, under `diffs` when given.
 */
export function compareRuns(beforeFolder, afterFolder, { threshold, diffs } = {}) {
  const before = new Set(pictures(beforeFolder));
  const after = new Set(pictures(afterFolder));
  const missing = [...before].filter((file) => !after.has(file));
  const added = [...after].filter((file) => !before.has(file));
  const differ = [];
  let same = 0;
  for (const file of before) {
    if (!after.has(file)) continue;
    const result = comparePictures(readFileSync(join(beforeFolder, file)), readFileSync(join(afterFolder, file)), {
      threshold,
      diff: diffs ? join(diffs, file) : undefined,
    });
    if (result.pixels === 0) same++;
    else differ.push({ file, ...result });
  }
  return { compared: same + differ.length, same, differ, missing, added };
}

/** The lines of two accessibility trees that differ, state by state: equal trees give an empty list. */
export function compareTrees(before, after) {
  const differences = [];
  const looks = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const look of looks) {
    const states = new Set([...Object.keys(before[look] ?? {}), ...Object.keys(after[look] ?? {})]);
    for (const state of states) {
      const was = before[look]?.[state];
      const is = after[look]?.[state];
      if (was !== is) differences.push({ look, state, before: was ?? null, after: is ?? null });
    }
  }
  return differences;
}

/** Reads a recording of accessibility trees, or nothing when the file is missing. */
export function readTrees(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

/**
 * Holds the trees found in a run to a recording: their differences, and, when there are any, the trees found written
 * to `out` (a folder made if missing), where a reviewer reads them, compares them with the recording, or keeps them as
 * the new recording once the change is meant.
 */
export function holdTrees(recorded, found, out) {
  const differences = compareTrees(recorded, found);
  if (differences.length > 0) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(found, null, 2)}\n`);
  }
  return differences;
}
