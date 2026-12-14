/**
 * The parity guard: every screen, state and look of the Angular gallery beside the same of the React gallery, with
 * no stored baseline. Four measures gate. The accessibility trees are equal; the boxes of paired parts are within
 * one pixel; the computed styles of the fixed list are equal on every paired part; and the key scripts give the same
 * focus, the same floating parts and the same announcements after every key. The pictures are a fifth measure,
 * reported with a diff image and never gated.
 *
 * A difference that cannot be removed is listed in `parity/differences.json` with its size and its reason. A
 * difference that is not listed fails the guard, and so does a listed one that no longer occurs.
 *
 * Every screen and state is required on both sides unless an exact completeness entry accounts for it.
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';

import { runs, visit } from '../gallery.mjs';
import { checkEntries, compareKeys, compareState, listed, matchDifferences } from './compare.mjs';
import { play, shardScripts } from './keys.mjs';
import { measure } from './measure.mjs';
import { galleryShards, PARITY_LOOKS, partNames, startPair } from './pair.mjs';
import { comparePair, picture } from './pixels.mjs';

/** The most differences a shard prints; the report holds them all. */
const PRINTED = 30;

function selection(items, variable) {
  if (!process.env[variable]) return items;
  const requested = process.env[variable].split(',');
  const unknown = requested.filter((name) => !items.some((item) => item.name === name));
  assert.equal(unknown.length, 0, `${variable}: unknown names: ${unknown.join(', ')}`);
  return items.filter((item) => requested.includes(item.name));
}

function missingFrom(shard) {
  const screen = shard.screen;
  const absent = (state, part, kind) => ({ screen: screen.name, state, look: 'configuration', check: 'completeness', part, measured: `missing ${kind}` });
  const sides = Object.keys(screen.twins);
  const missing = sides.find((side) => !screen.twins[side]);
  if (missing) return shard.rest ? [absent('rest', missing, 'screen')] : [];
  return shard.states.flatMap((state) => sides.filter((side) => !screen.statesBySide[side].has(state.name)).map((side) => absent(state.name, side, 'state')));
}

/**
 * Registers the parity guard with the test runner.
 *
 * `angular` and `react` are the two galleries (`defineGallery`); `parts` the part classes of the component manifest,
 * which parts are paired by; `differences` the path of the list of justified differences; `report` the folder the
 * report and the pictures that differ go to. PARITY_SHARDS and PARITY_LOOKS (names, with commas) narrow a run to
 * some shards or looks while a difference is worked on; such a run does not look for stale entries.
 */
