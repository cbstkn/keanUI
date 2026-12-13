import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import fc from 'fast-check';

import { attachmentParts, attachmentsReady, createAttachments, reduceAttachments, type Attachment, type AttachmentAction, type AttachmentAdapter } from '../src/attachments.ts';
import { AgentCoreError } from '../src/errors.ts';
import type { FilePart } from '../src/thread.ts';

const add = (id: string): AttachmentAction => ({ type: 'add', id, name: `${id}.png`, mediaType: 'image/png', size: 10 });
const part = (id: string): FilePart => ({ type: 'file', id, kind: 'image', source: { type: 'url', value: `https://example.test/${id}` }, name: `${id}.png` });
const run = (...actions: AttachmentAction[]) => actions.reduce(reduceAttachments, [] as readonly Attachment[]);

describe('reduceAttachments', () => {
  test('a file is validated, uploaded with progress, then ready', () => {
    const steps: AttachmentAction[] = [add('a'), { type: 'validated', id: 'a' }, { type: 'progress', id: 'a', loaded: 5, total: 10 }, { type: 'uploaded', id: 'a', part: part('a') }];
    const seen = steps.map((_, index) => run(...steps.slice(0, index + 1))[0]).map((item) => [item?.status, item?.progress]);
    assert.deepEqual(seen, [['validating', 0], ['uploading', 0], ['uploading', 0.5], ['ready', 1]]);
    assert.deepEqual(run(...steps)[0]?.part, part('a'));
  });

  test('progress never goes backwards and never passes the whole', () => {
    const state = run(add('a'), { type: 'validated', id: 'a' }, { type: 'progress', id: 'a', loaded: 8, total: 10 });
    assert.equal(reduceAttachments(state, { type: 'progress', id: 'a', loaded: 3, total: 10 }), state);
    assert.equal(reduceAttachments(state, { type: 'progress', id: 'a', loaded: 8, total: 0 }), state);
    assert.equal(reduceAttachments(state, { type: 'progress', id: 'a', loaded: 30, total: 10 })[0]?.progress, 1);
  });

  test('a file can fail while it is checked or uploaded, with the reason as a code', () => {
    assert.deepEqual(run(add('a'), { type: 'failed', id: 'a', code: 'too_large' })[0], { id: 'a', name: 'a.png', mediaType: 'image/png', size: 10, status: 'failed', progress: 0, error: 'too_large' });
    assert.equal(run(add('a'), { type: 'validated', id: 'a' }, { type: 'failed', id: 'a', code: 'upload_failed' })[0]?.status, 'failed');
  });

  test('news that does not fit the state changes nothing', () => {
    const ready = run(add('a'), { type: 'validated', id: 'a' }, { type: 'uploaded', id: 'a', part: part('a') });
    for (const late of [add('a'), { type: 'validated', id: 'a' }, { type: 'progress', id: 'a', loaded: 1, total: 2 }, { type: 'uploaded', id: 'a', part: part('b') }, { type: 'failed', id: 'a', code: 'x' }, { type: 'validated', id: 'gone' }, { type: 'remove', id: 'gone' }] as AttachmentAction[]) {
      assert.equal(reduceAttachments(ready, late), ready, late.type);
    }
    const checking = run(add('a'));
    assert.equal(reduceAttachments(checking, { type: 'uploaded', id: 'a', part: part('a') }), checking);
    assert.equal(reduceAttachments(checking, { type: 'progress', id: 'a', loaded: 1, total: 2 }), checking);
    assert.equal(reduceAttachments([], { type: 'clear' }).length, 0);
  });

  test('remove takes one out, clear takes all', () => {
    const two = run(add('a'), add('b'));
    assert.deepEqual(reduceAttachments(two, { type: 'remove', id: 'a' }).map((item) => item.id), ['b']);
    assert.deepEqual(reduceAttachments(two, { type: 'clear' }), []);
  });

  test('a message may be sent only when every file is ready', () => {
    const steps = [add('a'), { type: 'validated', id: 'a' }, { type: 'uploaded', id: 'a', part: part('a') }] as AttachmentAction[];
    assert.equal(attachmentsReady([]), true);
    assert.equal(attachmentsReady(run(...steps.slice(0, 2))), false);
    assert.equal(attachmentsReady(run(...steps)), true);
    assert.equal(attachmentsReady(run(...steps, add('b'), { type: 'failed', id: 'b', code: 'x' })), false);
    assert.deepEqual(attachmentParts(run(...steps, add('b'))), [part('a')]);
  });

  const id = fc.constantFrom('a', 'b', 'c');
  const action: fc.Arbitrary<AttachmentAction> = fc.oneof(
    id.map(add),
    id.map((value) => ({ type: 'validated', id: value }) as const),
    fc.record({ type: fc.constant('progress' as const), id, loaded: fc.integer({ min: -5, max: 50 }), total: fc.integer({ min: -1, max: 40 }) }),
    id.map((value) => ({ type: 'uploaded', id: value, part: part(value) }) as const),
    id.map((value) => ({ type: 'failed', id: value, code: 'x' }) as const),
    id.map((value) => ({ type: 'remove', id: value }) as const),
    fc.constant({ type: 'clear' } as const),
  );

  test('property: whatever happens in whatever order, every attachment is in a state the machine allows', () => {
    fc.assert(
      fc.property(fc.array(action, { maxLength: 40 }), (actions) => {
        let state: readonly Attachment[] = [];
        const order = ['validating', 'uploading', 'ready'];
        for (const next of actions) {
          const before = state;
          state = reduceAttachments(state, next);
          assert.equal(new Set(state.map((item) => item.id)).size, state.length);
          for (const item of state) {
            assert.ok(item.progress >= 0 && item.progress <= 1);
            assert.equal(item.status === 'ready', item.part !== undefined);
            assert.equal(item.status === 'failed', item.error !== undefined);
            const was = before.find((other) => other.id === item.id);
            if (!was) continue;
            assert.ok(item.progress >= was.progress);
            // Ready and failed are final; the others only move forward.
            if (was.status === 'ready' || was.status === 'failed') assert.equal(item, was);
            else if (item.status !== 'failed') assert.ok(order.indexOf(item.status) >= order.indexOf(was.status));
          }
        }
      }),
      { numRuns: 300 },
    );
  });
});

