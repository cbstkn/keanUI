import { CATALOGUES } from '@keanui/ui-core';
import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Assistant, type AssistantMessage } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const messages: readonly AssistantMessage[] = [
  { id: 'q', role: 'user', text: 'Open orders?' },
  {
    id: 'a', role: 'assistant', text: 'One open order. <b>Details</b>',
    tools: [{ label: 'Checked orders', status: 'done', detail: '1 result' }],
    sources: [{ id: 'ref', label: 'Order 42' }],
    approval: { id: 'remind', label: 'Send a reminder?', detail: 'Order 42' },
  },
];

describe('Assistant', () => {
  it('uses shared surfaces and controls for decisions, references and follow-ups', () => {
    const { container: root } = renderWithUi(<Assistant messages={messages} suggestions={['Show all orders']} onAction={vi.fn()} onSend={vi.fn()} />, { locale: 'en' });
    expect(root.querySelector('.keanu-assistant-log.keanu-card[data-surface=glass][role=log]')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-steps summary .keanu-status-chip[data-tone=positive]')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-composer.keanu-card[data-surface=glass][data-padding=none] textarea.keanu-textarea')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-approval.keanu-card[data-surface=raised][data-padding=standard] .keanu-button-primary [data-icon=check-circle]')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-source.keanu-button-host.keanu-button-plain [data-reference]')?.textContent).toBe('1');
    expect(root.querySelector('.keanu-assistant-suggestions .keanu-button-plain [data-icon=arrow-forward]')).not.toBeNull();
    expect(root.querySelector('summary [data-icon=check-circle]')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-composer button [data-icon=arrow-forward]')).not.toBeNull();
    expect(root.querySelector('.keanu-assistant-commands .keanu-icon-button[data-action=retry]')).not.toBeNull();
  });

  it('names indeterminate activity and links each citation to its own excerpt card', () => {
    const thread = ['first', 'second'].map(id => ({
      id, role: 'assistant' as const, text: 'Ready', sources: [{ id: 's', label: 'Schedule', detail: 'Friday' }],
    }));
    const { container: root } = renderWithUi(<Assistant messages={thread} busy statusText="Reading" onSend={vi.fn()} />);
    expect(root.querySelector('.keanu-assistant-activity .keanu-progress label')?.textContent).toContain('Reading');
    expect(root.querySelector('.keanu-progress progress:not([value])')).not.toBeNull();
    const cards = [...root.querySelectorAll<HTMLElement>('.keanu-assistant-source-detail.keanu-card[role=note]')];
    const references = [...root.querySelectorAll('.keanu-assistant-source')];
    expect(cards).toHaveLength(2);
    expect(cards[0]!.id).not.toEqual(cards[1]!.id);
    references.forEach((button, index) => {
      expect(button.getAttribute('aria-controls')).toBe(cards[index]!.id);
      expect(cards[index]!.hidden).toBe(true);
    });
  });

  it('announces unfinished and failed steps before expanding the details', () => {
    const running = { label: 'Checking orders', status: 'running' } as const;
    const failed = { label: 'Checking payments', status: 'failed' } as const;
    const thread = [
      { id: 'a', role: 'assistant', text: '', tools: [{ label: 'Ready', status: 'done' }, running] },
      { id: 'b', role: 'assistant', text: '', tools: [running, failed] },
    ] as const;
    const { container: root } = renderWithUi(<Assistant messages={thread} onSend={vi.fn()} />, { locale: 'en' });
    expect(root.querySelector('summary .keanu-status-chip[data-tone=info]')).not.toBeNull();
    expect(root.querySelector('summary .keanu-status-chip[data-tone=critical]')).not.toBeNull();
    expect(root.querySelector('summary [data-icon=time]')?.getAttribute('aria-label')).toBe('In progress');
    expect(root.querySelector('summary [data-icon=error]')?.getAttribute('aria-label')).toBe('Failed');
  });

  it('disables unhandled actions and removes the send shortcut while busy', () => {
    const ui = renderWithUi(<Assistant messages={messages} busy onSend={vi.fn()} />, { locale: 'en' });
    for (const name of [/Order 42/, 'Approve', 'Reject', 'Stop']) {
      expect(ui.getByRole('button', { name }).hasAttribute('disabled')).toBe(true);
    }
    expect(ui.getByRole('button', { name: 'Stop' }).querySelector('[data-icon=stop]')).not.toBeNull();
    expect(ui.getByRole('textbox').getAttribute('aria-describedby')).toBeNull();
  });

  it('presents the supplied thread as text and leaves sources and decisions to the application', () => {
    const onSource = vi.fn();
    const onDecision = vi.fn();
    const ui = renderWithUi(<Assistant messages={messages} onSend={vi.fn()} onSource={onSource} onDecision={onDecision} />, { locale: 'en' });
    const log = ui.getByRole('log', { name: 'Conversation' });
    expect(log.closest('keanu-assistant')?.getAttribute('data-layout')).toBe('chat');
    expect(log.textContent).toContain('<b>Details</b>');
    expect(log.textContent).toContain('Completed');
    expect(log.textContent).toContain('1 result');
    fireEvent.click(ui.getByRole('button', { name: /Order 42/ }));
    expect(onSource).toHaveBeenCalledWith({ id: 'ref', label: 'Order 42' });
    fireEvent.click(ui.getByRole('button', { name: 'Approve' }));
    fireEvent.click(ui.getByRole('button', { name: 'Reject' }));
    expect(onDecision.mock.calls).toEqual([[{ id: 'remind', approved: true }], [{ id: 'remind', approved: false }]]);
  });

  it('keeps the draft through layout changes and streaming, then sends it exactly once', () => {
    const onSend = vi.fn();
    const onStop = vi.fn();
    const ui = renderWithUi(<Assistant layout="inline" messages={[]} onSend={onSend} />, { locale: 'it-IT' });
    const labels = CATALOGUES.it.translations;
    const field = ui.getByRole('textbox', { name: labels['keanu.assistant.message'] }) as HTMLTextAreaElement;
    const enter = (extra = {}) => fireEvent.keyDown(field, { key: 'Enter', ...extra });
    fireEvent.change(field, { target: { value: '  ' } });
    enter();
    expect(ui.getByRole('button', { name: labels['keanu.assistant.send'] }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(field, { target: { value: '  one\nquestion  ' } });
    expect(enter({ shiftKey: true })).toBe(true);
    expect(enter({ isComposing: true })).toBe(true);
    ui.rerender(<Assistant layout="workbench" messages={messages} busy onSend={onSend} onStop={onStop} />);
    expect(field.closest('keanu-assistant')?.getAttribute('data-layout')).toBe('workbench');
    enter();
    fireEvent.click(ui.getByRole('button', { name: labels['keanu.assistant.stop'] }));
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onSend).not.toHaveBeenCalled();
    ui.rerender(<Assistant messages={messages} onSend={onSend} />);
    expect(enter()).toBe(false);
    expect(onSend.mock.calls).toEqual([['one\nquestion']]);
    expect(field.value).toBe('');
    fireEvent.change(field, { target: { value: ' again ' } });
    fireEvent.click(ui.getByRole('button', { name: labels['keanu.assistant.send'] }));
    expect(onSend).toHaveBeenLastCalledWith('again');
    expect(document.activeElement).toBe(field);
  });
});

