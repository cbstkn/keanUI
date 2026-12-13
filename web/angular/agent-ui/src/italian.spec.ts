// The composer and its companions in Italian, with the catalogue of @keanui/agent-css loaded as an application loads it
// (loadTranslations) before any component renders. A file of its own: a rendered template keeps the words it was
// first rendered with.
import { Component, LOCALE_ID } from '@angular/core';
import { clearTranslations, loadTranslations } from '@angular/localize';
import { AgentCoreError, type AttachmentAdapter, type Message } from '@keanui/agent-core';
import { AGENT_CATALOGUES } from '@keanui/agent-css';
import uiCatalogue from '@keanui/ui/i18n/messages.it.json';

import { KeanuAgentActions } from './actions/actions';
import { KeanuAgentActivity } from './activity/activity';
import { provideAgentAttachments } from './attachments/service';
import { KeanuAgentComposer } from './composer/composer';
import type { AgentLabelId } from './labels';
import { KeanuAgentMessages } from './messages/messages';
import { KeanuAgentReasoning } from './reasoning/reasoning';
import { KeanuAgentSuggestions } from './suggestions/suggestions';
import { play, recording } from './testing/recordings';
import { render, text } from './testing/render';
import { KeanuAgentThread } from './thread/thread';

const catalogue = AGENT_CATALOGUES.it.translations;
/** The Italian text of a message, its placeholders filled in. */
function italian(id: AgentLabelId, values: Record<string, string> = {}): string {
  return catalogue[id].replace(/\{\$(\w+)\}/g, (_: string, name: string) => values[name] ?? '');
}

let warnings: ReturnType<typeof vi.spyOn>;
// An application loads both catalogues: the texts of the components of @keanui/ui that these draw are in the other.
beforeAll(() => loadTranslations({ ...uiCatalogue.translations, ...catalogue }));
afterAll(() => clearTranslations());
// $localize warns, and falls back to the English source, for a message it cannot translate.
beforeEach(() => (warnings = vi.spyOn(console, 'warn')));
afterEach(() => expect(warnings).not.toHaveBeenCalled());

const adapter: AttachmentAdapter<File> = {
  upload: () => Promise.reject(new AgentCoreError('attachment_failed', 'type_not_allowed')),
};
const answer: Message = { id: 'a1', role: 'assistant', parentId: null, parts: [text('t1', 'An answer.')], end: 'complete' };

@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages, KeanuAgentActivity, KeanuAgentComposer, KeanuAgentSuggestions, KeanuAgentActions, KeanuAgentReasoning],
  template: `
    <keanu-agent-thread>
      <keanu-agent-messages />
      <keanu-agent-suggestions [items]="['Question one']" />
      <keanu-agent-activity />
      <keanu-agent-actions [message]="answer" />
      <keanu-agent-reasoning [part]="thinking" />
      <keanu-agent-reasoning [part]="thought" />
      <keanu-agent-composer attachable />
    </keanu-agent-thread>
  `,
})
class Page {
  readonly answer = answer;
  readonly thinking = { type: 'reasoning' as const, id: 'r1', text: 'x', streaming: true };
  readonly thought = { type: 'reasoning' as const, id: 'r2', text: 'x', streaming: false, startedAt: 1000, endedAt: 5000 };
}

const read = (root: Element, selector: string): string | undefined => root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();


describe('the composer and its companions in Italian', () => {
  it('speaks Italian with the Italian catalogue', async () => {
    const playback = play(recording('plain-text'));
    const shown = await render(Page, [{ provide: LOCALE_ID, useValue: 'it' }, ...playback.providers, provideAgentAttachments(() => adapter)]);
    const root = shown.root;
    const field = root.querySelector<HTMLTextAreaElement>('textarea')!;

    expect(read(root, 'label')).toBe(italian('keanu.agentComposer.label'));
    expect(field.getAttribute('placeholder')).toBe(italian('keanu.agentComposer.placeholder'));
    expect(read(root, '.keanu-agent-composer-help')).toBe(italian('keanu.agentComposer.help'));
    expect(read(root, '.keanu-agent-composer-disclosure')).toBe(italian('keanu.agentComposer.disclosure'));
    expect(read(root, '.keanu-agent-composer-send')).toBe(italian('keanu.agentComposer.send'));
    expect(read(root, '.keanu-agent-composer-attach')).toBe(italian('keanu.agentComposer.attach'));
    expect(root.querySelector('keanu-agent-thread > keanu-agent-suggestions')!.getAttribute('aria-label')).toBe(italian('keanu.agentSuggestions.label'));
    expect(read(root, 'keanu-agent-actions button')).toBe(italian('keanu.agentActions.copy'));
    expect(root.querySelector('keanu-agent-attachments')!.getAttribute('aria-label')).toBe(italian('keanu.agentAttachments.list'));
    const [thinking, thought] = [...root.querySelectorAll('.keanu-agent-reasoning-summary')];
    expect(thinking?.textContent?.trim()).toBe(italian('keanu.agentReasoning.thinking'));
    expect(thought?.textContent?.trim()).toBe(italian('keanu.agentReasoning.thought', { SECONDS: '4' }));

    // Empty: the refusal, then a running state, then a failed file.
    root.querySelector<HTMLButtonElement>('.keanu-agent-composer-send')!.click();
    await shown.settle();
    expect(read(root, '.keanu-agent-composer-error')).toBe(italian('keanu.agentComposer.empty'));

    field.value = 'Ciao';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await shown.settle();
    expect(read(root, '.keanu-agent-composer-send')).toBe(italian('keanu.agentComposer.stop'));
    expect(read(root, '.keanu-agent-activity-label')).toBe(italian('keanu.agentActivity.connecting'));
    field.value = 'Ancora';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await shown.settle();
    expect(read(root, '.keanu-agent-composer-error')).toBe(italian('keanu.agentComposer.busy'));

    const input = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'a.exe', { type: 'application/x-msdownload' })] });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    for (let step = 0; step < 4; step++) await Promise.resolve();
    await shown.settle();
    expect(read(root, '.keanu-agent-attachments-error')).toBe(italian('keanu.agentAttachments.wrongType', { NAME: 'a.exe' }));
    expect(read(root, '.keanu-agent-attachments-remove')).toBe(italian('keanu.agentAttachments.remove', { NAME: 'a.exe' }));
  });
});