describe('createAttachments', () => {
  const file = { name: 'scan.pdf', type: 'application/pdf', size: 2048 };
  const idGenerator = () => 'f1';
  const source = { type: 'url', value: 'https://example.test/files/f1' } as const;

  test('add runs the adapter and ends ready, with the part the message will carry', async () => {
    const seen: string[] = [];
    const adapter: AttachmentAdapter = {
      validate: () => undefined,
      upload: async (_file, { onProgress }) => {
        onProgress(1024, 2048);
        return source;
      },
    };
    const attachments = createAttachments({ adapter, idGenerator });
    const leave = attachments.subscribe(() => seen.push(`${attachments.getSnapshot()[0]?.status} ${attachments.getSnapshot()[0]?.progress}`));
    await attachments.add(file);
    assert.deepEqual(seen, ['validating 0', 'uploading 0', 'uploading 0.5', 'ready 1']);
    assert.deepEqual(attachments.getSnapshot()[0]?.part, { type: 'file', id: 'f1', kind: 'document', source, name: 'scan.pdf' });
    leave();
    attachments.clear();
    assert.equal(seen.length, 4);
    assert.deepEqual(attachments.getSnapshot(), []);
  });

  test('the kind of the part follows the media type', async () => {
    const attachments = createAttachments({ adapter: { upload: async () => source } });
    for (const type of ['image/png', 'audio/mpeg', 'video/mp4']) await attachments.add({ name: 'x', type, size: 1 });
    assert.deepEqual(attachments.getSnapshot().map((item) => item.part?.kind), ['image', 'audio', 'video']);
    assert.match(attachments.getSnapshot()[0]?.id ?? '', /^[0-9a-f-]{36}$/);
  });

  test('a refusal by the adapter is a state with its reason; any other failure is an upload that failed', async () => {
    const refusing = createAttachments({ adapter: { validate: () => Promise.reject(new AgentCoreError('attachment_failed', 'too_large')), upload: async () => source }, idGenerator });
    await refusing.add(file);
    assert.deepEqual([refusing.getSnapshot()[0]?.status, refusing.getSnapshot()[0]?.error], ['failed', 'too_large']);

    const breaking = createAttachments({ adapter: { upload: () => Promise.reject(new TypeError('network: secret detail')) }, idGenerator });
    await breaking.add(file);
    assert.deepEqual([breaking.getSnapshot()[0]?.status, breaking.getSnapshot()[0]?.error], ['failed', 'upload_failed']);
  });

  test('removing a file that is uploading aborts the upload, and its late news is ignored', async () => {
    let signal: AbortSignal | undefined;
    let finish: (value: typeof source) => void = () => undefined;
    const adapter: AttachmentAdapter = { upload: (_file, context) => ((signal = context.signal), new Promise((resolve) => (finish = resolve))) };
    const attachments = createAttachments({ adapter, idGenerator });
    const adding = attachments.add(file);
    await Promise.resolve();
    await Promise.resolve();
    attachments.remove('f1');
    assert.equal(signal?.aborted, true);
    finish(source);
    await adding;
    assert.deepEqual(attachments.getSnapshot(), []);
    attachments.remove('f1');
  });

  test('removing an uploaded file tells the adapter, whose failure is not ours', async () => {
    const removed: FilePart[] = [];
    const adapter: AttachmentAdapter = { upload: async () => source, remove: (gone) => (removed.push(gone), Promise.reject(new Error('gone already'))) };
    const attachments = createAttachments({ adapter, idGenerator });
    await attachments.add(file);
    attachments.remove('f1');
    assert.deepEqual(removed.map((gone) => gone.id), ['f1']);
    assert.deepEqual(attachments.getSnapshot(), []);
    const silent = createAttachments({ adapter: { upload: async () => source }, idGenerator });
    await silent.add(file);
    silent.remove('f1');
  });

  test('clear aborts what is still uploading', async () => {
    let signal: AbortSignal | undefined;
    const adapter: AttachmentAdapter = { upload: (_file, context) => ((signal = context.signal), new Promise(() => undefined)) };
    const attachments = createAttachments({ adapter, idGenerator });
    void attachments.add(file);
    await Promise.resolve();
    await Promise.resolve();
    attachments.clear();
    assert.equal(signal?.aborted, true);
  });
});
