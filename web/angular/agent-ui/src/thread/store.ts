import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, inject, InjectionToken, Injector, type Provider, signal, type Signal, untracked } from '@angular/core';
import {
  createThread,
  systemClock,
  visiblePath,
  type Clock,
  type CreateThreadOptions,
  type Interrupt,
  type Message,
  type OutgoingMessage,
  type ResumeEntry,
  type RunStatus,
  type Thread,
  type ThreadController,
} from '@keanui/agent-core';
import { createBranches, type BranchAction, type Branches } from '@keanui/agent-core/view';
import type { AssistantFeedback } from '@keanui/ui';

import { KEANU_AGENT_ATTACHMENTS } from '../attachments/service';
import { AgentSourceSelection } from '../sources/selection';

/**
 * When the thread's signal takes what arrived: once per frame the browser draws, however many chunks came in between;
 * on a timer while the page is hidden, where no frame is drawn. A spec provides one that runs at once.
 */
export const KEANU_AGENT_FRAME = new InjectionToken<(callback: () => void) => void>('KEANU_AGENT_FRAME', {
  providedIn: 'root',
  factory: () => {
    const document = inject(DOCUMENT);
    return (callback) => {
      const view = document.defaultView;
      if (view && document.visibilityState !== 'hidden' && typeof view.requestAnimationFrame === 'function') view.requestAnimationFrame(() => callback());
      else setTimeout(callback, 100);
    };
  },
});

/** A conversation as the components read it: signals over the controller of `@keanui/agent-core`, and its actions. */
export interface AgentThread {
  /** The thread, updated at most once per animation frame. */
  readonly thread: Signal<Thread>;
  /** The visible conversation, oldest first. */
  readonly path: Signal<readonly Message[]>;
  readonly status: Signal<RunStatus>;
  /** What the run waits for an answer to. */
  readonly interrupts: Signal<readonly Interrupt[]>;
  /** The time the thread goes by: an approval expires by it. */
  readonly clock: Clock;
  readonly controller: ThreadController;
  /** Present only for an owned conversation with branching switched on. */
  readonly branches?: {
    readonly blocked: Signal<boolean>;
    feedback(id: string): AssistantFeedback;
    vote(id: string, value: AssistantFeedback): void;
    position(id: string): ReturnType<Branches['branch']>;
    act(action: BranchAction): boolean;
  };
  send(message: OutgoingMessage): Promise<void>;
  stop(): Promise<void>;
  retry(): Promise<void>;
  respond(answers: readonly ResumeEntry[]): Promise<void>;
  attach(): Promise<void>;
}

const KEANU_AGENT_THREAD = new InjectionToken<AgentThread>('KEANU_AGENT_THREAD');

/** Options for a conversation created and disposed by its Angular host. */
export interface AgentThreadOptions extends CreateThreadOptions {
  readonly branching?: boolean;
  readonly onFeedback?: (messageId: string, value: AssistantFeedback, threadId: string) => void;
  /** The latest snapshot presented in each frame. Storage, redaction and retention belong to the application. */
  readonly onHistory?: (thread: Thread) => void;
}

export type AgentThreadSource = AgentThreadOptions | ThreadController | { readonly controller: ThreadController; readonly clock: Clock };

function bridge(source: AgentThreadSource): AgentThread {
  const frame = inject(KEANU_AGENT_FRAME);
  const kept = 'controller' in source ? source : 'getSnapshot' in source ? { controller: source, clock: systemClock } : undefined;
  const options = 'transport' in source && !kept ? source : undefined;
  let controller = kept?.controller ?? createThread(options as AgentThreadOptions);
  const clock = kept?.clock ?? options?.clock ?? systemClock;
  const selection = inject(AgentSourceSelection);
  const injector = inject(Injector);
  const variants = options?.branching ? createBranches(options) : undefined;
  const thread = signal(controller.getSnapshot());
  let waiting = false;
  let destroyed = false;
  const display = (): void => {
    const next = controller.getSnapshot();
    if (destroyed || untracked(thread) === next) return;
    thread.set(next);
    options?.onHistory?.(next);
  };
  const changed = (): void => {
    // Whatever arrives before the next frame is drawn is one update of the signal.
    if (waiting) return;
    waiting = true;
    frame(() => {
      waiting = false;
      display();
    });
  };
  let unsubscribe = controller.subscribe(changed);
  const feedback = signal<ReadonlyMap<string, AssistantFeedback>>(new Map());
  // An upload is scoped to the current draft. The user must send or remove it before leaving this branch.
  const blocked = computed(() => {
    const run = thread().run;
    return run.active || run.end === 'truncated' || (run.status !== 'idle' && run.status !== 'error')
      || Boolean(injector.get(KEANU_AGENT_ATTACHMENTS, null)?.items().length);
  });
  const branches = variants && options ? {
    blocked,
    feedback: (id: string) => feedback().get(id) ?? null,
    vote(id: string, value: AssistantFeedback): void {
      if (destroyed || thread() !== controller.getSnapshot() || blocked()) return;
      feedback.update((votes) => new Map(votes).set(id, value));
      options.onFeedback?.(id, value, thread().id);
    },
    position: (id: string) => variants.branch(thread(), id),
    act(action: BranchAction): boolean {
      if (destroyed || thread() !== controller.getSnapshot() || blocked()) return false;
      const result = variants.act(controller.getSnapshot(), action);
      if (!result) return false;
      selection.clear();
      feedback.set(new Map());
      unsubscribe();
      controller.dispose();
      controller = createThread({ ...options, threadId: result.thread.id, initial: result.thread });
      unsubscribe = controller.subscribe(changed);
      if (result.send) void controller.send(result.send).catch(() => undefined);
      display();
      return true;
    },
  } : undefined;
  inject(DestroyRef).onDestroy(() => {
    destroyed = true;
    unsubscribe();
    // A controller the application made is the application's to end; the run on the server goes on either way.
    if (!kept) controller.dispose();
  });
  return {
    thread: thread.asReadonly(),
    path: computed(() => visiblePath(thread())),
    status: computed(() => thread().run.status),
    interrupts: computed(() => thread().run.interrupts),
    clock,
    get controller() { return controller; },
    ...(branches ? { branches } : {}),
    send: (message) => controller.send(message),
    stop: () => controller.stop(),
    retry: () => controller.retry(),
    respond: (answers) => controller.respond(answers),
    attach: () => controller.attach(),
  };
}

/**
 * A conversation for a component and everything under it, in its `providers`: made from the options of `createThread`
 * (and then ended with the component), or around a controller the application keeps. `source` runs in an injection
 * context, so it may `inject` the transport.
 */
export function provideAgentThread(source: () => AgentThreadSource): Provider[] {
  return [{ provide: KEANU_AGENT_THREAD, useFactory: () => bridge(source()) }, AgentSourceSelection];
}

/** The conversation of the nearest `provideAgentThread`. */
export function injectAgentThread(): AgentThread {
  return inject(KEANU_AGENT_THREAD);
}

/** The conversation of the nearest `provideAgentThread`, where there is one: markdown can be drawn without. */
export function injectAgentThreadIfAny(): AgentThread | null {
  return inject(KEANU_AGENT_THREAD, { optional: true });
}
