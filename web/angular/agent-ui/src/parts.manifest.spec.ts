// The contract of the agent set (AGENT_MANIFEST of @keanui/agent-css) held against the six components of the composer
// and its companions: the composer, its files, the suggestions, the actions, the reasoning and the activity line.
// Every part is a class drawn in some state, every class drawn under the component's name is a part, every state
// attribute is one that is set, every option shows on its attribute, every text is the catalogue's.
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AGENT_CATALOGUES, AGENT_MANIFEST, agentMessage, partClass, type AgentComponentManifest } from '@keanui/agent-css';
import { AgentCoreError, type AttachmentAdapter, type PartSource } from '@keanui/agent-core';
import type { Density } from '@keanui/design';
import type { Icons } from '@keanui/ui';

import { KeanuAgentActions } from './actions/actions';
import { KeanuAgentActivity } from './activity/activity';
import { KeanuAgentAttachments } from './attachments/attachments';
import { provideAgentAttachments } from './attachments/service';
import { KeanuAgentComposer, KeanuComposerTools } from './composer/composer';
import { agentLabel, type AgentLabelId } from './labels';
import { KeanuAgentMessages } from './messages/messages';
import { KeanuAgentSuggestions } from './suggestions/suggestions';
import { play, recording, RECORDINGS } from './testing/recordings';
import { conversation, render, text, threadOf } from './testing/render';
import { KeanuAgentThread } from './thread/thread';
import type { Message } from '@keanui/agent-core';

const BUILT = ['agent-composer', 'agent-attachments', 'agent-suggestions', 'agent-actions', 'agent-reasoning', 'agent-activity'];
const entry = (name: string): AgentComponentManifest => AGENT_MANIFEST.find((item) => item.name === name)!;

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentActivity, KeanuAgentComposer, KeanuComposerTools, KeanuAgentSuggestions],
  template: `
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-suggestions [items]="['One', 'Two']" />
      <keanu-agent-activity />
      <keanu-agent-composer [icons]="icons()" [density]="density()" attachable>
        <button keanuComposerTools type="button">Model</button>
      </keanu-agent-composer>
    </keanu-agent-thread>
  `,
})
class Page {
  readonly icons = signal<Icons | undefined>(undefined);
  readonly density = signal<Density | undefined>(undefined);
}

@Component({ imports: [KeanuAgentActions], template: `<keanu-agent-actions [message]="message" [icons]="icons()" />` })
class Actions {
  readonly message: Message = { id: 'a1', role: 'assistant', parentId: null, parts: [text('t1', 'Answer.')], end: 'complete' };
  readonly icons = signal<Icons | undefined>(undefined);
}

const SOURCE: PartSource = { type: 'url', value: 'https://files.example/a.png' };
const settled: { resolve(): void; reject(error: Error): void }[] = [];
const adapter: AttachmentAdapter<File> = {
  upload: (file) =>
    new Promise<PartSource>((resolve, reject) => {
      settled.push({ resolve: () => resolve(SOURCE), reject });
      void file;
    }),
};

function collect(classes: Set<string>, attributes: Set<string>, root: ParentNode = document.body): void {
  for (const element of root.querySelectorAll('*')) {
    element.classList.forEach((name) => classes.add(name));
    for (const attribute of element.attributes) attributes.add(attribute.name);
  }
}

