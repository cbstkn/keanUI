// The contract of the agent set (AGENT_MANIFEST of @keanui/agent-css) held against the evidence and action components:
// the tool card, the approval card, the marker of a source and the source panel. Every part is a class drawn in some
// state, every class drawn under the component's name is a part, every state attribute is one that is set, every
// option shows on its attribute, every text is the catalogue's.
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createThread, EXTENSION_NAMESPACE, fakeTransport, manualClock, type Interrupt, type Json, type ToolPart } from '@keanui/agent-core';
import { AGENT_CATALOGUES, AGENT_MANIFEST, agentMessage, partClass, type AgentComponentManifest } from '@keanui/agent-css';
import type { Density } from '@keanui/design';
import type { Icons, Width } from '@keanui/ui';

import { KeanuAgentApproval } from './approval/approval';
import { KeanuAgentComposer } from './composer/composer';
import { agentLabel, type AgentLabelId } from './labels';
import { KeanuAgentMessages } from './messages/messages';
import { KeanuAgentSources } from './sources/sources';
import { play, recording, RECORDINGS } from './testing/recordings';
import { conversation, render, text, threadOf } from './testing/render';
import { KEANU_AGENT_FRAME, provideAgentThread } from './thread/store';
import { KeanuAgentThread } from './thread/thread';
import { KeanuAgentToolCall } from './tool-call/tool-call';
import { provideAgentToolLabels } from './tool-call/registry';

const BUILT = ['agent-tool-call', 'agent-approval', 'agent-citation', 'agent-sources'];
const entry = (name: string): AgentComponentManifest => AGENT_MANIFEST.find((item) => item.name === name)!;

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentComposer, KeanuAgentSources],
  template: `
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-composer />
      <keanu-agent-sources [width]="width()" />
    </keanu-agent-thread>
  `,
})
class Page {
  readonly width = signal<Width | undefined>(undefined);
}

@Component({ imports: [KeanuAgentToolCall], template: `<keanu-agent-tool-call [part]="part()" [icons]="icons()" [density]="density()" />` })
class Tool {
  readonly part = signal<ToolPart>({ type: 'tool', id: 'tc1', name: 'weather', argsText: '{}', args: {}, state: 'done', result: 'x'.repeat(5000), subagentRunId: 'sub1' });
  readonly icons = signal<Icons | undefined>(undefined);
  readonly density = signal<Density | undefined>(undefined);
}

function collect(classes: Set<string>, attributes: Set<string>): void {
  for (const element of document.body.querySelectorAll('*')) {
    element.classList.forEach((name) => classes.add(name));
    for (const attribute of element.attributes) attributes.add(attribute.name);
  }
}

const CONFIRMATION = {
  id: 'cf1',
  tool: 'send_email',
  effect: 'external',
  level: 'step-up',
  summary: [{ label: 'To', value: 'ada@example.test' }],
  tainted: true,
  sources: [{ kind: 'web', ref: 'https://example.test/' }],
  argumentsHash: 'sha256:9f2c',
  policyVersion: '2026-12',
  expiresAt: '2026-12-09T12:00:00Z',
};
const waiting = (interrupts: Interrupt[]) =>
  conversation(
    [
      { id: 'u1', role: 'user', parts: [text('u1', 'Send it.')] },
      { id: 'a1', role: 'assistant', parts: [{ type: 'tool', id: 'tc1', name: 'send_email', argsText: '{"to":"ada@example.test"}', args: { to: 'ada@example.test' }, state: 'awaiting-approval' }] },
    ],
    { status: 'awaiting-input', runId: 'r1', end: 'interrupted', interrupts },
  );

async function settleAll(settle: () => Promise<void>): Promise<void> {
  await settle();
  for (let step = 0; step < 5; step++) await Promise.resolve();
  await settle();
}
const pressed = async (root: ParentNode, selector: string, words: string, settle: () => Promise<void>): Promise<void> => {
  const found = [...root.querySelectorAll<HTMLButtonElement>(selector)].find((item) => item.textContent?.trim() === words);
  found?.click();
  await settleAll(settle);
};

