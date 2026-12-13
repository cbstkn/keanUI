// What the status region says: a few words per run, chosen from what the run's status did, never from text.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AgentCoreError, applyFrame, emptyThread, type EndReason, type RunStatus, type Thread } from '../../src/index.ts';
import { AGENT_CATALOGUES } from '@keanui/agent-css';

import { admit, announcements, MAX_ANNOUNCEMENTS_PER_RUN, NOTHING_SPOKEN, type Announcement } from '../../src/view/index.ts';
import { frames, recordings } from '../corpus.ts';

const NAMES = recordings.map((recording) => recording.name);

const at = (status: RunStatus, runId: string | undefined = 'r1', end?: EndReason): Thread => {
  const thread = emptyThread('t1');
  return { ...thread, run: { ...thread.run, status, ...(runId === undefined ? {} : { runId }), ...(end ? { end } : {}) } };
};
const said = (previous: Thread, next: Thread): string[] => announcements(previous, next).map((announcement) => announcement.id.replace('keanu.agentThread.announce', ''));

describe('announcements', () => {
  test('a run that starts is said once, whatever it starts from', () => {
    assert.deepEqual(said(at('idle', undefined), at('submitted')), ['Started']);
    assert.deepEqual(said(at('idle', 'r0', 'complete'), at('streaming')), ['Started']);
    assert.deepEqual(said(at('awaiting-input', 'r1', 'interrupted'), at('submitted', 'r2')), ['Started']);
    assert.deepEqual(said(at('error', 'r1', 'truncated'), at('reconnecting')), ['Started']);
    assert.deepEqual(said(at('idle', undefined), at('reconnecting')), ['Started']);
  });

  test('text that grows, a run that goes on and a connection that comes back say nothing', () => {
    assert.deepEqual(said(at('submitted'), at('streaming')), []);
    assert.deepEqual(said(at('streaming'), { ...at('streaming'), lastSeq: 9 }), []);
    assert.deepEqual(said(at('reconnecting'), at('streaming')), []);
    assert.deepEqual(said(at('reconnecting'), at('reconnecting')), []);
  });

  test('a lost connection is said when it is lost', () => {
    assert.deepEqual(said(at('streaming'), at('reconnecting')), ['Reconnecting']);
    assert.deepEqual(said(at('submitted'), at('reconnecting')), ['Reconnecting']);
  });

  test('a run that follows another without a rest has started', () => {
    assert.deepEqual(said(at('streaming', 'r1'), at('streaming', 'r2')), ['Started']);
    assert.deepEqual(said(at('streaming', 'r1'), at('reconnecting', 'r2')), ['Started']);
  });

  test('the end of a run is said in the words for how it ended', () => {
    assert.deepEqual(said(at('streaming'), at('idle', 'r1', 'complete')), ['Ready']);
    assert.deepEqual(said(at('streaming'), at('idle', 'r1', 'stopped')), ['Stopped']);
    assert.deepEqual(said(at('streaming'), at('awaiting-input', 'r1', 'interrupted')), ['NeedsAnswer']);
    assert.deepEqual(said(at('reconnecting'), at('error', 'r1', 'truncated')), ['Failed']);
    assert.deepEqual(said(at('submitted'), at('error', 'r1', 'error')), ['Failed']);
  });

  test('only a failure is urgent', () => {
    const urgent = (next: Thread) => announcements(at('streaming'), next).map((announcement) => announcement.urgent);
    assert.deepEqual(urgent(at('error', 'r1', 'error')), [true]);
    assert.deepEqual(urgent(at('idle', 'r1', 'complete')), [false]);
    assert.deepEqual(urgent(at('awaiting-input', 'r1', 'interrupted')), [false]);
    assert.deepEqual(announcements(at('idle'), at('streaming')).map((announcement) => announcement.urgent), [false]);
  });

  test('a whole run that arrived between two looks is said by its end alone', () => {
    assert.deepEqual(said(at('idle', undefined), at('idle', 'r1', 'complete')), ['Ready']);
    assert.deepEqual(said(at('idle', 'r1', 'complete'), at('idle', 'r2', 'stopped')), ['Stopped']);
    assert.deepEqual(said(at('awaiting-input', 'r1', 'interrupted'), at('error', 'r1', 'error')), ['Failed']);
    assert.deepEqual(said(at('error', 'r1', 'truncated'), at('idle', 'r1', 'complete')), ['Ready']);
  });

  test('a thread at rest that changes nothing of its run says nothing', () => {
    const rest = at('idle', 'r1', 'complete');
    assert.deepEqual(said(rest, rest), []);
    assert.deepEqual(said(rest, { ...rest, suggestions: ['Summarise it'] }), []);
    assert.deepEqual(said(at('idle', undefined), at('idle', undefined)), []);
    assert.deepEqual(said(at('error', 'r1', 'error'), at('error', 'r1', 'error')), []);
  });

  test('a thread that rests without a run that ended says nothing', () => {
    assert.deepEqual(said(at('streaming'), at('idle', 'r1')), []);
    assert.deepEqual(said(at('streaming'), at('idle', 'r1', 'interrupted')), []);
  });

  test('every announcement is a text of the catalogue', () => {
    const ids = new Set<string>();
    const statuses: RunStatus[] = ['idle', 'submitted', 'streaming', 'reconnecting', 'awaiting-input', 'error'];
    const ends: (EndReason | undefined)[] = [undefined, 'complete', 'stopped', 'interrupted', 'error', 'truncated'];
    for (const before of statuses) for (const after of statuses) for (const end of ends) for (const run of ['r1', 'r2']) {
      for (const announcement of announcements(at(before), at(after, run, end))) ids.add(announcement.id);
    }
    assert.deepEqual([...ids].sort(), ['Failed', 'NeedsAnswer', 'Ready', 'Reconnecting', 'Started', 'Stopped'].map((name) => `keanu.agentThread.announce${name}`));
    for (const id of ids) assert.ok(Object.hasOwn(AGENT_CATALOGUES.en.translations, id), id);
  });
});

