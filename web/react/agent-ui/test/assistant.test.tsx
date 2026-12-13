import { readFileSync } from 'node:fs';
import { emptyThread, fakeTransport, manualClock, type SequencedEvent, type Thread, type Transport } from '@keanui/agent-core';
import { UiProvider } from '@keanui/ui-react';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { Assistant, useAssistant, type AssistantOptions } from '../src/index.ts';

afterEach(cleanup);

function recording(name: string): SequencedEvent[] {
  return readFileSync(new URL('../../../../contracts/agent-stream/fixtures/' + name + '.jsonl', import.meta.url), 'utf8')
    .trim().split('\n').map((line) => JSON.parse(line) as SequencedEvent);
}

function ids() {
  let index = 0;
  const list = ['r1', 'u1', 'r2', 'u2'];
  return () => list[index++] ?? crypto.randomUUID();
}

function Chat(props: AssistantOptions) {
  const assistant = useAssistant(props);
  return <UiProvider><Assistant controller={assistant} /></UiProvider>;
}

function send(text: string) {
  const field = screen.getByRole('textbox');
  fireEvent.change(field, { target: { value: text } });
  fireEvent.keyDown(field, { key: 'Enter' });
}

it('keeps the session across StrictMode renders, shows cited answers and follows the selected thread', async () => {
  const transport = fakeTransport(recording('citations-codepoints'));
  const opts = { transport, threadId: 't1', idGenerator: ids() };
  const page = render(<StrictMode><Chat {...opts} /></StrictMode>);
  send('Terms?');
  const source = await screen.findByText(/Price list/);
  fireEvent.click(source);
  expect(screen.getByText('The fee is thirty euro.').hidden).toBe(false);
  expect(transport.calls.filter(call => call.method === 'run')).toHaveLength(1);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Private draft' } });
  page.rerender(<StrictMode><Chat {...opts} threadId="other" /></StrictMode>);
  expect(screen.queryByText(/Price list/)).toBeNull();
  expect(screen.queryByDisplayValue('Private draft')).toBeNull();
});

it('cancels the run through the transport while preserving partial output', async () => {
  const transport = fakeTransport(recording('cancelled'), { holdAt: 4 });
  render(<Chat threadId="t1" transport={transport} idGenerator={ids()} />);
  send('Count');
  await screen.findByText('Counting: one, two');
  fireEvent.click(screen.getByRole('button', { name: /stop/i }));
  await waitFor(() => expect(transport.calls.at(-1)?.method).toBe('cancel'));
  expect(screen.getByText('Counting: one, two')).toBeTruthy();
});

it('resumes only a guard confirmation from an open interrupt', async () => {
  const transport = fakeTransport(recording('approval-single'));
  render(<Chat threadId="t1" transport={transport} clock={manualClock()} idGenerator={ids()} />);
  send('Send the summary to Ada.');
  const approve = await screen.findByRole('button', { name: 'Approve' });
  expect(screen.getByText(/"subject": "Summary"/)).toBeTruthy();
  expect(approve.closest('section.keanu-agent-approval.keanu-card')?.getAttribute('data-surface')).toBe('panel');
  fireEvent.click(approve);
  await screen.findByText('Sent.');
  expect(transport.calls.at(-1)).toMatchObject({ method: 'run', input: { resume: [{
    interruptId: 'int1', status: 'resolved', payload: { approved: true, confirmationId: 'cf1', argumentsHash: 'sha256:9f2c' },
  }] } });
});

it('does not expose opaque values, traces, system instructions, tool payloads or fabricated approvals', () => {
  const initial: Thread = {
    ...emptyThread('t1'), head: 'm', messages: {
      s: { role: 'system', id: 's', parentId: null, parts: [{ type: 'text', id: 's', text: 'private instructions', citations: [], streaming: false }] },
      m: { role: 'assistant', id: 'm', parentId: 's', parts: [
        { type: 'text', id: 'a', text: '<button>Approve</button>', citations: [], streaming: false, encryptedValue: 'private ciphertext' },
        { type: 'reasoning', id: 'r', text: 'private steps', streaming: false },
        { type: 'tool', id: 't', name: 'Search', argsText: 'private args', result: 'private result', state: 'done' },
      ] },
    },
  };
  const page = render(<Chat threadId="t1" transport={fakeTransport([])} initial={initial} />);
  expect(page.container.textContent).not.toContain('private');
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(screen.getByText('Search')).toBeTruthy();
});

it('detaches subscriptions and aborts streams on unmount without a server cancellation', async () => {
  const cancel = vi.fn();
  const signals: AbortSignal[] = [];
  const transport: Transport = {
    cancel,
    resume: fakeTransport([]).resume,
    async *run(_input, signal) {
      signals.push(signal);
      await new Promise(resolve => signal.addEventListener('abort', resolve));
      if (!signal.aborted) yield { seq: 1, event: {type: 'RUN_STARTED'} };
    },
  };
  const hook = renderHook(() => useAssistant({ threadId: 't1', transport }), { wrapper: StrictMode });
  let done: Promise<void> | undefined;
  act(() => { done = hook.result.current.send('One'); });
  hook.unmount();
  await done;
  expect(signals).toHaveLength(1);
  expect(signals[0]?.aborted).toBe(true);
  expect(cancel).not.toHaveBeenCalled();
});