export function parity({ angular, react, parts, hosts = {}, differences, report, concurrency = Math.max(2, Math.min(4, availableParallelism() - 1)) }) {
  const names = { ...partNames(parts), hosts };
  const entries = JSON.parse(readFileSync(differences, 'utf8'));
  assert.deepEqual(checkEntries(entries), []);
  const union = galleryShards(angular, react);
  const all = selection(union, 'PARITY_SHARDS');
  const looks = selection(PARITY_LOOKS, 'PARITY_LOOKS');
  const started = Date.now();
  const found = union.flatMap(missingFrom);
  const pictures = [];
  const counts = { states: 0, parts: 0, scripts: 0, keys: 0, pictures: 0 };
  let pair;


  const statesFor = (shard, look) => {
    const { angular: angularStates, react: reactStates } = shard.screen.statesBySide;
    return shard.states.filter((state) => angularStates.has(state.name) && reactStates.has(state.name) && runs(state, look));
  };

  /** Compares everything a shard holds in one look; returns the differences found, as they are listed. */
  async function compareIn(shard, look) {
    const screen = shard.screen;
    if (!screen.twins.angular || !screen.twins.react) return [];
    const states = statesFor(shard, look);
    const scripts = look.keys ? shardScripts({ angular, react }, shard, look) : [];
    if (!shard.rest && states.length === 0 && scripts.length === 0) return [];
    const local = [];
    const pages = await pair.pages(look);
    const both = async (work) => Object.fromEntries(await Promise.all(pair.sides.map(async (side) => [side, await work(pages[side], side)])));
    const open = (page, side, query) => visit(page, pair[side].origin, look, screen.twins[side].slug, query);
    const enter = (page, side, state) => screen.statesBySide[side].get(state.name).enter(page);
    const leave = (page, side, state) => screen.statesBySide[side].get(state.name).leave(page);
    const record = (state, differencesFound) => {
      for (const difference of differencesFound) local.push({ screen: screen.name, state, look: look.name, ...listed(difference, look) });
    };
    const compareAt = async (state) => {
      const measured = await both((page) => measure(page, names));
      record(state, compareState(measured.angular, measured.react));
      counts.states += 1;
      counts.parts += measured.angular.parts.length;
    };
    /**
     * The pictures of a state, on a page opened for each: a picture of a whole page turns a phone's touch screen
     * into a pointer that hovers until the page loads again, so no picture is taken where a measure follows it.
     */
    const pictureAt = async (state) => {
      const name = state ? state.name : 'rest';
      await both(async (page, side) => {
        await open(page, side);
        if (state) await enter(page, side, state);
      });
      const taken = await both((page) => picture(page, { overlay: Boolean(state?.overlay) }));
      if (state) await both((page, side) => leave(page, side, state));
      const folder = join(report, look.name);
      mkdirSync(folder, { recursive: true });
      const file = state ? `${screen.name}-${name}` : screen.name;
      const result = comparePair(taken.angular, taken.react, folder, file);
      counts.pictures += 1;
      if (result.pixels > 0) pictures.push({ screen: screen.name, state: name, look: look.name, ...result, diff: result.size ? null : join(look.name, `${file}.diff.png`) });
    };
    let at = 'opening';
    try {
      await both(open);
      if (shard.rest) {
        at = 'rest';
        await compareAt('rest');
      }
      for (const state of states) {
        at = state.name;
        await both((page, side) => enter(page, side, state));
        await compareAt(state.name);
        await both((page, side) => leave(page, side, state));
      }
      for (const script of scripts) {
        at = script.name;
        const state = script.state && screen.states.find((candidate) => candidate.name === script.state);
        const logs = await both(async (page, side) => {
          await open(page, side, script.query);
          if (state) await enter(page, side, state);
          await page.bringToFront();
          await script.start(page);
          return play(page, script, names);
        });
        record(script.name, compareKeys(logs.angular, logs.react));
        counts.scripts += 1;
        counts.keys += logs.angular.length;
      }
      if (look.pixels) {
        at = 'pictures';
        if (shard.rest) await pictureAt(null);
        for (const state of states) await pictureAt(state);
      }
    } catch (error) {
      throw new Error(`${shard.name}, ${at}, ${look.name}: ${error.message}`, { cause: error });
    } finally {
      await Promise.all(pair.sides.map((side) => pages[side].context().close()));
    }
    return local;
  }

  const line = (difference) => `${difference.screen} | ${difference.state} | ${difference.look} | ${difference.check} | ${difference.part}\n    ${(difference.detail ?? difference.measured).replaceAll('\n', '\n    ')}${difference.detail ? `\n    listed as ${difference.measured}` : ''}`;

  describe('the Angular and the React gallery, side by side', { concurrency }, () => {
    before(async () => {
      rmSync(report, { recursive: true, force: true });
      mkdirSync(report, { recursive: true });
      const { unlisted } = matchDifferences(found, entries);
      for (const difference of unlisted) console.log(line(difference));
      assert.equal(unlisted.length, 0, `${unlisted.length} gallery completeness differences are not listed in parity/differences.json`);
      assert(
        all.some((shard) => shard.screen.twins.angular && shard.screen.twins.react && (shard.rest || looks.some((look) => statesFor(shard, look).length))),
        'No shared gallery states in the selected shards and looks',
      );
      pair = await startPair(angular, react);
    });
    after(async () => pair?.close());

    for (const shard of all) {
      test(`${shard.name}: the same tree, geometry, styles and keys in both galleries, in every look`, async () => {
        const local = [];
        for (const look of looks) local.push(...(await compareIn(shard, look)));
        found.push(...local);
        const { unlisted } = matchDifferences(local, entries);
        console.log(`${shard.name}: ${local.length} differences, ${local.length - unlisted.length} listed, ${unlisted.length} not.`);
        for (const difference of unlisted.slice(0, PRINTED)) console.log(`  ${line(difference)}`);
        if (unlisted.length > PRINTED) console.log(`  and ${unlisted.length - PRINTED} more, in ${join(report, 'parity-report.json')}`);
        assert.equal(unlisted.length, 0, `${unlisted.length} differences between the galleries are not listed in parity/differences.json`);
      });
    }
  });

  test('the list of justified differences is well formed, and every difference it lists still occurs', () => {
    const { unlisted, justified, stale } = matchDifferences(found, entries);
    const by = (check) => found.filter((difference) => difference.check === check).length;
    const seconds = Math.round((Date.now() - started) / 1000);
    const summary = {
      shards: all.map((shard) => shard.name),
      looks: looks.map((look) => look.name),
      seconds,
      compared: counts,
      differences: {
        completeness: by('completeness'),
        tree: by('tree'),
        geometry: by('geometry'),
        style: by('style'),
        keys: by('keys'),
        unlisted: unlisted.length,
        listed: found.length - unlisted.length,
      },
      entries: { listed: entries.length, justified: justified.length, stale: stale.length },
      pictures: { compared: counts.pictures, differ: pictures.length },
    };
    writeFileSync(join(report, 'parity-report.json'), JSON.stringify({ ...summary, unlisted, stale, found, pictureDifferences: pictures.sort((a, b) => b.pixels - a.pixels) }, null, 1) + '\n');
    console.log(
      `Parity: ${counts.states} states in their looks (${looks.length} looks), ${counts.parts} parts paired, ${counts.scripts} key scripts (${counts.keys} keys) in ${seconds} s.\n` +
        `Differences: completeness ${summary.differences.completeness}, tree ${summary.differences.tree}, geometry ${summary.differences.geometry}, style ${summary.differences.style}, keys ${summary.differences.keys}; ` +
        `${summary.differences.listed} listed by ${justified.length} of ${entries.length} entries, ${unlisted.length} not listed, ${stale.length} entries stale.\n` +
        `Pictures (a report): ${pictures.length} of ${counts.pictures} differ. Report: ${join(report, 'parity-report.json')}`,
    );
    if (process.env.PARITY_SHARDS || process.env.PARITY_LOOKS) {
      console.log('A narrowed run: the entries it did not meet are not held to be stale.');
      return;
    }
    assert.deepEqual(stale, [], 'Listed differences that no longer occur: remove them from parity/differences.json.');
  });
}
