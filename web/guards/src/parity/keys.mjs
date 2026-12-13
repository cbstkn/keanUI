/**
 * The key scripts of the parity guard: for a screen (or a state of it, or an address of the playground), where the
 * focus starts and the keys a reader presses. Each is played in both galleries, and the two logs must be equal:
 * after every key, what has the focus (the role and name a screen reader gives it, and the part that holds it), what
 * floats over the page, and what the live regions said since the key before.
 *
 * A key is a name Playwright presses (`Tab`, `Shift+Tab`, `Enter`), `{ type: '3' }` for text typed, or
 * `{ sweep: 'Tab' }`: the key pressed until the focus is back where the sweep began, on nothing, or where the key
 * before left it (the last control of a page keeps the focus when Tab leaves the document).
 */
import { steady } from '../record.mjs';
import { SCREENS } from '../screens.mjs';

/** Puts the keyboard's focus on a control, as a reader arriving with Tab does: onto it from the one before. */
const focus = (selector) => async (page) => {
  await page.locator(selector).first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
};
/** The focus at the top of the page, as on arrival. */
const top = async (page) => {
  await page.evaluate(() => {
    const start = document.createElement('span');
    start.tabIndex = -1;
    document.body.prepend(start);
    start.focus();
    start.remove();
  });
};
const times = (count, key) => Array.from({ length: count }, () => key);
const opens = (kind) => focus(`[data-gallery-open="${kind}"]`);
const sends = (kind) => focus(`[data-gallery-message="${kind}"]`);

export const KEY_SCRIPTS = [
  // Every screen, from the way to skip its frame to its last control: the order of the focus, and the name of each stop.
  ...SCREENS.map((screen) => ({ name: `tab-order-${screen.name}`, screen: screen.name, start: top, keys: [{ sweep: 'Tab' }] })),
  // The way to skip the frame takes the focus to the screen.
  { name: 'skip-link', screen: 'overview', start: top, keys: ['Tab', 'Enter', 'Tab'] },
  // A button that shows an icon alone names itself in a tooltip on the keyboard's focus; Escape closes it.
  {
    name: 'button-tooltip',
    screen: 'playground',
    query: { component: 'button', icons: 'only' },
    start: focus('[data-gallery=preview] .keanu-button-icon-only'),
    keys: ['Tab', 'Escape', 'Shift+Tab', 'Shift+Tab', 'Tab'],
  },
  {
    name: 'page-header-actions',
    screen: 'playground',
    query: { component: 'page-header', layout: 'stacked', icons: 'only', details: 'on' },
    start: focus('[data-gallery=preview] .keanu-page-header-actions button'),
    keys: ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab'],
  },
  { name: 'phone-fold', screen: 'layout', only: 'phone', start: focus('[data-gallery=fold] > summary'), keys: ['Enter', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Enter'] },
  // A pager turned from the keyboard sends the focus to the start of its list and says the page.
  { name: 'pager-turn', screen: 'pager', start: focus('[data-gallery=pagers] .keanu-pager [data-pager=size]'), keys: ['Tab', 'Tab', 'Tab', 'Enter', 'Tab'] },
  {
    name: 'pager-typed-page',
    screen: 'pager',
    start: focus('main input[data-pager=page]'),
    keys: ['Control+a', { type: '3' }, 'Enter', 'Tab', 'Shift+Tab', 'Shift+Tab'],
  },
  // The language menu opens, moves with the arrows and its ends, and closes on its button.
  { name: 'language-menu', screen: 'language', start: focus('[data-gallery=labelled] button'), keys: ['Enter', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'Escape', 'Tab'] },
  { name: 'language-menu-escape', screen: 'language', start: focus('[data-gallery=compact] button'), keys: ['ArrowDown', 'ArrowDown', 'Escape', 'Enter', 'Tab', 'Escape'] },
  // Each dialog and sheet opens from the keyboard, holds the focus, closes with Escape and gives the focus back.
  { name: 'dialog', screen: 'sheets', only: 'desktop', start: opens('dialog'), keys: ['Enter', ...times(6, 'Tab'), ...times(3, 'Shift+Tab'), 'Escape', 'Tab'] },
  { name: 'side-sheet', screen: 'sheets', only: 'desktop', start: opens('side-sheet'), keys: ['Enter', ...times(6, 'Tab'), ...times(3, 'Shift+Tab'), 'Escape', 'Tab'] },
  // On a phone both are bottom sheets, which take the focus themselves.
  { name: 'bottom-sheet', screen: 'sheets', only: 'phone', start: opens('side-sheet'), keys: ['Enter', ...times(6, 'Tab'), ...times(3, 'Shift+Tab'), 'Escape', 'Tab'] },
  { name: 'bottom-sheet-dialog', screen: 'sheets', only: 'phone', start: opens('dialog'), keys: ['Enter', ...times(4, 'Tab'), 'Escape'] },
  { name: 'confirmation', screen: 'sheets', start: opens('confirmation'), keys: ['Enter', ...times(4, 'Tab'), 'Shift+Tab', 'Escape', 'Enter', 'Tab', 'Enter'] },
  { name: 'destructive-confirmation', screen: 'sheets', start: opens('destructive'), keys: ['Enter', ...times(3, 'Tab'), 'Shift+Tab', 'Enter'] },
  // The floating messages: an outcome undone, a failure closed, a question answered with Escape, the ones a phone folds.
  { name: 'message-undo', screen: 'messages', start: sends('undo'), keys: ['Enter', ...times(6, 'Tab'), 'Escape'] },
  { name: 'message-error', screen: 'messages', start: sends('error'), keys: ['Enter', ...times(6, 'Tab'), 'Escape', 'Tab'] },
  { name: 'message-question', screen: 'messages', start: sends('question'), keys: ['Enter', ...times(4, 'Tab'), 'Escape', 'Tab'] },
  { name: 'messages-more', screen: 'messages', only: 'phone', start: sends('all'), keys: ['Enter', ...times(8, 'Tab'), 'Escape', 'Escape'] },
  // A copy says what it did; where nothing can copy, the text is offered selected in a field.
  {
    name: 'copy',
    screen: 'copy',
    start: async (page) => {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await focus('[data-gallery=copy] button')(page);
    },
    keys: ['Enter', 'Tab', 'Shift+Tab', 'Enter'],
  },
  {
    name: 'copy-manual',
    screen: 'copy',
    start: async (page) => {
      await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('Not allowed'));
        document.execCommand = () => false;
      });
      await focus('[data-gallery=copy] button')(page);
    },
    keys: ['Enter', 'Tab', 'Shift+Tab', 'Shift+Tab'],
  },
  { name: 'notice-dismiss', screen: 'notices', start: focus('main .keanu-notice-close'), keys: ['Enter', 'Tab', 'Shift+Tab'] },
];