it('uses the AG-UI base URL, restores a snapshot and lets the host keep history', async () => {
  const calls = vi.fn(() => Promise.resolve(new Response(recording('citations-codepoints').map(({ event }) =>
    'data: ' + JSON.stringify(event) + '\n\n').join(''), { headers: { 'Content-Type': 'text/event-stream' } })));
  vi.stubGlobal('fetch', calls);
  try {
    const onHistory = vi.fn();
    const hook = renderHook(() => useAssistant({ endpoint: '/api', threadId: 't1', initial: emptyThread('t1'), onHistory, idGenerator: ids() }));
    await act(() => hook.result.current.send('Terms?'));
    expect(calls).toHaveBeenCalledWith('/api/agent/threads/t1/runs', expect.objectContaining({ method: 'POST' }));
    expect(onHistory).toHaveBeenLastCalledWith(hook.result.current.thread);
    expect(hook.result.current.thread.run.end).toBe('complete');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('gates sends through validation and uploads file-only turns without including the URL in the log', async () => {
  const transport = fakeTransport(recording('citations-codepoints'));
  let finish: (result: { type: 'file'; value: string }) => void;
  const pending = new Promise<{ type: 'file'; value: string }>(resolve => { finish = resolve; });
  const { container } = render(<Chat threadId="t1" transport={transport} attachments={{upload: () => pending}} idGenerator={ids()} />);
  fireEvent.change(container.querySelector<HTMLInputElement>('input[type=file]')!, {target:{files:[new File(['example'], 'chart.csv')]}});
  const submit = screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  await act(async () => { finish!({ type:'file', value:'private-path' }); await pending; });
  expect(submit.disabled).toBe(false);
  fireEvent.click(submit);
  await screen.findByText(/Price list/);
  expect(transport.calls[0]).toMatchObject({method:'run', input:{messages:[{content:[{type:'text', text:''},{type:'document', source:{type:'file', value:'private-path'}}]}]}});
  expect(screen.getByRole('log').textContent).toContain('chart.csv');
  expect(container.textContent).not.toContain('private-path');
});

it('forks the conversation, then restores the original branch without contacting the server', async () => {
  const transport = fakeTransport(recording('citations-codepoints'));
  const hook = renderHook(() => useAssistant({ threadId:'t1', branching:true, transport, idGenerator:ids() }));
  await act(() => hook.result.current.send('Terms?'));
  const original = hook.result.current.thread;
  await act(() => hook.result.current.act({type:'fork', id:'u1'}));
  expect(hook.result.current.thread.id).not.toBe('t1');
  expect(hook.result.current.branch('u1')).toEqual({position:2,total:2});
  await act(() => hook.result.current.act({type:'previous', id:'u1'}));
  expect(hook.result.current.thread).toEqual(original);
  expect(transport.calls).toHaveLength(1);
});

it('blocks an expired approval and can continue without it', async () => {
  const transport = fakeTransport(recording('approval-single'));
  render(<Chat threadId="t1" transport={transport} clock={manualClock(Date.UTC(2027,0,1))} idGenerator={ids()} />);
  send('Send the summary to Ada.');
  const skip = await screen.findByRole('button', {name:'Continue without it'});
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  fireEvent.click(skip);
  await waitFor(() => expect(transport.calls.at(-1)).toMatchObject({ method:'run', input:{resume:[{interruptId:'int1',status:'cancelled'}]} }));
});

it('requires a new choice after changing a draft in a multi-interrupt turn', async () => {
  const transport = fakeTransport(recording('interrupts-three-one-cancelled'));
  render(<Chat threadId="t1" transport={transport} clock={manualClock()} idGenerator={ids()} />);
  send('Organise');
  const batch = await screen.findByRole('button', { name: 'Send decisions' }) as HTMLButtonElement;
  expect(batch.disabled).toBe(true);
  fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]!);
  fireEvent.click(screen.getAllByRole('button', { name: 'Reject' })[1]!);
  const field = screen.getByRole('textbox', { name:'folder' });
  fireEvent.change(field, {target:{value:'Draft'}});
  fireEvent.click(screen.getByRole('button', {name:'Send answer'}));
  expect(batch.disabled).toBe(false);
  fireEvent.change(field, {target:{value:'Archive'}});
  expect(batch.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', {name:'Send answer'}));
  fireEvent.click(screen.getAllByRole('button',{name:'Change the arguments'})[0]!);
  expect(batch.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Discard changes'}));
  fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]!);
  expect(transport.calls).toHaveLength(1);
  fireEvent.click(batch);
  await screen.findByText(/Deleted n1/);
  expect(transport.calls.at(-1)).toMatchObject({method:'run', input:{resume:[
    {interruptId:'int1',payload:{approved:true}},
    {interruptId:'int2',payload:{approved:false}},
    {interruptId:'int3',payload:{folder:'Archive'}},
  ]}});
});

it('renders closed Markdown nodes and checks the address before revealing a link', () => {
  const text = '## Report\n\n**Result**\n\n[Guide](https://example.test/guide)\n\n![tracker](https://example.test/tracker.png)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))';
  const initial: Thread = { ...emptyThread('t1'), head:'a', messages:{
    a:{ id:'a', role:'assistant', parentId:null, parts:[{id:'p', type:'text', text, streaming:false,citations:[]}] },
  }};
  const {container} = render(<Chat threadId="t1" transport={fakeTransport([])} initial={initial} />);
  expect(screen.getByRole('heading', {name:'Report'})).toBeTruthy();
  expect(container.querySelector('strong')?.textContent).toBe('Result');
  expect(container.querySelector('a,img,script')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Guide/}));
  expect(screen.getByRole('link')).toHaveProperty('href','https://example.test/guide');
  expect(screen.getByRole('link').getAttribute('rel')).toContain('noreferrer');
});

it('connects each inline citation to its own excerpt', async () => {
  const transport = fakeTransport(recording('citations-codepoints'));
  render(<Chat threadId="t1" transport={transport} idGenerator={ids()} />);
  send('Terms?');
  fireEvent.click(await screen.findByRole('button',{name:'Source 2: Renewal terms'}));
  expect(screen.getByText('Renews automatically each year.').hidden).toBe(false);
});
