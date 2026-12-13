// The composer: the reference app's three tests of its message composer, translated (trimmed text with Enter; Shift+Enter, a
// composition and an empty draft stay; the draft and the error stay while a run is going and stop is reachable),
// and the rules of this one: the field is never disabled and never loses the focus, one button is send and then stop,
// a coarse pointer makes Enter a new line, a refused send keeps the draft and says why.
import { Component, signal } from '@angular/core';
import { AgentCoreError, type ThreadController } from '@keanui/agent-core';
import type { Icons } from '@keanui/ui';

import { KeanuAgentActivity } from '../activity/activity';
import { KeanuAgentMessages } from '../messages/messages';
import { play, recording, type Playback } from '../testing/recordings';
import { conversation, holding, liveRegions, render, threadOf } from '../testing/render';
import { KeanuAgentThread } from '../thread/thread';
import { KeanuAgentComposer, KeanuComposerTools } from './composer';

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentActivity, KeanuAgentComposer, KeanuComposerTools],
  template: `
    <button type="button" id="elsewhere">Elsewhere</button>
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-activity />
      <keanu-agent-composer
        [icons]="icons()"
        [disabled]="disabled()"
        [maxLength]="maxLength()"
        [attachable]="attachable()"
        (sent)="sent.push($event.text)"
        (attach)="attached = attached + 1"
      >
        <button keanuComposerTools type="button" id="model">Model</button>
      </keanu-agent-composer>
    </keanu-agent-thread>
  `,
})
class Page {
  readonly icons = signal<Icons | undefined>(undefined);
  readonly disabled = signal(false);
  readonly maxLength = signal<number | undefined>(undefined);
  readonly attachable = signal(false);
  readonly sent: string[] = [];
  attached = 0;
}

async function composer(source: Playback | ThreadController = play(recording('plain-text'))) {
  const providers = 'providers' in source ? source.providers : threadOf(source);
  const shown = await render(Page, providers);
  const root = shown.root;
  const element = root.querySelector<HTMLElement>('keanu-agent-composer')!;
  const field = root.querySelector<HTMLTextAreaElement>('textarea')!;
  const controller = 'providers' in source ? source.controller : source;
  return {
    ...shown,
    element,
    field,
    page: shown.fixture.componentInstance,
    controller,
    button: () => root.querySelector<HTMLButtonElement>('button.keanu-agent-composer-send')!,
    error: () => root.querySelector<HTMLElement>('.keanu-agent-composer-error'),
    /** What the person has said so far, oldest first. */
    said: () =>
      Object.values(controller.getSnapshot().messages)
        .filter((message) => message.role === 'user')
        .map((message) => message.parts.map((part) => (part.type === 'text' ? part.text : '')).join('')),
    async type(words: string) {
      field.focus();
      field.value = words;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await shown.settle();
    },
    /** A key in the field; the event, to see whether it was cancelled. */
    async key(init: KeyboardEventInit) {
      const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
      field.dispatchEvent(event);
      await shown.settle();
      return event;
    },
  };
}

/** The name a person who cannot see the button hears for it. */
const nameOf = (button: HTMLElement): string => (button.textContent ?? '').replace(/\s+/g, ' ').trim();

afterEach(() => vi.unstubAllGlobals());