/**
 * The scripts a gallery can play on a screen in a look: those of the screen, of the states it has, of the playground
 * components it shows, on the device of the look. A gallery that is still being built plays the ones it can.
 */
export function scriptsOf(gallery, screenName, look) {
  const screen = gallery.screens.find((candidate) => candidate.name === screenName);
  if (!screen) return [];
  return KEY_SCRIPTS.filter(
    (script) =>
      script.screen === screenName &&
      (!script.only || script.only === look.device) &&
      (!script.state || screen.states.some((state) => state.name === script.state)) &&
      (!script.query || gallery.playground.some((state) => state.query.component === script.query.component)),
  );
}

/**
 * The scripts a shard of both galleries plays in a look (`galleryShards`): those of its screen at rest, or of its
 * component of the playground, that either gallery can play, so a script one side leaves out still meets the other
 * and shows as a difference. A script that starts from a state waits until both galleries have that state: the one
 * missing is a completeness difference already.
 */
export function shardScripts({ angular, react }, shard, look) {
  const { screen } = shard;
  const playable = new Set([...scriptsOf(react, screen.name, look), ...scriptsOf(angular, screen.name, look)]);
  const both = (state) => screen.statesBySide.angular.has(state) && screen.statesBySide.react.has(state);
  return KEY_SCRIPTS.filter(
    (script) =>
      playable.has(script) &&
      (!script.state || both(script.state)) &&
      (script.query ? shard.name === `${screen.name}-${script.query.component}` : shard.rest),
  );
}

/** The most keys a sweep presses: more stops than any screen has. */
const MOST = 120;

/**
 * Plays the keys of a script in a page that stands where the script starts, and returns its log: for every key,
 * `{ key, focus, part, open, said }`. `classes` are the part classes parts are named by.
 */
export async function play(page, script, classes) {
  const log = [];
  await page.evaluate(() => window.parityChecks.quiet().then(() => window.parityChecks.said()));
  const press = async (key) => {
    if (typeof key === 'string') await page.keyboard.press(key);
    else await page.keyboard.type(key.type);
    const found = await page.evaluate(async (names) => {
      await window.parityChecks.quiet();
      return { ...window.parityChecks.focus({ classes: names }), open: window.parityChecks.open(), said: window.parityChecks.said() };
    }, classes);
    // The first line of the focused element's snapshot: its role, its name and its states, as a reader hears them.
    const heard = found.body ? 'body' : (await page.locator(':focus').ariaSnapshot()).split('\n')[0].replace(/^- /, '').replace(/:$/, '');
    const step = {
      key: typeof key === 'string' ? key : `type ${key.type}`,
      focus: steady(heard),
      part: found.part,
      open: found.open,
      said: found.said.map((entry) => ({ ...entry, words: steady(entry.words) })),
    };
    log.push(step);
    return step;
  };
  for (const key of script.keys) {
    if (typeof key === 'string' || key.type) {
      await press(key);
      continue;
    }
    const first = await press(key.sweep);
    for (let i = 1, last = first; i < MOST; i++) {
      const step = await press(key.sweep);
      const at = (other) => step.focus === other.focus && step.part === other.part;
      if (step.focus === 'body' || at(first) || at(last)) break;
      last = step;
    }
  }
  return log;
}
