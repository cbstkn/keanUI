import assert from 'node:assert/strict';
import { test } from 'node:test';

import { type Command, createCommandStore } from '../src/index.ts';

const COMMANDS: readonly Command[] = [
  { id: 'new-project', label: 'New project', group: 'Projects', hint: 'Ctrl+N' },
  { id: 'open-project', label: 'Open a project', group: 'Projects', keywords: ['find'] },
  { id: 'archive', label: 'Archive the project', group: 'Projects', disabled: true },
  { id: 'settings', label: 'Settings', group: 'Account' },
  { id: 'sign-out', label: 'Sign out', group: 'Account' },
  { id: 'città', label: 'Città di partenza', group: 'Places' },
  { id: 'reports', label: 'Reports of the week', group: 'Places', keywords: ['summary'] },
  { id: 'loose', label: 'Help' },
];

const store = () => createCommandStore(COMMANDS, { locale: 'en' });
const ids = (state: ReturnType<ReturnType<typeof store>['get']>) => state.groups.flatMap((group) => group.commands.map((command) => command.id));

test('with no query shows every command in the order given, in its groups, the first enabled one active', () => {
  const state = store().get();
  assert.equal(state.query, '');
  assert.deepEqual(state.groups.map((group) => group.name), ['Projects', 'Account', 'Places', null]);
  assert.deepEqual(ids(state), COMMANDS.map((command) => command.id));
  assert.equal(state.count, COMMANDS.length);
  assert.equal(state.active, 'new-project');
});

test('ranks a label that starts with the query, then a word that does, then one that holds it, then keywords and letters in order', () => {
  const commands = createCommandStore(
    [
      { id: 'holds', label: 'Unreported items' },
      { id: 'word', label: 'Weekly reports' },
      { id: 'keyword', label: 'Dashboard', keywords: ['report'] },
      { id: 'starts', label: 'Reports' },
      { id: 'letters', label: 'Re-export a part' },
      { id: 'none', label: 'Settings' },
    ],
    { locale: 'en' },
  );
  commands.setQuery('report');
  assert.deepEqual(ids(commands.get()), ['starts', 'word', 'holds', 'keyword', 'letters']);
  // Letters in order only: all rank alike, so they keep the order given.
  commands.setQuery('rprt');
  assert.deepEqual(ids(commands.get()), ['holds', 'word', 'starts', 'letters']);
});

test('matches without accents or case, in the language of the page', () => {
  const commands = store();
  commands.setQuery('CITTA');
  assert.deepEqual(ids(commands.get()), ['città']);
  commands.setQuery('summary');
  assert.deepEqual(ids(commands.get()), ['reports']);
});

test('keeps the groups in the order of their first result and drops empty ones; two letters never match out of order', () => {
  const commands = store();
  commands.setQuery('se');
  const state = commands.get();
  assert.deepEqual(state.groups.map((group) => group.name), ['Account']);
  assert.deepEqual(ids(state), ['settings']);
});

test('moves the active command with the arrows, wrapping and passing disabled ones', () => {
  const commands = store();
  commands.setQuery('project');
  assert.deepEqual(ids(commands.get()), ['new-project', 'open-project', 'archive']);
  assert.equal(commands.get().active, 'new-project');
  commands.move(1);
  assert.equal(commands.get().active, 'open-project');
  commands.move(1);
  assert.equal(commands.get().active, 'new-project', 'past the disabled one, back to the first');
  commands.move(-1);
  assert.equal(commands.get().active, 'open-project');
  commands.last();
  assert.equal(commands.get().active, 'open-project');
  commands.first();
  assert.equal(commands.get().active, 'new-project');
});

test('chooses the active command, none when nothing matches, and never a disabled one', () => {
  const commands = store();
  assert.equal(commands.chosen()?.id, 'new-project');
  commands.setQuery('zzz');
  assert.equal(commands.get().count, 0);
  assert.equal(commands.get().active, null);
  assert.equal(commands.chosen(), null);
  commands.setQuery('archive');
  assert.equal(commands.get().active, null);
  assert.equal(commands.chosen(), null);
});

test('a new query makes the first enabled result active, and tells each change once', () => {
  const commands = store();
  let calls = 0;
  const stop = commands.subscribe(() => calls++);
  commands.move(1);
  commands.setQuery('sign');
  assert.equal(commands.get().active, 'sign-out');
  commands.setQuery('sign');
  stop();
  assert.equal(calls, 2);
});

test('says how many commands match once the typing rests, on the clock it is given, and once only', async () => {
  const { manualClock } = await import('../src/index.ts');
  const clock = manualClock();
  const said: number[] = [];
  const commands = createCommandStore(COMMANDS, { locale: 'en', clock, announce: (count) => said.push(count) });
  commands.setQuery('p');
  clock.advance(100);
  commands.setQuery('pr');
  clock.advance(199);
  assert.deepEqual(said, []);
  clock.advance(1);
  assert.deepEqual(said, [3]);
  commands.setQuery('zzz');
  clock.advance(200);
  assert.deepEqual(said, [3, 0], 'none is said too');
});