describe('Assistant conversation controls', () => {
  it('edits a question in place, cancels with Escape and keeps the separate draft', () => {
    const onAction = vi.fn();
    const ui = renderWithUi(<Assistant messages={messages} onSend={vi.fn()} onAction={onAction} />, { locale: 'en' });
    const button = (name: string) => ui.getByRole('button', { name });
    const draft = ui.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(draft, { target: { value: 'later' } });
    fireEvent.click(button('Edit'));
    const editor = ui.getByRole('textbox', { name: 'Edit message' }) as HTMLTextAreaElement;
    expect(editor.value).toBe('Open orders?');
    expect(document.activeElement).toBe(editor);
    fireEvent.change(editor, { target: { value: '  ' } });
    expect(button('Save').hasAttribute('disabled')).toBe(true);
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(document.activeElement).toBe(button('Edit'));
    expect(onAction).not.toHaveBeenCalled();
    fireEvent.click(button('Edit'));
    fireEvent.change(ui.getByRole('textbox', { name: 'Edit message' }), { target: { value: '  Closed orders?  ' } });
    fireEvent.click(button('Save'));
    expect(onAction.mock.calls).toEqual([[{ id: 'q', type: 'edit', text: 'Closed orders?' }]]);
    expect(draft.value).toBe('later');
  });

  it('offers copy, host commands and the selected branch and vote without mutating messages', () => {
    const onAction = vi.fn();
    const message = { ...messages[1]!, branch: { position: 1, total: 3 }, feedback: 'up' as const };
    const ui = renderWithUi(<Assistant messages={[message]} onSend={vi.fn()} onAction={onAction} />, { locale: 'en' });
    const button = (name: string) => ui.getByRole('button', { name });
    expect(button('Copy').closest('keanu-copy-feedback')).toBeTruthy();
    expect(button('Previous branch').hasAttribute('disabled')).toBe(true);
    expect(button('Helpful').getAttribute('aria-pressed')).toBe('true');
    for (const name of ['Retry', 'Fork', 'Next branch', 'Helpful', 'Not helpful']) fireEvent.click(button(name));
    expect(onAction.mock.calls).toEqual([
      [{ id: 'a', type: 'retry' }], [{ id: 'a', type: 'fork' }], [{ id: 'a', type: 'next' }],
      [{ id: 'a', type: 'feedback', value: null }], [{ id: 'a', type: 'feedback', value: 'down' }],
    ]);
    ui.rerender(<Assistant messages={[{ ...message, branch: { position: 3, total: 3 } }]} onSend={vi.fn()} onAction={onAction} />);
    expect(button('Next branch').hasAttribute('disabled')).toBe(true);
    fireEvent.click(button('Previous branch'));
    expect(onAction).toHaveBeenLastCalledWith({ id: 'a', type: 'previous' });
    ui.rerender(<Assistant messages={[message]} busy onSend={vi.fn()} onAction={onAction} />);
    expect(button('Retry').hasAttribute('disabled')).toBe(true);
  });

  it('keeps the launcher and draft, offers prompts and expands only the requested source', () => {
    const onSend = vi.fn();
    const onSource = vi.fn();
    const ui = renderWithUi(<Assistant layout="floating" messages={[]} suggestions={['Start']} onSend={onSend} />, { locale: 'en' });
    const toggle = ui.container.querySelector('.keanu-assistant-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    fireEvent.click(ui.getByRole('button', { name: 'Start' }));
    expect(onSend).toHaveBeenCalledWith('Start');
    fireEvent.change(ui.getByRole('textbox'), { target: { value: 'Draft' } });
    fireEvent.click(toggle);
    expect(ui.queryByRole('textbox')).toBeNull();
    fireEvent.click(toggle);
    expect((ui.getByRole('textbox') as HTMLTextAreaElement).value).toBe('Draft');
    const source = { id: 'total', label: 'Order 42', detail: '1 unit' };
    ui.rerender(<Assistant layout="sidecar" messages={[{ ...messages[1]!, sources: [source], summary: 'Reviewed orders' }]} suggestions={['Explain']} onSource={onSource} onSend={onSend} />);
    const summary = ui.getByText('Reviewed orders');
    expect(summary.closest('details')?.open).toBe(false);
    fireEvent.click(summary);
    expect(summary.closest('details')?.open).toBe(true);
    const trigger = ui.getByRole('button', { name: /Order 42/ });
    fireEvent.click(trigger);
    expect(onSource).toHaveBeenCalledWith(source);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(ui.getByText('1 unit').hidden).toBe(false);
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(ui.getByRole('button', { name: 'Explain' }));
    expect(onSend).toHaveBeenLastCalledWith('Explain');
  });
});

it('shows a public summary without an empty disclosure, and excerpts without an external source handler', () => {
  const ui = renderWithUi(<Assistant messages={[{
    id: 'm', role: 'assistant', text: 'Ready', summary: 'Reviewed orders',
    sources: [{ id: 's', label: 'Schedule', detail: 'Friday' }],
  }]} onSend={vi.fn()} />);
  expect(ui.getByText('Reviewed orders').closest('details')).toBeNull();
  fireEvent.click(ui.getByRole('button', { name: /Schedule/ }));
  expect(ui.getByText('Friday').hidden).toBe(false);
});

it('allows attachment-only sends after validation and keeps drafts while sending is blocked', () => {
  const onSend = vi.fn();
  const ui = renderWithUi(<Assistant sendDisabled statusText="Uploading" messages={[]} onSend={onSend}>Files</Assistant>);
  const field = ui.getByRole('textbox') as HTMLTextAreaElement;
  expect(ui.getByText('Uploading')).toBeTruthy();
  expect(ui.getByText('Files')).toBeTruthy();
  fireEvent.change(field, { target: { value: 'later' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(onSend).not.toHaveBeenCalled();
  expect(field.value).toBe('later');
  fireEvent.change(field, { target: { value: '' } });
  ui.rerender(<Assistant hasAttachments messages={[]} onSend={onSend} />);
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(onSend.mock.calls).toEqual([['']]);
});