describe('the manifest of the agent set, for the composer and its companions', () => {
  const classes = new Set<string>();
  const attributes = new Set<string>();
  const urls = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };

  beforeAll(async () => {
    URL.createObjectURL = () => 'blob:preview';
    URL.revokeObjectURL = () => undefined;
    // Every recording, at every frame, under the composer.
    for (const name of RECORDINGS) {
      TestBed.resetTestingModule();
      const playback = play(recording(name));
      const shown = await render(Page, [...playback.providers, provideAgentAttachments(() => adapter)]);
      collect(classes, attributes, shown.root);
      playback.start();
      await playback.finish(async () => {
        await shown.settle();
        collect(classes, attributes, shown.root);
      });
    }
    // The states no recording reaches: files in every status, a drag, a refused send, a failed file.
    TestBed.resetTestingModule();
    const playback = play(recording('plain-text'));
    const shown = await render(Page, [...playback.providers, provideAgentAttachments(() => adapter, { maxFiles: 3 })]);
    const input = shown.root.querySelector<HTMLInputElement>('input[type="file"]')!;
    const field = shown.root.querySelector<HTMLTextAreaElement>('textarea')!;
    const pick = async (...files: File[]) => {
      Object.defineProperty(input, 'files', { configurable: true, value: files });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await shown.settle();
    };
    await pick(new File(['x'], 'a.png', { type: 'image/png' }), new File(['x'], 'b.pdf', { type: 'application/pdf' }), new File(['x'], 'c.pdf', { type: 'application/pdf' }), new File(['x'], 'd.pdf', { type: 'application/pdf' }));
    collect(classes, attributes, shown.root);
    settled[0]?.resolve();
    settled[1]?.reject(new AgentCoreError('attachment_failed', 'too_large'));
    for (let step = 0; step < 4; step++) await Promise.resolve();
    await shown.settle();
    collect(classes, attributes, shown.root);
    const attachments = shown.fixture.debugElement.query((node) => node.componentInstance instanceof KeanuAgentAttachments).componentInstance as KeanuAgentAttachments;
    const over = new Event('dragover', { cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], files: [] } });
    attachments.dragOver(over as DragEvent);
    await shown.settle();
    collect(classes, attributes, shown.root);
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    shown.root.querySelector<HTMLButtonElement>('.keanu-agent-composer-send')!.click();
    await shown.settle();
    collect(classes, attributes, shown.root);
    // Under the answer of a finished run, the actions.
    TestBed.resetTestingModule();
    const actions = await render(Actions, threadOf(conversation([])));
    collect(classes, attributes, actions.root);
    TestBed.resetTestingModule();
  });
  afterAll(() => {
    URL.createObjectURL = urls.create;
    URL.revokeObjectURL = urls.revoke;
  });

  it('names the six components that are built', () => {
    for (const name of BUILT) expect(entry(name), name).toBeDefined();
  });

  for (const name of BUILT) {
    it(`${name}: every part of the manifest is a class the component draws`, () => {
      const item = entry(name);
      expect(item.parts.map((part) => partClass(item, part)).filter((cls) => !classes.has(cls))).toEqual([]);
    });

    it(`${name}: every class it draws under its own name is a part of the manifest`, () => {
      const item = entry(name);
      const own = [...classes].filter((cls) => cls === item.selector || cls.startsWith(`${item.selector}-`));
      const parts = new Set(item.parts.map((part) => partClass(item, part)));
      expect(own.filter((cls) => !parts.has(cls))).toEqual([]);
    });

    it(`${name}: every state attribute of the manifest is one it sets`, () => {
      expect(Object.keys(entry(name).stateAttributes).filter((attribute) => !attributes.has(attribute))).toEqual([]);
    });

    it(`${name}: every text of the manifest is the text of the catalogue, its placeholders filled`, () => {
      const values = { COUNT: 3, MAX: 500, NAME: 'a.pdf', SIZE: '1 MB', SECONDS: 4, TOOL: 'search', LANGUAGE: 'ts' };
      for (const id of entry(name).messages) {
        const filled = agentLabel(id as AgentLabelId, values);
        expect(filled, id).toBe(agentMessage(id, values));
        expect(filled, id).not.toMatch(/\{\$|undefined/);
        expect(AGENT_CATALOGUES.it.translations[id], id).toBeTruthy();
      }
    });
  }

  it('sets no data-keanu attribute the manifest does not know', () => {
    const known = new Set(AGENT_MANIFEST.flatMap((item) => [...Object.keys(item.stateAttributes), ...Object.values(item.options).flatMap((option) => (option.attribute ? [option.attribute] : []))]));
    expect([...attributes].filter((attribute) => attribute.startsWith('data-keanu-') && !known.has(attribute) && attribute !== 'data-keanu-cancel')).toEqual([]);
  });
});

describe('the options of the manifest, for the composer and the actions', () => {
  it('lists the options of the two that have them', () => {
    expect(Object.keys(entry('agent-composer').options)).toEqual(['icons', 'density']);
    expect(Object.keys(entry('agent-actions').options)).toEqual(['icons']);
    for (const name of ['agent-attachments', 'agent-suggestions', 'agent-reasoning', 'agent-activity']) expect(entry(name).options, name).toEqual({});
  });

  it('the composer shows the default of each option on its attribute, and then every value', async () => {
    const shown = await render(Page, threadOf(conversation([])));
    const composer = shown.root.querySelector('keanu-agent-composer')!;
    for (const [name, option] of Object.entries(entry('agent-composer').options)) {
      expect(composer.getAttribute(option.attribute!), name).toBe(option.default === '' ? null : option.default);
      for (const value of option.values) {
        if (name === 'icons') shown.fixture.componentInstance.icons.set(value as Icons);
        else shown.fixture.componentInstance.density.set(value as Density);
        await shown.settle();
        expect(composer.getAttribute(option.attribute!), `${name}=${value}`).toBe(value);
      }
    }
  });

  it('the actions show the default of the option on its attribute, and then every value', async () => {
    const shown = await render(Actions, threadOf(conversation([])));
    const actions = shown.root.querySelector('keanu-agent-actions')!;
    const option = entry('agent-actions').options['icons']!;
    expect(actions.getAttribute(option.attribute!)).toBe(option.default);
    for (const value of option.values) {
      shown.fixture.componentInstance.icons.set(value as Icons);
      await shown.settle();
      expect(actions.getAttribute(option.attribute!), value).toBe(value);
    }
  });
});
