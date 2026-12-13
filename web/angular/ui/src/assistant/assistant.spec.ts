import { TestBed } from '@angular/core/testing';

import { KeanuAssistant } from './assistant';

function render(bind?: (assistant: KeanuAssistant) => void) {
  const fixture = TestBed.createComponent(KeanuAssistant);
  bind?.(fixture.componentInstance);
  fixture.componentRef.setInput('messages', [
    { id: 'q', role: 'user', text: 'Open orders?' },
    {
      id: 'a', role: 'assistant', text: 'One open order. <b>Details</b>',
      tools: [{ label: 'Checked orders', status: 'done', detail: '1 result' }],
      sources: [{ id: 'ref', label: 'Order 42' }],
      approval: { id: 'remind', label: 'Send a reminder?', detail: 'Order 42' },
    },
  ]);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = (text: string) => [...root.querySelectorAll('button')].find((item) => item.textContent?.includes(text))!;
  return { fixture, root, button, assistant: fixture.componentInstance };
}

describe('KeanuAssistant', () => {
  it('uses shared surfaces and controls for decisions, references and follow-ups', () => {
    const { fixture, root } = render((assistant) => assistant.action.subscribe());
    fixture.componentRef.setInput('suggestions', ['Show all orders']);
    fixture.detectChanges();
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
    const { fixture, root } = render();
    fixture.componentRef.setInput('messages', thread);
    fixture.componentRef.setInput('busy', true);
    fixture.componentRef.setInput('statusText', 'Reading');
    fixture.detectChanges();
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
    const { fixture, root } = render();
    fixture.componentRef.setInput('messages', thread);
    fixture.detectChanges();
    expect(root.querySelector('summary .keanu-status-chip[data-tone=info]')).not.toBeNull();
    expect(root.querySelector('summary .keanu-status-chip[data-tone=critical]')).not.toBeNull();
    expect(root.querySelector('summary [data-icon=time]')?.getAttribute('aria-label')).toBe('In progress');
    expect(root.querySelector('summary [data-icon=error]')?.getAttribute('aria-label')).toBe('Failed');
  });

  it('disables unhandled actions and removes the send shortcut while busy', () => {
    const { fixture, root, button } = render();
    expect(button('Order 42').disabled).toBe(true);
    expect(button('Reject').disabled).toBe(true);
    expect(button('Approve').disabled).toBe(true);
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(button('Stop').disabled).toBe(true);
    expect(button('Stop').querySelector('[data-icon=stop]')).not.toBeNull();
    expect(root.querySelector('textarea')!.getAttribute('aria-describedby')).toBeNull();
  });

  it('presents the supplied thread as text and leaves sources and decisions to the application', () => {
    const events: unknown[] = [];
    const { root, button } = render((assistant) => {
      assistant.source.subscribe((event) => events.push(event));
      assistant.decision.subscribe((event) => events.push(event));
    });
    const log = root.querySelector('[role=log]')!;
    expect(root.getAttribute('data-layout')).toBe('chat');
    expect(log.getAttribute('aria-label')).toBe('Conversation');
    expect(log.textContent).toContain('<b>Details</b>');
    expect(log.textContent).toContain('Completed');
    expect(log.textContent).toContain('1 result');
    button('Order 42').click();
    button('Approve').click();
    button('Reject').click();
    expect(events).toEqual([{ id: 'ref', label: 'Order 42' }, { id: 'remind', approved: true }, { id: 'remind', approved: false }]);
  });

  it('keeps the draft through layout changes and streaming, then sends it exactly once', () => {
    const { fixture, assistant, root, button } = render();
    const sent: string[] = [];
    assistant.send.subscribe((text) => sent.push(text));
    let stopped = 0;
    assistant.stop.subscribe(() => stopped++);
    const field = root.querySelector('textarea')!;
    const enter = (extra = {}) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...extra }));
    const type = (text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    type('  ');
    enter();
    expect(button('Send').disabled).toBe(true);
    type('  one\nquestion  ');
    expect(enter({ shiftKey: true })).toBe(true);
    expect(enter({ isComposing: true })).toBe(true);
    fixture.componentRef.setInput('layout', 'workbench');
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    expect(root.getAttribute('data-layout')).toBe('workbench');
    enter();
    button('Stop').click();
    expect(stopped).toBe(1);
    expect(sent).toEqual([]);
    fixture.componentRef.setInput('layout', 'inline');
    fixture.componentRef.setInput('busy', false);
    fixture.detectChanges();
    expect(enter()).toBe(false);
    fixture.detectChanges();
    expect(sent).toEqual(['one\nquestion']);
    expect(field.value).toBe('');
    type(' again ');
    button('Send').click();
    expect(sent).toEqual(['one\nquestion', 'again']);
    expect(document.activeElement).toBe(field);
  });
});

