// The component manifest of the agent set: what both adapters must offer, as data. The table below is the v0 of the
// design; a part, an option or a state attribute is added here and to the manifest before a component uses it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AGENT_CATALOGUES, AGENT_MANIFEST, type AgentComponentManifest, partClass } from '../src/index.ts';

const NAMES = [
  'agent-thread', 'agent-messages', 'agent-message', 'agent-markdown', 'agent-reasoning', 'agent-activity', 'agent-tool-call',
  'agent-approval', 'agent-citation', 'agent-sources', 'agent-actions', 'agent-composer', 'agent-attachments', 'agent-suggestions', 'agent-mcp',
];

/** The parts beside `root` and the state attributes of each component (design, manifest v0). */
const V0: Readonly<Record<string, { parts: string[]; states: string[] }>> = {
  'agent-thread': { parts: ['status', 'approvals', 'decisions'], states: ['data-keanu-status'] },
  'agent-messages': { parts: ['list', 'earlier', 'latest', 'empty'], states: ['data-keanu-following'] },
  // `text` (the person's own words, as written) and `file` (an attachment, named and never fetched) are added to the
  // v0 table: a message draws them itself.
  'agent-message': { parts: ['heading', 'body', 'text', 'file', 'end', 'grounding', 'actions'], states: ['data-keanu-role', 'data-keanu-end', 'data-keanu-pending'] },
  'agent-markdown': {
    // `block` (one block of the text, which a renderer draws once and leaves alone) and `address` (the address the
    // link question shows, in its overlay) are added to the v0 table.
    parts: ['block', 'link', 'external', 'address', 'image', 'blocked', 'code', 'lang', 'table', 'math', 'cited', 'task'],
    // data-keanu-align is added to the v0 table: a table cell's alignment cannot be a style (the tree has none) or
    // an `align` attribute (not ARIA, not data-keanu-*). data-keanu-level too: a heading's element is placed under the
    // heading of its message, so its look follows the level the markdown gave it.
    states: ['data-keanu-streaming', 'data-keanu-active', 'data-keanu-align', 'data-keanu-level'],
  },
  'agent-reasoning': { parts: ['summary', 'time', 'text'], states: ['data-keanu-streaming'] },
  'agent-activity': { parts: ['label'], states: ['data-keanu-status'] },
  // The tool card gains `subagent` (a helper agent made the call) and the approval card `help` (a stronger sign-in,
  // a second person, what the server checks): lines Angular draws.
  'agent-tool-call': { parts: ['summary', 'label', 'name', 'subagent', 'arguments', 'result', 'error', 'more'], states: ['data-keanu-state'] },
  'agent-approval': {
    parts: ['title', 'message', 'summary', 'term', 'value', 'tainted', 'sources', 'arguments', 'reference', 'help', 'expiry', 'form', 'actions', 'decided'],
    states: ['data-keanu-state', 'data-keanu-level', 'data-keanu-effect', 'data-keanu-tainted'],
  },
  'agent-citation': { parts: ['number'], states: ['aria-pressed'] },
  'agent-sources': { parts: ['list', 'item', 'title', 'origin', 'snippet', 'quote', 'locator', 'open'], states: ['aria-current'] },
  'agent-actions': { parts: ['copy'], states: [] },
  // The composer gains `form` (its root is the host element the thread places, the grid is the form inside) and the
  // attachments `preview` (the thumbnail of an image): parts Angular draws.
  'agent-composer': { parts: ['form', 'field', 'toolbar', 'tools', 'attach', 'send', 'error', 'help', 'disclosure'], states: ['data-keanu-status', 'aria-busy'] },
  'agent-attachments': { parts: ['item', 'preview', 'name', 'size', 'progress', 'error', 'remove', 'drop'], states: ['data-keanu-state', 'data-keanu-dragging'] },
  'agent-suggestions': { parts: ['item'], states: [] },
  'agent-mcp': { parts: ['field', 'actions', 'frame', 'error'], states: [] },
};

const entry = (name: string): AgentComponentManifest => {
  const found = AGENT_MANIFEST.find((item) => item.name === name);
  assert.ok(found, name);
  return found;
};

/** `agent-tool-call` is `AgentToolCall` in a message id. */
const pascal = (name: string): string => name.split('-').map((word) => word[0]?.toUpperCase() + word.slice(1)).join('');

test('the manifest names the fifteen components of the agent set, in order, each with its selector', () => {
  assert.deepEqual(AGENT_MANIFEST.map((item) => item.name), NAMES);
  for (const item of AGENT_MANIFEST) assert.equal(item.selector, `keanu-${item.name}`);
});