describe('the manifest of the agent set, for the evidence and the action components', () => {
  const classes = new Set<string>();
  const attributes = new Set<string>();

  beforeAll(async () => {
    const words = AGENT_CATALOGUES.en.translations;
    // Every recording, at every frame, with the tools named by a registry.
    for (const name of RECORDINGS) {
      TestBed.resetTestingModule();
      const playback = play(recording(name));
      const shown = await render(Page, [...playback.providers, provideAgentToolLabels({ send_email: 'Send an email', weather: 'Weather forecast' })]);
      collect(classes, attributes);
      playback.start();
      await playback.finish(async () => {
        await shown.settle();
        collect(classes, attributes);
      });
      // A marker pressed, its panel open, a link of it asked about.
      const chip = shown.root.querySelector<HTMLButtonElement>('button.keanu-agent-citation');
      if (chip) {
        chip.click();
        await settleAll(shown.settle);
        collect(classes, attributes);
        document.querySelector<HTMLButtonElement>('.cdk-overlay-container button.keanu-agent-sources-open')?.click();
        await settleAll(shown.settle);
        collect(classes, attributes);
        document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren());
      }
    }
    // A card in every state no recording reaches: a tainted request at a stronger level, changed arguments, a
    // question, a decision taken, an expiry.
    TestBed.resetTestingModule();
    const clock = manualClock(Date.parse('2026-12-09T11:55:00Z'));
    const interrupts: Interrupt[] = [
      { id: 'int1', reason: 'tool_call', toolCallId: 'tc1', message: 'Send it?', metadata: { [EXTENSION_NAMESPACE]: { confirmation: CONFIRMATION as unknown as Json } } },
      { id: 'int2', reason: 'input_required', message: 'Which folder?', responseSchema: { type: 'object', properties: { folder: { type: 'string' } } } },
      { id: 'int3', reason: 'tool_call', toolCallId: 'tc1', message: 'Dual?', metadata: { [EXTENSION_NAMESPACE]: { confirmation: { ...CONFIRMATION, id: 'cf3', level: 'dual' } as unknown as Json } } },
    ];
    const controller = createThread({ threadId: 't1', transport: fakeTransport([], { clock }), clock, initial: waiting(interrupts) });
    const cards = await render(Page, [{ provide: KEANU_AGENT_FRAME, useValue: (callback: () => void) => callback() }, ...provideAgentThread(() => ({ controller, clock }))]);
    collect(classes, attributes);
    const [first, second] = [...cards.root.querySelectorAll<HTMLElement>('keanu-agent-approval')];
    await pressed(first!, 'button', words['keanu.agentApproval.edit'], cards.settle);
    collect(classes, attributes);
    await pressed(second!, 'button', words['keanu.agentApproval.expiredContinue'], cards.settle);
    collect(classes, attributes);
    await clock.advance(10 * 60_000);
    await settleAll(cards.settle);
    collect(classes, attributes);
    // A tool card with a long result, a helper agent and an error.
    TestBed.resetTestingModule();
    const tool = await render(Tool, [...threadOf(conversation([])), provideAgentToolLabels({ weather: 'Weather forecast' })]);
    collect(classes, attributes);
    tool.fixture.componentInstance.part.set({ type: 'tool', id: 'tc1', name: 'weather', argsText: '{}', state: 'failed', error: 'Timeout' });
    await tool.settle();
    collect(classes, attributes);
    TestBed.resetTestingModule();
  });
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren()));

  it('names the four components that are built here', () => {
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
      const values = { COUNT: 3, NUMBER: 2, TITLE: 'Price list', ORIGIN: 'Archive', HASH: '9f2c', TIME: '12:00', LOCATOR: 'p. 3' };
      for (const id of entry(name).messages) {
        const filled = agentLabel(id as AgentLabelId, values);
        expect(filled, id).toBe(agentMessage(id, values));
        expect(filled, id).not.toMatch(/\{\$|undefined/);
        expect(AGENT_CATALOGUES.it.translations[id], id).toBeTruthy();
      }
    });
  }

  it('the passages of the selected source are marked, as the markdown entry of the manifest says', () => {
    expect(attributes.has('data-keanu-active')).toBe(true);
  });

  it('sets no data-keanu attribute the manifest does not know', () => {
    const known = new Set(AGENT_MANIFEST.flatMap((item) => [...Object.keys(item.stateAttributes), ...Object.values(item.options).flatMap((option) => (option.attribute ? [option.attribute] : []))]));
    expect([...attributes].filter((attribute) => attribute.startsWith('data-keanu-') && !known.has(attribute) && attribute !== 'data-keanu-cancel')).toEqual([]);
  });
});

