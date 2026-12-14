import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { emptyThread, fakeTransport, type Thread } from '@keanui/agent-core';

import { injectAgentThread, KEANU_AGENT_FRAME, KeanuAgentAssistant, provideAssistant } from './public-api';
import { KEANU_AGENT_ATTACHMENTS } from './attachments/service';
import { answer, recording } from './testing/recordings';
import { conversation, render, text } from './testing/render';

const draw = { provide: KEANU_AGENT_FRAME, useValue: (frame: () => void) => frame() };
const initial = conversation([
  { id: 'q', role: 'user', parts: [text('q', 'Hello')] },
  { id: 'a', role: 'assistant', end: 'complete', parts: [text('a', 'Hi'), { type: 'reasoning', id: 'r', text: 'Not for display', streaming: false }] },
]);

describe('provideAssistant', () => {
  it('creates a scoped provider over the application endpoint, with the full composer and source panel', async () => {
    @Component({
      imports: [KeanuAgentAssistant],
      providers: [provideAssistant({ threadId: 'room 1', endpoint: '/api/', retry: { attempts: 0, delayMs: 0 } })],
      template: '<div kAgentAssistant layout="flow"></div>',
    })
    class Page { readonly agent = injectAgentThread(); }
    const { fixture, root } = await render(Page, [draw]);
    expect(root.querySelector('keanu-agent-thread')?.getAttribute('data-layout')).toBe('flow');
    expect(root.querySelector('keanu-agent-sources')).not.toBeNull();
    expect(root.querySelector('textarea')).not.toBeNull();
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 403 }));
    try {
      await fixture.componentInstance.agent.send({ text: 'Hi' });
      expect(fetch).toHaveBeenCalledWith('/api/agent/threads/room%201/runs', expect.objectContaining({ method: 'POST' }));
      expect(fixture.componentInstance.agent.status()).toBe('error');
    } finally { fetch.mockRestore(); }
  });

  it('shows an attachment picker only with an adapter, plays a real stream and ends subscriptions on destroy', async () => {
    const snapshots: Thread[] = [];
    const transport = fakeTransport(answer('Ready'));
    const ids = ['r1', 'u1'];
    @Component({
      imports: [KeanuAgentAssistant],
      providers: [provideAssistant({
        threadId: 't1', transport, idGenerator: () => ids.shift()!,
        attachments: { upload: async () => ({ type: 'file', value: 'sample' }) },
        onHistory: (thread) => snapshots.push(thread),
      })],
      template: '<keanu-agent-assistant />',
    })
    class Page { readonly agent = injectAgentThread(); }
    const { fixture, root, settle } = await render(Page, [draw]);
    expect(root.querySelector('input[type=file]')).not.toBeNull();
    const agent = fixture.componentInstance.agent;
    await agent.send({ text: 'Tell me more.' });
    await settle();
    expect(root.textContent).toContain('Ready');
    expect(snapshots.at(-1)).toBe(agent.thread());
    const disposed = vi.spyOn(agent.controller, 'dispose');
    fixture.destroy();
    expect(disposed).toHaveBeenCalledOnce();
  });

  it('always draws open decisions and prevents taking an alternate path during an interrupt', async () => {
    const transport = fakeTransport(recording('approval-single'));
    const { root, settle } = await render(KeanuAgentAssistant, [draw, provideAssistant({ threadId: 't1', transport, branching: true })]);
    const agent = TestBed.runInInjectionContext(injectAgentThread);
    await agent.send({ text: 'Request' });
    await settle();
    expect(root.querySelector('keanu-agent-approval')).not.toBeNull();
    expect(root.querySelector('[data-action="fork"]:enabled')).toBeNull();
    expect(transport.calls).toHaveLength(1);
  });

  it('forks, navigates back, edits and submits the edited turn without mutating the original', async () => {
    const transport = fakeTransport([]);
    const { root, settle } = await render(KeanuAgentAssistant, [draw, provideAssistant({
      threadId: 't1', transport, initial, branching: true, retry: { attempts: 0, delayMs: 0 },
    })]);
    const agent = TestBed.runInInjectionContext(injectAgentThread);
    expect(root.textContent).not.toContain('Not for display');
    expect(root.querySelector('input[type=file]')).toBeNull();
    const press = async (name: string) => {
      root.querySelector<HTMLButtonElement>('[data-action="' + name + '"]')!.click();
      await settle();
    };
    await press('fork');
    expect(agent.thread().id).not.toBe('t1');
    expect(root.textContent).not.toContain('Hi');
    await press('previous');
    expect(agent.thread()).toBe(initial);
    await press('next');
    await press('previous');
    await press('edit');
    const field = root.querySelector<HTMLTextAreaElement>('.keanu-assistant-editor textarea')!;
    expect(field.classList.contains('keanu-textarea')).toBe(true);
    expect(document.activeElement).toBe(field);
    field.value = 'Changed';
    field.dispatchEvent(new Event('input'));
    await settle();
    await press('save');
    expect(transport.calls).toMatchObject([{ method: 'run', input: { messages: [{ role: 'user', content: 'Changed' }] } }]);
    expect(root.textContent).toContain('Changed');
    expect(initial.messages['q']?.parts[0]).toMatchObject({ text: 'Hello' });
  });

  it('keeps unsent files on their own branch and tracks votes within one conversation', async () => {
    const onFeedback = vi.fn();
    const { root, settle } = await render(KeanuAgentAssistant, [draw, provideAssistant({
      threadId: 't1', transport: fakeTransport([]), initial, branching: true, onFeedback,
      attachments: { upload: async () => ({ type: 'file', value: 'sample' }) },
    })]);
    const agent = TestBed.runInInjectionContext(injectAgentThread);
    expect(root.querySelector('.keanu-assistant-commands .keanu-icon-button[data-action="fork"]')).not.toBeNull();
    const feedback = root.querySelector<HTMLButtonElement>('[data-action="up"]')!;
    feedback.click();
    await settle();
    expect(onFeedback).toHaveBeenCalledWith('a', 'up', 't1');
    expect(feedback.getAttribute('aria-pressed')).toBe('true');
    feedback.click();
    expect(onFeedback).toHaveBeenCalledWith('a', null, 't1');
    const files = TestBed.inject(KEANU_AGENT_ATTACHMENTS);
    files.add([new File(['test'], 'sample.txt')]);
    await settle();
    expect(root.querySelector('[data-action="fork"]:enabled')).toBeNull();
    expect(agent.branches?.act({ id: 'a', type: 'fork' })).toBe(false);
    expect(agent.thread()).toBe(initial);
    files.clear();
    await settle();
    expect(root.querySelector('[data-action="fork"]:enabled')).not.toBeNull();
  });

  it('rejects restoring a snapshot from a different thread', () => {
    expect(() => provideAssistant({ threadId: 't1', initial: emptyThread('other'), endpoint: '/api' })).toThrow();
  });
});
