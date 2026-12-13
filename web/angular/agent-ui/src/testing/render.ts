// What the specs of the components share: a page with a thread and its list, a conversation that is already there,
// and how to look at what was drawn.
import { Component, type Provider, type Type } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { createThread, emptyThread, fakeTransport, type Message, type Part, type RunState, type Thread, type ThreadController } from '@keanui/agent-core';

import { KeanuAgentMessages } from '../messages/messages';
import { KEANU_AGENT_FRAME, provideAgentThread } from '../thread/store';
import { KeanuAgentThread } from '../thread/thread';
import type { Playback } from './recordings';

/** A page with a control of its own before the conversation: the focus a spec puts there must stay there. */
@Component({
  imports: [KeanuAgentThread, KeanuAgentMessages],
  template: `<button type="button" id="elsewhere">Elsewhere</button><keanu-agent-thread><keanu-agent-messages /></keanu-agent-thread>`,
})
export class ThreadPage {}

export const text = (id: string, words: string, extra: Partial<Extract<Part, { type: 'text' }>> = {}): Part => ({
  type: 'text',
  id,
  text: words,
  streaming: false,
  citations: [],
  ...extra,
});

/** A conversation of these messages, each the answer to the one before; `run` is what the last run left. */
export function conversation(messages: readonly Omit<Message, 'parentId'>[], run: Partial<RunState> = {}): Thread {
  const empty = emptyThread('t1');
  const linked = messages.map((message, index) => ({ ...message, parentId: messages[index - 1]?.id ?? null }));
  return {
    ...empty,
    messages: Object.fromEntries(linked.map((message) => [message.id, message])),
    head: linked.at(-1)?.id ?? null,
    run: { ...empty.run, ...run },
  };
}

/** A controller that holds `thread` and plays nothing. */
export function holding(thread: Thread): ThreadController {
  return createThread({ threadId: thread.id, transport: fakeTransport([]), initial: thread });
}

/** The providers of a conversation that is already there, its signal updated at once. */
export function threadOf(source: Thread | ThreadController): Provider[] {
  const controller = 'getSnapshot' in source ? source : holding(source);
  return [{ provide: KEANU_AGENT_FRAME, useValue: (callback: () => void) => callback() }, ...provideAgentThread(() => controller)];
}

export interface Rendered<T> {
  readonly fixture: ComponentFixture<T>;
  readonly root: HTMLElement;
  /** Draws what changed and waits until nothing is left to draw. */
  settle(): Promise<void>;
}

export async function render<T>(component: Type<T>, providers: Provider[], set?: (fixture: ComponentFixture<T>) => void): Promise<Rendered<T>> {
  TestBed.configureTestingModule({ providers });
  const fixture = TestBed.createComponent(component);
  set?.(fixture);
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  await settle();
  return { fixture, root: fixture.nativeElement as HTMLElement, settle };
}

/** The page of a recording, drawn before its first frame, or of a conversation that is already there (`threadOf`). */
export function page(source: Pick<Playback, 'providers'> | Provider[], more: Provider[] = []): Promise<Rendered<ThreadPage>> {
  return render(ThreadPage, [...(Array.isArray(source) ? source : source.providers), ...more]);
}

/** Whether assistive technology is told when the element changes. A timer is, unless it says it is not (`aria-live="off"`). */
const LIVE = '[aria-live]:not([aria-live="off"]), [role="status"], [role="alert"], [role="log"], [role="marquee"], [role="timer"]:not([aria-live="off"]), output';

/** The live regions at or around an element, and those inside it. */
export function liveRegions(element: Element): Element[] {
  const around: Element[] = [];
  for (let current: Element | null = element; current; current = current.parentElement) if (current.matches(LIVE)) around.push(current);
  // The copy control under an answer has a region of its own, empty until the person presses it: it speaks of that
  // press and of nothing that arrives, so it is not one of the regions the stream could reach.
  return [...around, ...element.querySelectorAll(LIVE)].filter((region) => !region.closest('.keanu-agent-actions'));
}

/** Every text of an element that is not code, where a marker of markdown would be a marker left behind. */
export function prose(element: Element): string {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let words = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!node.parentElement?.closest('pre, code')) words += `${node.nodeValue}\n`;
  return words;
}