describe('the options of the manifest, for the evidence and the action components', () => {
  it('the tool card has icons and density, the approval card density, the panel width; the marker none', () => {
    expect(Object.keys(entry('agent-tool-call').options)).toEqual(['icons', 'density']);
    expect(Object.keys(entry('agent-approval').options)).toEqual(['density']);
    expect(Object.keys(entry('agent-sources').options)).toEqual(['width']);
    expect(entry('agent-citation').options).toEqual({});
  });

  it('the tool card shows the default of each option on its attribute, and then every value', async () => {
    const shown = await render(Tool, threadOf(conversation([])));
    const details = shown.root.querySelector('details.keanu-agent-tool-call')!;
    for (const [name, option] of Object.entries(entry('agent-tool-call').options)) {
      expect(details.getAttribute(option.attribute!), name).toBe(option.default === '' ? null : option.default);
      for (const value of option.values) {
        if (name === 'icons') shown.fixture.componentInstance.icons.set(value as Icons);
        else shown.fixture.componentInstance.density.set(value as Density);
        await shown.settle();
        expect(details.getAttribute(option.attribute!), `${name}=${value}`).toBe(value);
      }
    }
  });

  it('the approval card shows each density on its attribute, and none by default', async () => {
    @Component({ imports: [KeanuAgentApproval], template: `<keanu-agent-approval [interrupt]="interrupt" [density]="density()" />` })
    class Card {
      readonly interrupt: Interrupt = { id: 'int1', reason: 'input_required', message: 'Why?' };
      readonly density = signal<Density | undefined>(undefined);
    }
    const shown = await render(Card, threadOf(waiting([{ id: 'int1', reason: 'input_required' }])));
    const card = shown.root.querySelector('keanu-agent-approval')!;
    const option = entry('agent-approval').options['density']!;
    expect(card.getAttribute(option.attribute!)).toBeNull();
    for (const value of option.values) {
      shown.fixture.componentInstance.density.set(value as Density);
      await shown.settle();
      expect(card.getAttribute(option.attribute!), value).toBe(value);
    }
  });

  it('the panel shows its width, regular by default', async () => {
    const playback = play(recording('citations-codepoints'));
    const shown = await render(Page, playback.providers);
    playback.start();
    await playback.finish(() => shown.settle());
    const option = entry('agent-sources').options['width']!;
    for (const value of [undefined, ...option.values] as (Width | undefined)[]) {
      shown.fixture.componentInstance.width.set(value);
      await shown.settle();
      shown.root.querySelector<HTMLButtonElement>('button.keanu-agent-citation')!.click();
      await settleAll(shown.settle);
      const panel = document.querySelector('.cdk-overlay-container .keanu-agent-sources')!;
      expect(panel.getAttribute(option.attribute!), String(value)).toBe(value ?? option.default);
      panel.querySelector<HTMLButtonElement>('.keanu-dialog-close')!.click();
      await settleAll(shown.settle);
    }
  });
});