describe('KeanuAgentComposer: what the reference app\'s composer tests ask', () => {
  it('sends trimmed non-empty text with Enter', async () => {
    const view = await composer();
    await view.type('  Review Vega  ');
    const event = await view.key({ key: 'Enter' });
    expect(event.defaultPrevented).toBe(true);
    expect(view.said()).toEqual(['Review Vega']);
    expect(view.page.sent).toEqual(['Review Vega']);
    expect(view.field.value).toBe('');
  });

  it('keeps Shift+Enter, a composition and an empty draft out of the sending', async () => {
    const view = await composer();
    await view.type('Vega');
    const shift = await view.key({ key: 'Enter', shiftKey: true });
    expect(shift.defaultPrevented).toBe(false);
    field(view).dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    await view.key({ key: 'Enter', isComposing: true, keyCode: 229 });
    field(view).dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    expect(view.said()).toEqual([]);
    expect(view.field.value).toBe('Vega');

    await view.type('   ');
    await view.key({ key: 'Enter' });
    await view.type('');
    await view.key({ key: 'Enter' });
    expect(view.said()).toEqual([]);
    expect(view.page.sent).toEqual([]);
  });

  it('ignores an Enter whose keyCode is 229 even where no composition was announced', async () => {
    const view = await composer();
    await view.type('Vega');
    const event = await view.key({ key: 'Enter', keyCode: 229 });
    expect(event.defaultPrevented).toBe(false);
    expect(view.said()).toEqual([]);
  });

  it('keeps the draft and the error visible while a run is going, with stop reachable and the field enabled', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    playback.start();
    await view.settle();
    await view.type('Keep this question');
    await view.key({ key: 'Enter' });

    expect(view.field.disabled).toBe(false);
    expect(view.field.value).toBe('Keep this question');
    const error = view.error()!;
    expect(error.textContent).toContain('An answer is in progress');
    expect(view.field.getAttribute('aria-invalid')).toBe('true');
    expect(view.field.getAttribute('aria-describedby')!.split(' ')).toContain(error.id);
    expect(view.said()).toHaveLength(1);

    expect(nameOf(view.button())).toBe('Stop');
    const stop = vi.spyOn(view.controller, 'stop');
    view.button().click();
    expect(stop).toHaveBeenCalledOnce();
    expect(view.field.value).toBe('Keep this question');
  });
});

describe('KeanuAgentComposer: the field', () => {
  it('is a labelled textarea of two rows that is never disabled by a run', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    const label = view.root.querySelector<HTMLLabelElement>(`label[for="${view.field.id}"]`)!;
    expect(label.textContent?.trim()).toBe('Message');
    expect(view.field.classList.contains('keanu-textarea')).toBe(true);
    expect(view.field.rows).toBe(2);
    expect(view.field.getAttribute('placeholder')).toBe('Ask a question…');
    playback.start();
    await view.settle();
    expect(view.field.disabled, 'submitted').toBe(false);
    await playback.clock.advance(3);
    await view.settle();
    expect(view.controller.getSnapshot().run.status).toBe('streaming');
    expect(view.field.disabled, 'streaming').toBe(false);
  });

  it('grows with its text: its height follows what it holds, the stylesheet bounds it from two rows to ten rem', async () => {
    const view = await composer();
    Object.defineProperty(view.field, 'scrollHeight', { configurable: true, get: () => 96 });
    await view.type('one\ntwo\nthree');
    expect(view.field.style.height).toBe('96px');
    Object.defineProperty(view.field, 'scrollHeight', { configurable: true, get: () => 400 });
    await view.type('many\nmany\nmany');
    expect(view.field.style.height).toBe('400px');
  });

  it('is disabled only when the application disables the composer', async () => {
    const view = await composer();
    view.page.disabled.set(true);
    await view.settle();
    expect(view.field.disabled).toBe(true);
    expect(view.button().getAttribute('aria-disabled')).toBe('true');
    view.page.disabled.set(false);
    await view.settle();
    expect(view.field.disabled).toBe(false);
  });

  it('says in words the keys and what the answers are, and ties the keys to the field', async () => {
    const view = await composer();
    const help = view.root.querySelector<HTMLElement>('.keanu-agent-composer-help')!;
    expect(help.textContent).toContain('Enter sends');
    expect(view.root.querySelector('.keanu-agent-composer-disclosure')?.textContent).toContain('Answers are generated by AI and can be wrong.');
    expect(view.field.getAttribute('aria-describedby')!.split(' ')).toContain(help.id);
  });

  it('refuses a message that is too long, says why and keeps it', async () => {
    const view = await composer();
    view.page.maxLength.set(10);
    await view.settle();
    await view.type('This is far too long');
    await view.key({ key: 'Enter' });
    expect(view.error()?.textContent).toContain('The message is longer than 10 characters.');
    expect(view.field.value).toBe('This is far too long');
    expect(view.said()).toEqual([]);
    await view.type('short');
    expect(view.error()).toBeNull();
    await view.key({ key: 'Enter' });
    expect(view.said()).toEqual(['short']);
  });

  it('tells a person who presses send on an empty field to write first, and clears that on the next key', async () => {
    const view = await composer();
    expect(view.button().getAttribute('aria-disabled')).toBe('true');
    view.button().click();
    await view.settle();
    expect(view.error()?.textContent).toContain('Write a message to send it.');
    expect(view.said()).toEqual([]);
    await view.type('Now');
    expect(view.error()).toBeNull();
    expect(view.button().getAttribute('aria-disabled')).toBeNull();
  });

  it('keeps the draft when the controller refuses, and says the message was not sent', async () => {
    const controller = holding(conversation([]));
    vi.spyOn(controller, 'send').mockRejectedValue(new AgentCoreError('rejected', 'refused'));
    const view = await composer(controller);
    await view.type('Please keep me');
    await view.key({ key: 'Enter' });
    await view.settle();
    expect(view.field.value).toBe('Please keep me');
    expect(view.error()?.textContent).toContain('The message was not sent. Your text is still here.');
    expect(view.page.sent).toEqual([]);
  });

  it('sends with the send button and with the form, as a click would', async () => {
    const view = await composer();
    await view.type('By button');
    view.button().click();
    await view.settle();
    expect(view.said()).toEqual(['By button']);
  });
});

