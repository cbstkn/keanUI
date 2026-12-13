// The files of the composer, over createAttachments with a fake adapter: picked, pasted or dropped; a chip through
// every status (validating, uploading with its progress, ready, failed with its words); a remove button; the blob:
// previews revoked on removal, on clear and on destroy; and the composer sending the parts only when every file is
// ready, and then emptying the list.
import { Component, signal } from '@angular/core';
import { AgentCoreError, type AttachmentAdapter, type PartSource } from '@keanui/agent-core';

import { KeanuAgentComposer } from '../composer/composer';
import { play, recording } from '../testing/recordings';
import { render } from '../testing/render';
import { KeanuAgentMessages } from '../messages/messages';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentAttachments } from './attachments';
import { provideAgentAttachments, type AgentAttachmentLimits } from './service';

const SOURCE: PartSource = { type: 'url', value: 'https://files.example/a.pdf' };

/** An adapter whose uploads end when the spec says so. */
function fakeAdapter(rules: { readonly validate?: (file: File) => void } = {}) {
  const uploads: { file: File; finish(source?: PartSource): void; fail(error: Error): void; progress(loaded: number, total: number): void }[] = [];
  const removed: string[] = [];
  const adapter: AttachmentAdapter<File> = {
    ...(rules.validate ? { validate: (file) => rules.validate?.(file) } : {}),
    upload: (file, context) =>
      new Promise<PartSource>((resolve, reject) => {
        uploads.push({ file, finish: (source = SOURCE) => resolve(source), fail: reject, progress: context.onProgress });
      }),
    remove: (part) => void removed.push(part.id),
  };
  return { adapter, uploads, removed };
}

const pdf = (name = 'a.pdf', size = 2048): File => new File([new Uint8Array(size)], name, { type: 'application/pdf' });
const png = (name = 'a.png'): File => new File(['x'], name, { type: 'image/png' });

/** What the next `Alone` is given: its providers are its own, so destroying it ends the files as an application's would. */
let given: { adapter: AttachmentAdapter<File> } = { adapter: fakeAdapter().adapter };
/** The limits the next `Alone` is given: one object, read when the files are made, which is when it is drawn. */
const limitsGiven: { maxFiles?: number; maxBytes?: number } = {};

@Component({
  imports: [KeanuAgentAttachments],
  providers: [provideAgentAttachments(() => given.adapter, limitsGiven)],
  template: `<keanu-agent-attachments (removed)="removed = removed + 1" />`,
})
class Alone {
  removed = 0;
}

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentComposer],
  template: `<keanu-agent-thread><keanu-agent-messages /><keanu-agent-composer /></keanu-agent-thread>`,
})
class WithComposer {
  readonly shown = signal(true);
}

let created: string[];
let revoked: string[];
const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
beforeEach(() => {
  created = [];
  revoked = [];
  let count = 0;
  // jsdom has neither: a spec that looks at them puts its own in their place.
  URL.createObjectURL = () => {
    const url = `blob:preview-${++count}`;
    created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url: string) => void revoked.push(url);
});
afterEach(() => {
  URL.createObjectURL = original.create;
  URL.revokeObjectURL = original.revoke;
});

async function files(adapter: AttachmentAdapter<File>, limits?: AgentAttachmentLimits) {
  given = { adapter };
  delete limitsGiven.maxFiles;
  delete limitsGiven.maxBytes;
  Object.assign(limitsGiven, limits);
  const shown = await render(Alone, []);
  const input = shown.root.querySelector<HTMLInputElement>('input[type="file"]')!;
  return {
    ...shown,
    input,
    chips: () => [...shown.root.querySelectorAll<HTMLElement>('.keanu-agent-attachments-item')],
    async pick(...picked: File[]) {
      Object.defineProperty(input, 'files', { configurable: true, value: picked });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      for (let step = 0; step < 5; step++) await Promise.resolve();
      await shown.settle();
    },
    async tick() {
      await Promise.resolve();
      await shown.settle();
    },
  };
}
const component = (view: { fixture: { debugElement: { children: { componentInstance: unknown }[] } } }): KeanuAgentAttachments =>
  view.fixture.debugElement.children[0]!.componentInstance as KeanuAgentAttachments;