const say = (name: string): Announcement => ({ id: `keanu.agentThread.announce${name}` as Announcement['id'], urgent: name === 'Failed' });

describe('admit', () => {
  test('lets a run say that it started, lost its connection and how it ended', () => {
    const first = admit(NOTHING_SPOKEN, [say('Started')]);
    assert.deepEqual(first, { spoken: { count: 1, reconnecting: false }, say: [say('Started')] });
    const second = admit(first.spoken, [say('Reconnecting')]);
    assert.deepEqual(second, { spoken: { count: 2, reconnecting: true }, say: [say('Reconnecting')] });
    assert.deepEqual(admit(second.spoken, [say('Ready')]), { spoken: { count: 3, reconnecting: true }, say: [say('Ready')] });
  });

  test('says a lost connection once per run, however often it is lost', () => {
    let spoken = admit(NOTHING_SPOKEN, [say('Started'), say('Reconnecting')]).spoken;
    for (let lost = 0; lost < 20; lost++) {
      const next = admit(spoken, [say('Reconnecting')]);
      assert.deepEqual(next.say, []);
      spoken = next.spoken;
    }
    assert.equal(spoken.count, 2);
    assert.deepEqual(admit(spoken, [say('Failed')]).say, [say('Failed')]);
  });

  test('never says more than the most a run may say', () => {
    let spoken = NOTHING_SPOKEN;
    let count = 0;
    for (const name of ['Started', 'Reconnecting', 'Failed', 'Ready', 'Stopped', 'Failed', 'NeedsAnswer']) {
      const next = admit(spoken, [say(name)]);
      count += next.say.length;
      spoken = next.spoken;
    }
    assert.equal(count, MAX_ANNOUNCEMENTS_PER_RUN);
    assert.equal(MAX_ANNOUNCEMENTS_PER_RUN, 4);
  });

  test('a run that starts counts from nothing', () => {
    const full = { count: MAX_ANNOUNCEMENTS_PER_RUN, reconnecting: true };
    assert.deepEqual(admit(full, [say('Ready')]), { spoken: full, say: [] });
    assert.deepEqual(admit(full, [say('Started'), say('Reconnecting')]), { spoken: { count: 2, reconnecting: true }, say: [say('Started'), say('Reconnecting')] });
  });

  test('nothing proposed changes nothing', () => {
    assert.deepEqual(admit(NOTHING_SPOKEN, []), { spoken: NOTHING_SPOKEN, say: [] });
  });
});

describe('the recorded streams', () => {
  for (const name of NAMES) {
    test(`${name}: each run says at most ${MAX_ANNOUNCEMENTS_PER_RUN} things, one of them how it ended`, () => {
      let thread = emptyThread('t1');
      let spoken = NOTHING_SPOKEN;
      const heard: string[] = [];
      for (const frame of frames(name)) {
        let next: Thread;
        try {
          next = applyFrame(thread, frame);
        } catch (error) {
          // A recording that is wrong on purpose stops where the client stops reading it.
          assert.ok(error instanceof AgentCoreError, String(error));
          break;
        }
        const admitted = admit(spoken, announcements(thread, next));
        spoken = admitted.spoken;
        assert.ok(spoken.count <= MAX_ANNOUNCEMENTS_PER_RUN);
        heard.push(...admitted.say.map((announcement) => announcement.id));
        thread = next;
      }
      const runs = heard.filter((id) => id.endsWith('Started')).length;
      assert.ok(runs >= 1, 'a run started');
      assert.ok(heard.length <= runs * MAX_ANNOUNCEMENTS_PER_RUN);
      // Frame by frame, without the controller, a run says that it started and at most how it ended.
      assert.ok(heard.length <= runs * 2, heard.join(' '));
    });
  }
});