describe('KeanuAgentComposer: a coarse pointer', () => {
  it('makes Enter a new line: the key is not cancelled, nothing is sent, and the button sends', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse'), media: query, addEventListener() {}, removeEventListener() {} }));
    const view = await composer();
    await view.type('On a phone');
    const event = await view.key({ key: 'Enter' });
    expect(event.defaultPrevented).toBe(false);
    expect(view.said()).toEqual([]);
    // The line that says Enter sends would be wrong here.
    expect(view.root.querySelector('.keanu-agent-composer-help')).toBeNull();
    view.button().click();
    await view.settle();
    expect(view.said()).toEqual(['On a phone']);
  });
});

describe('KeanuAgentComposer: the one button', () => {
  it('is one element that is send while idle and stop while a run is going, and goes back', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    const button = view.button();
    expect(view.root.querySelectorAll('.keanu-agent-composer-send')).toHaveLength(1);
    expect(nameOf(button)).toBe('Send');
    expect(button.getAttribute('type')).toBe('submit');
    expect(button.querySelector('svg')?.getAttribute('data-icon')).toBe('arrow-forward');

    await view.type('Question');
    await view.key({ key: 'Enter' });
    expect(view.element.getAttribute('data-keanu-status')).toBe('submitted');
    expect(view.element.getAttribute('aria-busy')).toBe('true');
    expect(view.button()).toBe(button);
    expect(nameOf(button)).toBe('Stop');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.querySelector('svg')?.getAttribute('data-icon')).toBe('stop');
    expect(button.classList.contains('keanu-button-primary')).toBe(false);

    for (let step = 0; step < 100 && view.controller.getSnapshot().run.status !== 'idle'; step++) await playback.clock.advance(1);
    await view.settle();
    expect(view.element.getAttribute('data-keanu-status')).toBe('idle');
    expect(view.element.getAttribute('aria-busy')).toBeNull();
    expect(view.root.querySelectorAll('.keanu-agent-composer-send')).toHaveLength(1);
    expect(view.button()).toBe(button);
    expect(nameOf(button)).toBe('Send');
  });

  it('is never disabled by a run', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    playback.start();
    await view.settle();
    expect(view.button().disabled).toBe(false);
    expect(view.button().getAttribute('aria-disabled')).toBeNull();
  });

  it('says it is stopping once stop was pressed, until the run is over', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    playback.start();
    await view.settle();
    view.button().click();
    await view.settle();
    expect(nameOf(view.button())).toBe('Stopping…');
    // A second press while it stops asks for nothing more.
    const stop = vi.spyOn(view.controller, 'stop');
    view.button().click();
    expect(stop).not.toHaveBeenCalled();
  });

  it('is send while the run waits for a decision, and the message is then refused with its reason', async () => {
    const playback = play(recording('approval-single'));
    const view = await composer(playback);
    playback.start();
    for (let step = 0; step < 100 && view.controller.getSnapshot().run.status !== 'awaiting-input'; step++) await playback.clock.advance(1);
    await view.settle();
    expect(view.element.getAttribute('data-keanu-status')).toBe('awaiting-input');
    expect(nameOf(view.button())).toBe('Send');
    await view.type('Meanwhile');
    await view.key({ key: 'Enter' });
    expect(view.field.value).toBe('Meanwhile');
    expect(view.error()).not.toBeNull();
  });

  it('shows its words as a name and a tooltip, the icon alone, by default; the words when asked', async () => {
    const view = await composer();
    expect(view.element.getAttribute('data-icons')).toBe('only');
    expect(view.button().classList.contains('keanu-button-icon-only')).toBe(true);
    expect(view.button().querySelector('.keanu-visually-hidden')?.textContent).toBe('Send');
    view.page.icons.set('none');
    await view.settle();
    expect(view.element.getAttribute('data-icons')).toBe('none');
    expect(view.button().querySelector('svg')).toBeNull();
    expect(view.button().querySelector('.keanu-visually-hidden')).toBeNull();
    view.page.icons.set('leading');
    await view.settle();
    expect(view.button().querySelector('svg')).not.toBeNull();
  });
});

