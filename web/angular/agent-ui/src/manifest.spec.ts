// The contract of the agent set (AGENT_MANIFEST of @keanui/agent-css) held against this adapter, for the components it
// has: every part of a component is a class it draws in some state, every option is an input whose default and values
// show on the attribute the stylesheet reads, every state attribute is one it sets, and every text is the catalogue's.
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AGENT_CATALOGUES, AGENT_MANIFEST, agentMessage, partClass, type AgentComponentManifest } from '@keanui/agent-css';
import { renderPolicy } from '@keanui/agent-markdown';
import { CORPUS_ALLOW_LIST } from '@keanui/agent-markdown/corpus';

import { agentLabel, type AgentLabelId } from './labels';
import { KeanuAgentMarkdown } from './markdown/markdown';
import { play, recording, RECORDINGS } from './testing/recordings';
import { conversation, page, render, text, threadOf } from './testing/render';
import { provideAgentUi } from './thread/options';
import { KeanuAgentThread } from './thread/thread';

const BUILT = ['agent-thread', 'agent-messages', 'agent-message', 'agent-markdown'];
const entry = (name: string): AgentComponentManifest => AGENT_MANIFEST.find((item) => item.name === name)!;

/** Every class and every attribute name the page has, the overlay of a dialog included. */
function collect(classes: Set<string>, attributes: Set<string>): void {
  for (const element of document.body.querySelectorAll('*')) {
    element.classList.forEach((name) => classes.add(name));
    for (const attribute of element.attributes) attributes.add(attribute.name);
  }
}

@Component({ imports: [KeanuAgentMarkdown], template: `<keanu-agent-markdown [text]="text" streaming [citations]="[{ sourceId: 's1', start: 0, end: 4 }]" />` })
class Everything {
  readonly text = [
    'Text with [a link](https://elsewhere.example/), [a guide](https://docs.example.com/guide/a), ![blocked](https://elsewhere.example/a.png) and ![shown](https://images.example.com/assets/a.png).',
    '# Heading',
    '- [x] task',
    '```ts\ncode\n```',
    '| a | b |\n|:--|--:|\n| 1 | 2 |',
    '$$\nx\n$$',
  ].join('\n\n');
}

describe('the manifest of the agent set, for the components this package has', () => {
  const classes = new Set<string>();
  const attributes = new Set<string>();

  beforeAll(async () => {
    // Every recording, at every frame; then the states no recording reaches.
    for (const name of RECORDINGS) {
      TestBed.resetTestingModule();
      const playback = play(recording(name));
      const shown = await page(playback, [provideAgentUi({ pageSize: 1 })]);
      collect(classes, attributes);
      playback.start();
      await playback.finish(async () => {
        await shown.settle();
        collect(classes, attributes);
      });
    }
    TestBed.resetTestingModule();
    const file = { type: 'file' as const, id: 'f1', kind: 'document' as const, name: 'a.pdf', source: { type: 'url' as const, value: 'https://files.example/a.pdf' } };
    await page(threadOf(conversation([{ id: 'u1', role: 'user', parts: [text('u1', 'See this.'), file] }])));
    collect(classes, attributes);
    TestBed.resetTestingModule();
    const everything = await render(Everything, [provideAgentUi({ policy: renderPolicy({ ...CORPUS_ALLOW_LIST, math: true }) })]);
    everything.root.querySelector<HTMLButtonElement>('button.keanu-agent-markdown-link')!.click();
    await everything.settle();
    collect(classes, attributes);
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren());
    TestBed.resetTestingModule();
  });

  it('names the four components that are built', () => {
    for (const name of BUILT) expect(entry(name), name).toBeDefined();
  });

  for (const name of BUILT) {
    it(`${name}: every part of the manifest is a class the component draws`, () => {
      const item = entry(name);
      expect(item.parts.map((part) => partClass(item, part)).filter((cls) => !classes.has(cls))).toEqual([]);
    });

    it(`${name}: every class it draws under its own name is a part of the manifest`, () => {
      const item = entry(name);
      const own = [...classes].filter((cls) => cls === item.selector || (cls.startsWith(`${item.selector}-`) && !BUILT.some((other) => other !== name && other.length > name.length && cls.startsWith(`keanu-${other}`))));
      const parts = new Set(item.parts.map((part) => partClass(item, part)));
      expect(own.filter((cls) => !parts.has(cls))).toEqual([]);
    });

    it(`${name}: every state attribute it sets is one the manifest names`, () => {
      const item = entry(name);
      const known = Object.keys(item.stateAttributes);
      // What only a later component can set (a cited passage made active by the source panel) is not asked of this one.
      const later = ['data-keanu-active'];
      expect(known.filter((attribute) => !attributes.has(attribute) && !later.includes(attribute))).toEqual([]);
    });

    it(`${name}: every text of the manifest is the text of the catalogue, its placeholders filled`, () => {
      const values = { COUNT: 3, HOST: 'example.org', ALT: 'a chart', LANGUAGE: 'ts', NAME: 'a.pdf' };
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
    // data-keanu-cancel marks the button a dialog of @keanui/ui focuses first: a hook of that package, not a state.
    expect([...attributes].filter((attribute) => attribute.startsWith('data-keanu-') && !known.has(attribute) && attribute !== 'data-keanu-cancel')).toEqual([]);
  });
});

@Component({
  imports: [KeanuAgentThread],
  template: `<keanu-agent-thread [layout]="$any(values()['layout'])" [width]="$any(values()['width'])" [density]="$any(values()['density'])" />`,
})
class Chosen {
  readonly values = signal<Record<string, string | undefined>>({});
}
@Component({ imports: [KeanuAgentThread], template: `<keanu-agent-thread />` })
class Default {}

describe('the options of the manifest', () => {
  it('only the thread has options among the four, and they are layout, width and density', () => {
    expect(Object.keys(entry('agent-thread').options)).toEqual(['layout', 'width', 'density']);
    for (const name of ['agent-messages', 'agent-message', 'agent-markdown']) expect(entry(name).options).toEqual({});
  });

  it('the thread shows the default of each option on its attribute; an option without a default sets none', async () => {
    const { root } = await render(Default, threadOf(conversation([])));
    const thread = root.querySelector('keanu-agent-thread')!;
    for (const [name, option] of Object.entries(entry('agent-thread').options)) {
      expect(thread.getAttribute(option.attribute!), name).toBe(option.default === '' ? null : option.default);
    }
  });

  it('the thread shows every value of every option on its attribute', async () => {
    const shown = await render(Chosen, threadOf(conversation([])));
    const thread = shown.root.querySelector('keanu-agent-thread')!;
    for (const [name, option] of Object.entries(entry('agent-thread').options)) {
      for (const value of option.values) {
        shown.fixture.componentInstance.values.set({ layout: 'fill', width: 'narrow', [name]: value });
        await shown.settle();
        expect(thread.getAttribute(option.attribute!), `${name}=${value}`).toBe(value);
      }
    }
  });
});
