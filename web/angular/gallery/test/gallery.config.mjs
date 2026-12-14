/**
 * The gallery the guards of `@keanui/ui-guards` run on: the build the `test` script makes, the screens and states every
 * gallery of the components shares, the agent and home screens, and where the pictures of every state go (ignored by git).
 */
import '@angular/compiler';

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { reflectComponentType } from '@angular/core';
import { MANIFEST } from '@keanui/home-ui';
import * as ui from '@keanui/ui';
import { defineGallery, PLAYGROUND, SCREENS, settle } from '@keanui/ui-guards';

const here = dirname(dirname(fileURLToPath(import.meta.url)));

// HTML lowercases attributes. Use the compiled component selectors to pair each attribute
// with its original host in the React gallery. Native buttons and directives keep their names.
export const hostAliases = Object.fromEntries(Object.values(ui).flatMap(type => {
  if (typeof type !== 'function') return [];
  const selector = reflectComponentType(type)?.selector;
  const match = /^(keanu-[\w-]+),\s*(?:div|span)\[(k[A-Z]\w*)\]$/.exec(selector ?? '');
  return match ? [[match[2].toLowerCase(), match[1]]] : [];
}));

/** Every recording of the agent stream contract, by the contract's own index. */
export const RECORDINGS = JSON.parse(readFileSync(join(here, '..', '..', '..', 'contracts', 'agent-stream', 'fixtures', 'index.json'), 'utf8')).fixtures.map(
  (fixture) => fixture.name,
);
/** The runs that stop to ask for a decision, drawn as they ask: the approval cards and the questions. */
const ASKING = ['approval-single', 'approval-edited', 'interrupts-three-one-cancelled', 'interrupt-expired'];
/** Runs held mid-stream, after this many frames: text, reasoning, arguments and a helper agent as they arrive. */
const MID_STREAM = { 'markdown-split': 5, 'reasoning-then-text': 4, 'parallel-tool-calls': 5, subagent: 7, 'tool-call': 7, 'citations-codepoints': 8 };

/** Puts the agent screen on a recording, after `at`, in the look of the page; returns the thread. */
const recording = (name, at) => async (page) => {
  const url = new URL(page.url());
  url.searchParams.set('recording', name);
  if (at === undefined) url.searchParams.delete('at');
  else url.searchParams.set('at', String(at));
  await page.goto(url.href);
  await settle(page);
  return page.locator('[data-gallery=agent-thread]');
};
const back = async (page) => {
  const url = new URL(page.url());
  url.searchParams.delete('recording');
  url.searchParams.delete('at');
  await page.goto(url.href);
  await settle(page);
};

/** The agent interface: every recording whole, the runs that ask, and those held mid-stream; the default brand only. */
export const AGENT_SCREEN = {
  slug: 'agent-ui',
  name: 'agent-ui',
  states: [
    ...RECORDINGS.map((name) => ({ name, enter: recording(name), leave: back, brands: false })),
    ...ASKING.map((name) => ({ name: `${name}-asking`, enter: recording(name, 'ask'), leave: back, brands: false })),
    ...Object.entries(MID_STREAM).map(([name, at]) => ({ name: `${name}-arriving`, enter: recording(name, at), leave: back, brands: false })),
  ],
};

function homeState(parameter, name) {
  const dialog = parameter === 'confirmation' && name !== 'absent';
  return {
    ...(dialog ? { dialog: { initialFocus: '[data-part=cancel]', escape: name === 'busy' ? 'stay' : 'close' } } : {}),
    name: `${parameter}-${name}`,
    enter: async (page) => {
      const url = new URL(page.url());
      url.searchParams.set(parameter, name);
      await page.goto(url.href);
      const panel = page.locator('[kHomePanel]');
      if (parameter === 'panel' && name === 'busy') {
        await panel.locator('[data-part=rooms] button').first().click();
      }
      const root = dialog
        ? page.locator('[role=alertdialog]:has([data-part=cancel])')
        : page.locator(`[kHomePanel][data-keanu-state="${parameter === 'panel' ? name : 'ready'}"]`);
      await root.waitFor();
      await settle(page);
      return root;
    },
    leave: async (page) => {
      const url = new URL(page.url());
      url.searchParams.delete(parameter);
      await page.goto(url.href);
      await settle(page);
    },
  };
}

const HOME_SCREEN = {
  slug: 'home-ui',
  name: 'home-ui',
  states: MANIFEST.flatMap((component) =>
    component.states.map((name) => homeState(component.name === 'home-panel' ? 'panel' : 'confirmation', name)),
  ),
};

export default defineGallery({
  build: join(here, 'dist-test', 'browser'),
  screens: [...SCREENS, AGENT_SCREEN, HOME_SCREEN],
  playground: PLAYGROUND,
  screenshots: process.env.GALLERY_SCREENSHOTS ?? join(here, 'screenshots'),
  folder: './web/angular/gallery',
});