const words = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('KeanuAgentAttachments: a file through every status', () => {
  it('has no chip, and says nothing, while there is no file', async () => {
    const view = await files(fakeAdapter().adapter);
    expect(view.chips()).toEqual([]);
    expect(view.root.querySelector('keanu-agent-attachments')!.hasAttribute('hidden')).toBe(true);
  });

  it('shows a chip with the name and the size while the file is checked and uploaded, with a bar that follows the upload', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter);
    await view.pick(pdf('contract.pdf', 2048));
    const [chip] = view.chips();
    expect(chip?.getAttribute('data-keanu-state')).toBe('uploading');
    expect(words(chip?.querySelector('.keanu-agent-attachments-name'))).toBe('contract.pdf');
    expect(words(chip?.querySelector('.keanu-agent-attachments-size'))).toMatch(/^2\s?kB$/);
    const bar = chip!.querySelector<HTMLProgressElement>('keanu-progress.keanu-agent-attachments-progress progress')!;
    expect(bar).not.toBeNull();
    expect(chip!.querySelector('keanu-progress label')?.textContent).toContain('Upload progress for contract.pdf');
    expect(view.root.querySelector('keanu-agent-attachments')!.hasAttribute('hidden')).toBe(false);

    fake.uploads[0]!.progress(50, 100);
    await view.tick();
    expect(view.chips()[0]!.querySelector('progress')!.getAttribute('value')).toBe('50');
  });

  it('says a file is being checked as uploading, and has no bar value until it is', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const fake = fakeAdapter();
    const view = await files({ ...fake.adapter, validate: () => gate });
    await view.pick(pdf());
    expect(view.chips()[0]?.getAttribute('data-keanu-state')).toBe('uploading');
    release();
    await view.tick();
    expect(fake.uploads).toHaveLength(1);
  });

  it('turns the chip to ready when the upload ends: no bar, the size stays, and its words say it is ready', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter);
    await view.pick(pdf('contract.pdf'));
    fake.uploads[0]!.finish();
    await view.tick();
    await view.tick();
    const chip = view.chips()[0]!;
    expect(chip.getAttribute('data-keanu-state')).toBe('ready');
    expect(chip.querySelector('progress')).toBeNull();
    expect(words(chip.querySelector('.keanu-visually-hidden'))).toBe('contract.pdf is ready');
    expect(chip.querySelector('.keanu-agent-attachments-error')).toBeNull();
  });

  it.each([
    ['too_large', 'too large', 'a.pdf is larger than 1 kB.'],
    ['type_not_allowed', 'wrong type', 'a.pdf is not a type of file that can be attached.'],
    ['anything_else', 'other', 'a.pdf could not be uploaded.'],
  ])('says in words why a file failed (%s)', async (code, _name, text) => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter, { maxBytes: 1000 });
    await view.pick(pdf('a.pdf', 10));
    fake.uploads[0]!.fail(new AgentCoreError('attachment_failed', code));
    await view.tick();
    await view.tick();
    const chip = view.chips()[0]!;
    expect(chip.getAttribute('data-keanu-state')).toBe('failed');
    expect(words(chip.querySelector('.keanu-agent-attachments-error'))).toBe(text);
    expect(chip.querySelector('progress')).toBeNull();
  });

  it('refuses a file over the limit before it is uploaded, as a failed chip', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter, { maxBytes: 1000 });
    await view.pick(pdf('big.pdf', 5000));
    await view.tick();
    expect(fake.uploads).toEqual([]);
    expect(view.chips()[0]?.getAttribute('data-keanu-state')).toBe('failed');
    expect(words(view.chips()[0]!.querySelector('.keanu-agent-attachments-error'))).toBe('big.pdf is larger than 1 kB.');
  });

  it('allows no more files than the limit, and says so', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter, { maxFiles: 2 });
    await view.pick(pdf('a.pdf'), pdf('b.pdf'), pdf('c.pdf'));
    expect(view.chips()).toHaveLength(2);
    expect(words(view.root.querySelector('.keanu-agent-attachments-error'))).toBe('You can attach up to 2 files.');
    view.root.querySelector<HTMLButtonElement>('.keanu-agent-attachments-remove')!.click();
    await view.settle();
    expect(view.root.querySelector('.keanu-agent-attachments-error')).toBeNull();
  });

  it('has a remove button of the shared button, named for its file, that takes the chip away and tells the adapter', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter);
    await view.pick(pdf('contract.pdf'));
    fake.uploads[0]!.finish();
    await view.tick();
    await view.tick();
    const remove = view.root.querySelector<HTMLButtonElement>('button.keanu-agent-attachments-remove')!;
    expect(remove.classList.contains('keanu-button')).toBe(true);
    expect(words(remove)).toBe('Remove contract.pdf');
    expect(remove.getAttribute('type')).toBe('button');
    remove.click();
    await view.tick();
    expect(view.chips()).toEqual([]);
    expect(fake.removed).toHaveLength(1);
    expect(view.fixture.componentInstance.removed).toBe(1);
  });

  it('stops the upload of a file that is removed while it goes', async () => {
    const fake = fakeAdapter();
    const view = await files(fake.adapter);
    await view.pick(pdf());
    view.root.querySelector<HTMLButtonElement>('.keanu-agent-attachments-remove')!.click();
    await view.tick();
    expect(view.chips()).toEqual([]);
    // The upload ends late: nothing comes back.
    fake.uploads[0]!.finish();
    await view.tick();
    expect(view.chips()).toEqual([]);
  });
});