test('each component has the parts and the state attributes of manifest v0, and no others', () => {
  for (const [name, expected] of Object.entries(V0)) {
    const item = entry(name);
    assert.deepEqual(item.parts, ['root', ...expected.parts], name);
    assert.deepEqual(Object.keys(item.stateAttributes ?? {}), expected.states, name);
  }
});

test('partClass names the root keanu-<name> and a part keanu-<name>-<part>', () => {
  const thread = entry('agent-thread');
  assert.equal(partClass(thread, 'root'), 'keanu-agent-thread');
  assert.equal(partClass(thread, 'status'), 'keanu-agent-thread-status');
  assert.equal(partClass(entry('agent-tool-call'), 'arguments'), 'keanu-agent-tool-call-arguments');
  assert.throws(() => partClass(thread, 'nothing'), /nothing/);
});

test('the options are the vocabulary of the set: density, icons, width, layout', () => {
  const densities = ['compact', 'standard', 'comfortable'];
  const thread = entry('agent-thread');
  assert.deepEqual(thread.options['layout'], { values: ['fill', 'flow'], default: 'fill', attribute: 'data-layout' });
  assert.deepEqual(thread.options['width'], { values: ['narrow', 'regular', 'wide'], default: 'narrow', attribute: 'data-width' });
  assert.deepEqual(thread.options['density'], { values: densities, default: '', attribute: 'data-keanu-density' });
  assert.deepEqual(entry('agent-sources').options['width']?.values, ['narrow', 'regular', 'wide']);
  assert.deepEqual(entry('agent-composer').options['icons']?.default, 'only');
  for (const name of ['agent-tool-call', 'agent-actions', 'agent-composer']) {
    assert.deepEqual(entry(name).options['icons']?.values, ['none', 'leading', 'only'], name);
    assert.equal(entry(name).options['icons']?.attribute, 'data-icons', name);
  }
  for (const name of ['agent-tool-call', 'agent-approval', 'agent-composer']) assert.deepEqual(entry(name).options['density']?.values, densities, name);
  // No option beyond those of the design.
  const allowed = new Set(['layout', 'width', 'density', 'icons']);
  assert.deepEqual(AGENT_MANIFEST.flatMap((item) => Object.keys(item.options)).filter((name) => !allowed.has(name)), []);
});

test('every option has its default among its values', () => {
  for (const item of AGENT_MANIFEST)
    for (const [name, option] of Object.entries(item.options)) {
      assert.ok(option.default === '' || option.values.includes(option.default), `${item.name} ${name}`);
      assert.ok(option.values.length > 1, `${item.name} ${name}`);
    }
});

test('the adapters are marked: preview in both for MCP', () => {
  for (const item of AGENT_MANIFEST) assert.deepEqual(item.status, { angular: 'preview', react: item.name === 'agent-mcp' ? 'preview' : 'missing' }, item.name);
});

test('the patterns of the WAI-ARIA Authoring Practices a component follows are named', () => {
  assert.equal(entry('agent-reasoning').apg, 'disclosure');
  assert.equal(entry('agent-tool-call').apg, 'disclosure');
  assert.equal(entry('agent-citation').apg, 'button');
  assert.equal(entry('agent-sources').apg, 'dialog-modal');
  assert.equal(entry('agent-thread').apg, undefined);
});

test('the gallery states each component is checked in exist as <screen> or <screen>-<view>', () => {
  for (const item of AGENT_MANIFEST) {
    assert.ok(item.states.length > 0, item.name);
    for (const state of item.states) assert.match(state, /^agent-ui(-[a-z0-9]+)*$/, `${item.name} ${state}`);
  }
});

test('every message id of a component exists in both catalogues; every id of a catalogue belongs to its component only', () => {
  const english = Object.keys(AGENT_CATALOGUES.en.translations);
  const italian = Object.keys(AGENT_CATALOGUES.it.translations);
  for (const item of AGENT_MANIFEST) {
    assert.ok(item.messages.length > 0, item.name);
    assert.equal(new Set(item.messages).size, item.messages.length, `${item.name} lists an id twice`);
    for (const id of item.messages) {
      assert.ok(english.includes(id) && italian.includes(id), id);
      assert.ok(id.startsWith(`keanu.agent${pascal(item.name.slice('agent-'.length))}.`), `${id} is not ${item.name}'s`);
    }
  }
  const used = AGENT_MANIFEST.flatMap((item) => item.messages);
  assert.deepEqual(english.filter((id) => !used.includes(id as never)), [], 'a text no component lists');
});

test('every component token the manifest lists is a custom property of the agent set', () => {
  for (const item of AGENT_MANIFEST) for (const token of item.tokens) assert.match(token, /^--keanu-agent-[a-z-]+$/, item.name);
});
