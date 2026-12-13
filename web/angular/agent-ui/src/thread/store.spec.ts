import { Component, DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createThread, fakeTransport, manualClock, systemClock, type ThreadController } from '@keanui/agent-core';

import { answer, play } from '../testing/recordings';
import { conversation, holding, text } from '../testing/render';
import { injectAgentThread, KEANU_AGENT_FRAME, provideAgentThread, type AgentThread, type AgentThreadSource } from './store';

/** A frame that is drawn only when the spec says so. */
function frames() {
  const waiting: (() => void)[] = [];
  return { waiting, provider: { provide: KEANU_AGENT_FRAME, useValue: (callback: () => void) => waiting.push(callback) }, draw: () => waiting.splice(0).forEach((callback) => callback()) };
}

function thread(source: () => AgentThreadSource, more: unknown[] = []): AgentThread {
  TestBed.configureTestingModule({ providers: [...provideAgentThread(source), ...(more as [])] });
  return TestBed.runInInjectionContext(injectAgentThread);
}

describe('provideAgentThread', () => {
  it('shows the thread of the controller as it is when it is made', () => {
    const controller = holding(conversation([{ id: 'u1', role: 'user', parts: [text('u1', 'Hello')] }]));
    const agent = thread(() => controller);
    expect(agent.thread()).toBe(controller.getSnapshot());
    expect(agent.path().map((message) => message.id)).toEqual(['u1']);
    expect(agent.status()).toBe('idle');
    expect(agent.interrupts()).toEqual([]);
    expect(agent.controller).toBe(controller);
  });

  it('takes what arrived once per frame, however many chunks came in between', async () => {
    const frame = frames();
    const playback = play(answer('word '.repeat(40), 10));
    const agent = thread(() => playback.controller, [frame.provider]);
    const seen: unknown[] = [];
    playback.start();
    for (let chunk = 0; chunk < 6; chunk++) await playback.clock.advance(1);
    expect(frame.waiting.length).toBe(1);
    expect(agent.thread().run.status).toBe('idle');
    seen.push(agent.thread());
    frame.draw();
    expect(agent.thread()).toBe(playback.controller.getSnapshot());
    expect(agent.status()).toBe('streaming');
    await playback.clock.advance(1);
    await playback.clock.advance(1);
    expect(frame.waiting.length).toBe(1);
    seen.push(agent.thread());
    frame.draw();
    seen.push(agent.thread());
    expect(new Set(seen).size).toBe(3);
    await playback.finish(() => frame.draw());
    expect(agent.status()).toBe('idle');
    expect(agent.path().map((message) => message.role)).toEqual(['user', 'assistant']);
  });

  it('acts through the controller', async () => {
    const calls: string[] = [];
    const controller: ThreadController = {
      ...holding(conversation([])),
      send: (message) => (calls.push(`send ${message.text}`), Promise.resolve()),
      stop: () => (calls.push('stop'), Promise.resolve()),
      retry: () => (calls.push('retry'), Promise.resolve()),
      respond: (answers) => (calls.push(`respond ${answers.length}`), Promise.resolve()),
      attach: () => (calls.push('attach'), Promise.resolve()),
    };
    const agent = thread(() => controller);
    await agent.send({ text: 'Hello' });
    await agent.stop();
    await agent.retry();
    await agent.respond([{ interruptId: 'i1', status: 'cancelled' }]);
    await agent.attach();
    expect(calls).toEqual(['send Hello', 'stop', 'retry', 'respond 1', 'attach']);
  });

  it('goes by the clock the thread was made with', () => {
    const clock = manualClock(1000);
    const transport = fakeTransport([]);
    expect(thread(() => ({ threadId: 't1', transport, clock })).clock).toBe(clock);
    TestBed.resetTestingModule();
    expect(thread(() => ({ threadId: 't1', transport })).clock).toBe(systemClock);
    TestBed.resetTestingModule();
    const controller = createThread({ threadId: 't1', transport, clock });
    expect(thread(() => ({ controller, clock })).clock).toBe(clock);
    TestBed.resetTestingModule();
    expect(thread(() => controller).clock).toBe(systemClock);
  });

  it('makes the controller from the options in an injection context, and ends it with its component', async () => {
    let disposed = 0;
    let destroyRef: DestroyRef | undefined;
    const spied: ThreadController = { ...holding(conversation([])), dispose: () => disposed++ };

    @Component({ template: '', providers: [provideAgentThread(() => ((destroyRef = inject(DestroyRef)), { threadId: 't1', transport: fakeTransport([]), retry: { attempts: 0, delayMs: 0 } }))] })
    class Owner {
      readonly agent = injectAgentThread();
    }
    @Component({ template: '', providers: [provideAgentThread(() => spied)] })
    class Borrower {
      readonly agent = injectAgentThread();
    }

    const owner = TestBed.createComponent(Owner);
    expect(destroyRef).toBeDefined();
    const made = owner.componentInstance.agent.controller;
    const listener = vi.fn();
    made.subscribe(listener);
    owner.destroy();
    // A controller that was disposed of has dropped its listeners: what it does next reaches nobody.
    await made.send({ text: 'Is anyone there?' });
    expect(made.getSnapshot().head).not.toBeNull();
    expect(listener).not.toHaveBeenCalled();

    // A controller the application keeps is the application's to end.
    const borrower = TestBed.createComponent(Borrower);
    expect(borrower.componentInstance.agent.controller).toBe(spied);
    borrower.destroy();
    expect(disposed).toBe(0);
  });

  it('stops listening when its component goes: a frame that was waiting changes nothing', async () => {
    const frame = frames();
    const playback = play(answer('word '.repeat(10), 10));

    @Component({ template: '', providers: [provideAgentThread(() => playback.controller)] })
    class Owner {
      readonly agent = injectAgentThread();
    }
    TestBed.configureTestingModule({ providers: [frame.provider] });
    const owner = TestBed.createComponent(Owner);
    const agent = owner.componentInstance.agent;
    const before = agent.thread();
    playback.start();
    await playback.clock.advance(1);
    expect(frame.waiting.length).toBe(1);
    owner.destroy();
    frame.draw();
    expect(agent.thread()).toBe(before);
    await playback.finish();
    expect(frame.waiting.length).toBe(0);
    expect(playback.controller.getSnapshot().run.status).toBe('idle');
  });
});

describe('KEANU_AGENT_FRAME', () => {
  afterEach(() => vi.useRealTimers());

  it('waits for the frame the browser draws next', () => {
    const asked: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => asked.push(callback));
    const frame = TestBed.inject(KEANU_AGENT_FRAME);
    const done = vi.fn();
    frame(done);
    expect(done).not.toHaveBeenCalled();
    asked[0]!(0);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('uses a timer while the page is hidden, where no frame is drawn', () => {
    vi.useFakeTimers();
    const animation = vi.spyOn(window, 'requestAnimationFrame');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const done = vi.fn();
    TestBed.inject(KEANU_AGENT_FRAME)(done);
    expect(animation).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(done).toHaveBeenCalledTimes(1);
  });
});