describe('KeanuAgentAttachments: picker, paste and drop', () => {
  it('opens the picker of the browser, for several files', async () => {
    const view = await files(fakeAdapter().adapter);
    expect(view.input.multiple).toBe(true);
    const click = vi.spyOn(view.input, 'click');
    component(view).pick();
    expect(click).toHaveBeenCalledOnce();
  });

  it('adds the files pasted, and lets a paste of text alone', async () => {
    const view = await files(fakeAdapter().adapter);
    const host = view.root.querySelector('keanu-agent-attachments') as HTMLElement;
    const part = component(view);
    const text = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(text, 'clipboardData', { value: { files: [] } });
    part.paste(text as ClipboardEvent);
    expect(text.defaultPrevented).toBe(false);
    const image = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(image, 'clipboardData', { value: { files: [png()] } });
    part.paste(image as ClipboardEvent);
    await view.settle();
    expect(image.defaultPrevented).toBe(true);
    expect(view.chips()).toHaveLength(1);
    expect(host).toBeTruthy();
  });

  it('shows the drop zone while files are dragged over, and adds what is dropped', async () => {
    const view = await files(fakeAdapter().adapter);
    const part = component(view);
    const root = view.root.querySelector('keanu-agent-attachments')!;
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], files: [] } });
    part.dragOver(over as DragEvent);
    await view.settle();
    expect(over.defaultPrevented).toBe(true);
    expect(root.getAttribute('data-keanu-dragging')).toBe('true');
    expect(words(root.querySelector('.keanu-agent-attachments-drop'))).toBe('Drop files here to attach them');
    expect(root.hasAttribute('hidden')).toBe(false);

    const drop = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(drop, 'dataTransfer', { value: { types: ['Files'], files: [pdf('dropped.pdf')] } });
    part.drop(drop as DragEvent);
    await view.settle();
    expect(drop.defaultPrevented).toBe(true);
    expect(root.getAttribute('data-keanu-dragging')).toBeNull();
    expect(words(view.chips()[0]!.querySelector('.keanu-agent-attachments-name'))).toBe('dropped.pdf');
  });

  it('leaves a drag of text alone', async () => {
    const view = await files(fakeAdapter().adapter);
    const part = component(view);
    const over = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['text/plain'], files: [] } });
    part.dragOver(over as DragEvent);
    await view.settle();
    expect(over.defaultPrevented).toBe(false);
    expect(view.root.querySelector('keanu-agent-attachments')!.getAttribute('data-keanu-dragging')).toBeNull();
  });

  it('is a list named for what it holds', async () => {
    const view = await files(fakeAdapter().adapter);
    const root = view.root.querySelector('keanu-agent-attachments')!;
    expect([root.getAttribute('role'), root.getAttribute('aria-label')]).toEqual(['list', 'Attachments']);
    await view.pick(pdf());
    expect(view.chips()[0]!.getAttribute('role')).toBe('listitem');
  });
});

describe('KeanuAgentAttachments: the previews of images', () => {
  it('draws the thumbnail of an image from a blob: address, and none for another file', async () => {
    const view = await files(fakeAdapter().adapter);
    await view.pick(png('photo.png'), pdf());
    const [image, document] = view.chips();
    const preview = image!.querySelector<HTMLImageElement>('img.keanu-agent-attachments-preview')!;
    expect(preview.getAttribute('src')).toBe(created[0]);
    expect(preview.getAttribute('src')).toMatch(/^blob:/);
    expect(preview.getAttribute('alt')).toBe('');
    expect(document!.querySelector('img')).toBeNull();
    expect(created).toHaveLength(1);
  });

  it('revokes the address when the file is removed', async () => {
    const view = await files(fakeAdapter().adapter);
    await view.pick(png());
    view.root.querySelector<HTMLButtonElement>('.keanu-agent-attachments-remove')!.click();
    await view.tick();
    expect(revoked).toEqual(created);
    expect(created).toHaveLength(1);
  });

  it('revokes every address left when it is destroyed', async () => {
    const view = await files(fakeAdapter().adapter);
    await view.pick(png('a.png'), png('b.png'));
    expect(created).toHaveLength(2);
    expect(revoked).toEqual([]);
    view.fixture.destroy();
    expect(revoked.toSorted()).toEqual(created.toSorted());
  });

  it('does not revoke an address twice', async () => {
    const view = await files(fakeAdapter().adapter);
    await view.pick(png());
    view.root.querySelector<HTMLButtonElement>('.keanu-agent-attachments-remove')!.click();
    await view.tick();
    view.fixture.destroy();
    expect(revoked).toHaveLength(1);
  });
});