describe('KeanuAgentComposer: focus and the live regions', () => {
  it('keeps the focus in the field across a whole recorded run, and when send turns into stop', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    await view.type('Question');
    expect(document.activeElement).toBe(view.field);
    await view.key({ key: 'Enter' });
    expect(nameOf(view.button())).toBe('Stop');
    expect(document.activeElement).toBe(view.field);
    let frames = 0;
    for (; frames < 100 && view.controller.getSnapshot().run.status !== 'idle'; frames++) {
      await playback.clock.advance(1);
      await view.settle();
      expect(document.activeElement, `frame ${frames}`).toBe(view.field);
    }
    expect(frames).toBeGreaterThan(2);
    expect(document.activeElement).toBe(view.field);
  });

  it('does not take the focus from another control when a run arrives', async () => {
    const playback = play(recording('plain-text'));
    const view = await composer(playback);
    const elsewhere = view.root.querySelector<HTMLElement>('#elsewhere')!;
    elsewhere.focus();
    playback.start();
    await playback.finish(() => view.settle());
    expect(document.activeElement).toBe(elsewhere);
  });

  it('has no live region of its own on the field, and the error is the only one it adds', async () => {
    const view = await composer();
    expect(liveRegions(view.field)).toEqual([]);
    expect(liveRegions(view.button())).toEqual([]);
    await view.type('   ');
    view.button().click();
    await view.settle();
    expect(liveRegions(view.element)).toEqual([view.error()]);
  });
});

describe('KeanuAgentComposer: the slots and outputs', () => {
  it('draws what the application projects among its tools', async () => {
    const view = await composer();
    const tools = view.root.querySelector('.keanu-agent-composer-tools')!;
    expect(tools.contains(view.root.querySelector('#model'))).toBe(true);
    expect(view.root.querySelector('.keanu-agent-composer-toolbar')?.contains(tools)).toBe(true);
  });

  it('draws the attach button only when told it can attach, and says so through `attach`', async () => {
    const view = await composer();
    expect(view.root.querySelector('.keanu-agent-composer-attach')).toBeNull();
    view.page.attachable.set(true);
    await view.settle();
    const attach = view.root.querySelector<HTMLButtonElement>('.keanu-agent-composer-attach')!;
    expect(nameOf(attach)).toBe('Attach files');
    expect(attach.querySelector('svg')?.getAttribute('data-icon')).toBe('attachment');
    attach.click();
    expect(view.page.attached).toBe(1);
  });

  it('is a form that holds the grid, inside the root the thread places', async () => {
    const view = await composer();
    const form = view.element.querySelector('form.keanu-agent-composer-form')!;
    expect(view.element.classList.contains('keanu-agent-composer')).toBe(true);
    expect(form.matches('.keanu-card[data-surface="glass"]')).toBe(true);
    expect(view.button().matches('.keanu-button.keanu-button-primary')).toBe(true);
    expect(form.contains(view.field)).toBe(true);
    expect(form.contains(view.button())).toBe(true);
  });
});

function field(view: { field: HTMLTextAreaElement }): HTMLTextAreaElement {
  return view.field;
}