describe('Assistant conversation controls', () => {
  it('edits, cancels and emits branch, retry, fork and rating commands by message id', () => {
    const events: unknown[] = [];
    const { fixture, root, button } = render((assistant) => assistant.action.subscribe((event) => events.push(event)));
    fixture.componentRef.setInput('messages', [
      { id: 'q', role: 'user', text: 'Question' },
      { id: 'a', role: 'assistant', text: 'Answer', feedback: 'down', branch: { position: 2, total: 2 } },
    ]);
    fixture.detectChanges();
    expect(root.querySelectorAll('keanu-copy-feedback button').length).toBe(2);
    button('Edit').click();
    fixture.detectChanges();
    const editor = () => root.querySelector<HTMLTextAreaElement>('.keanu-assistant-editor textarea')!;
    expect(editor().value).toBe('Question');
    expect(document.activeElement).toBe(editor());
    button('Cancel').click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(button('Edit'));
    expect(events).toEqual([]);
    button('Edit').click();
    fixture.detectChanges();
    editor().value = ' New question ';
    editor().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button('Save').click();
    fixture.detectChanges();
    expect(button('Next branch').disabled).toBe(true);
    expect(button('Not helpful').getAttribute('aria-pressed')).toBe('true');
    for (const name of ['Retry', 'Fork', 'Previous branch', 'Helpful', 'Not helpful']) button(name).click();
    expect(events).toEqual([
      { id: 'q', type: 'edit', text: 'New question' },
      { id: 'a', type: 'retry' }, { id: 'q', type: 'fork' }, { id: 'a', type: 'previous' },
      { id: 'a', type: 'feedback', value: 'up' }, { id: 'a', type: 'feedback', value: null },
    ]);
  });

  it('opens the floating assistant, shows public steps and source details and sends a suggestion', () => {
    const events: unknown[] = [];
    const { fixture, root, button } = render((assistant) => {
      assistant.send.subscribe((event) => events.push(event));
      assistant.source.subscribe((event) => events.push(event));
    });
    const reference = { id: 'ref', label: 'Order 42', detail: '1 unit' };
    fixture.componentRef.setInput('layout', 'floating');
    fixture.componentRef.setInput('suggestions', ['Explain']);
    fixture.componentRef.setInput('messages', [{
      id: 'a', role: 'assistant', text: 'Answer', summary: 'Reviewed orders',
      tools: [{ label: 'Counted', status: 'done' }], sources: [reference],
    }]);
    fixture.detectChanges();
    const toggle = root.querySelector<HTMLButtonElement>('.keanu-assistant-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('summary')?.textContent).toContain('Reviewed orders');
    button('Order 42').click();
    fixture.detectChanges();
    expect(button('Order 42').getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('.keanu-assistant-source-detail')?.textContent).toContain('1 unit');
    button('Explain').click();
    expect(events).toEqual([reference, 'Explain']);
  });
});

it('shows a public summary without an empty disclosure, and excerpts without an external source handler', () => {
  const { fixture, root, button } = render();
  fixture.componentRef.setInput('messages', [{
    id: 'm', role: 'assistant', text: 'Ready', summary: 'Reviewed orders',
    sources: [{ id: 's', label: 'Schedule', detail: 'Friday' }],
  }]);
  fixture.detectChanges();
  expect(root.querySelector('details')).toBeNull();
  expect(root.textContent).toContain('Reviewed orders');
  button('Schedule').click();
  fixture.detectChanges();
  expect(root.querySelector<HTMLElement>('.keanu-assistant-source-detail')?.hidden).toBe(false);
});

it('allows attachment-only sends after validation and keeps drafts while sending is blocked', () => {
  const sent: string[] = [];
  const { root, fixture, button } = render((instance) => instance.send.subscribe((text) => sent.push(text)));
  fixture.componentRef.setInput('sendDisabled', true);
  fixture.componentRef.setInput('statusText', 'Uploading');
  const field = root.querySelector('textarea')!;
  field.value = 'later';
  field.dispatchEvent(new Event('input'));
  fixture.detectChanges();
  field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(root.querySelector('.keanu-assistant-activity[role=status]')!.textContent).toContain('Uploading');
  expect(field.value).toBe('later');
  expect(sent).toEqual([]);
  field.value = '';
  field.dispatchEvent(new Event('input'));
  fixture.componentRef.setInput('sendDisabled', false);
  fixture.componentRef.setInput('hasAttachments', true);
  fixture.detectChanges();
  button('Send').click();
  expect(sent).toEqual(['']);
});