describe('the composer with files', () => {
  async function composerWith(adapter: AttachmentAdapter<File>) {
    const playback = play(recording('plain-text'));
    const shown = await render(WithComposer, [...playback.providers, provideAgentAttachments(() => adapter)]);
    const field = shown.root.querySelector<HTMLTextAreaElement>('textarea')!;
    const input = shown.root.querySelector<HTMLInputElement>('input[type="file"]')!;
    return {
      ...shown,
      playback,
      field,
      async pick(...picked: File[]) {
        Object.defineProperty(input, 'files', { configurable: true, value: picked });
        input.dispatchEvent(new Event('change', { bubbles: true }));
        for (let step = 0; step < 5; step++) await Promise.resolve();
        await shown.settle();
      },
      async send(words: string) {
        field.focus();
        field.value = words;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await shown.settle();
      },
      chips: () => [...shown.root.querySelectorAll('.keanu-agent-attachments-item')],
    };
  }

  it('draws the list of files and the button that opens the picker, and the picker is the button', async () => {
    const view = await composerWith(fakeAdapter().adapter);
    const attach = view.root.querySelector<HTMLButtonElement>('button.keanu-agent-composer-attach')!;
    expect(attach).not.toBeNull();
    const click = vi.spyOn(view.root.querySelector<HTMLInputElement>('input[type="file"]')!, 'click');
    attach.click();
    expect(click).toHaveBeenCalledOnce();
  });

  it('waits for the files: nothing is sent while one is still uploading, and the draft stays', async () => {
    const fake = fakeAdapter();
    const view = await composerWith(fake.adapter);
    await view.pick(pdf());
    const before = view.playback.controller.getSnapshot();
    await view.send('With the contract');
    expect(view.playback.controller.getSnapshot()).toBe(before);
    expect(view.field.value).toBe('With the contract');
    expect(words(view.root.querySelector('.keanu-agent-composer-error'))).toBe('Wait for the files to finish uploading.');
    expect(view.chips()).toHaveLength(1);
  });

  it('refuses a message while a file has failed, until it is removed', async () => {
    const fake = fakeAdapter();
    const view = await composerWith(fake.adapter);
    await view.pick(pdf());
    fake.uploads[0]!.fail(new Error('network'));
    await Promise.resolve();
    await view.settle();
    const before = view.playback.controller.getSnapshot();
    await view.send('Try anyway');
    expect(view.playback.controller.getSnapshot()).toBe(before);
    view.root.querySelector<HTMLButtonElement>('.keanu-agent-attachments-remove')!.click();
    await view.settle();
    await view.send('Without it');
    expect(view.playback.controller.getSnapshot()).not.toBe(before);
  });

  it('sends the parts of the files that are ready with the message, then empties the list and lets the previews go', async () => {
    const fake = fakeAdapter();
    const view = await composerWith(fake.adapter);
    await view.pick(png('photo.png'));
    fake.uploads[0]!.finish({ type: 'url', value: 'https://files.example/photo.png' });
    await Promise.resolve();
    await view.settle();
    await Promise.resolve();
    await view.settle();
    expect(view.chips()[0]?.getAttribute('data-keanu-state')).toBe('ready');

    await view.send('Look at this');
    const user = Object.values(view.playback.controller.getSnapshot().messages).find((message) => message.role === 'user')!;
    const sent = user.parts.filter((part) => part.type === 'file');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ type: 'file', kind: 'image', name: 'photo.png', source: { type: 'url', value: 'https://files.example/photo.png' } });
    expect(view.chips()).toEqual([]);
    expect(revoked).toEqual(created);
    expect(fake.removed).toEqual([]);
  });

  it('keeps the files and the draft when the controller refuses the message', async () => {
    const fake = fakeAdapter();
    const view = await composerWith(fake.adapter);
    await view.pick(pdf());
    fake.uploads[0]!.finish();
    await Promise.resolve();
    await view.settle();
    await Promise.resolve();
    await view.settle();
    view.playback.start();
    await view.settle();
    await view.send('Too soon');
    expect(view.field.value).toBe('Too soon');
    expect(view.chips()).toHaveLength(1);
  });

  it('draws no list and no picker without an adapter', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(WithComposer, playback.providers);
    expect(shown.root.querySelector('keanu-agent-attachments')).toBeNull();
    expect(shown.root.querySelector('input[type="file"]')).toBeNull();
    expect(shown.root.querySelector('.keanu-agent-composer-attach')).toBeNull();
  });
});
