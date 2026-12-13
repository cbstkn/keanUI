/**
 * The messages of the application, held across navigation so that one failed operation is announced once: the
 * outcomes of operations (one at a time, in order), the incidents (one per kind), and a question that waits for its
 * answer. A store with no framework in it: the Angular service reads it as signals, the React hook through
 * `useSyncExternalStore`, and whoever shows the messages decides how long each one stays (`messages.ts`).
 */
import { createStore, type Store } from './store.ts';

/** How an incident reads: a warning says wait or try again; anything else is an error. */
export type IncidentTone = 'warning' | 'error';

/** A failure the application reports, under a key of its own (an operation, a request). */
export interface FeedbackIncident {
  /** What kind of failure it is: one message per kind is shown at a time. */
  readonly kind: string;
  readonly message: string;
  /** The support code the reader can give to whoever helps them. */
  readonly code: string;
  /** When the reader can try again (milliseconds since the epoch), if the server said so. */
  readonly deadline: number | null;
  /** `error` unless given. */
  readonly tone?: IncidentTone;
}

/** The outcome of an operation, and the way to undo it when there is one. */
export interface FeedbackOutcome {
  readonly message: string;
  readonly undo?: () => void;
}

/** One thing the application asks, with the words of its two answers. */
export interface FeedbackQuestion {
  readonly message: string;
  readonly accept: string;
  readonly decline: string;
}

/** A question with the way to answer whoever asked it. */
interface Asked extends FeedbackQuestion {
  readonly resolve: (accepted: boolean) => void;
}

/** Everything the store holds; each change makes a new state, so `Object.is` tells whether anything changed. */
export interface FeedbackState {
  /** The outcomes, the first on screen and the others waiting their turn. */
  readonly outcomes: readonly FeedbackOutcome[];
  /** The incidents reported, by key. */
  readonly reports: ReadonlyMap<string, FeedbackIncident>;
  /** The questions waiting for an answer, in the order asked. */
  readonly questions: readonly FeedbackQuestion[];
  /** The support code of the latest failure, or one of its own before any. */
  readonly supportCode: string;
  /** The support codes of the failures a message has said to everyone: a place that shows one later stays quiet. */
  readonly said: ReadonlySet<string>;
}

/** The outcome on screen. */
export function currentOutcome(state: Pick<FeedbackState, 'outcomes'>): FeedbackOutcome | null {
  return state.outcomes.at(0) ?? null;
}

/** The incidents to show: of each kind, the one whose retry time is latest. */
export function shownIncidents(state: Pick<FeedbackState, 'reports'>): FeedbackIncident[] {
  const unique = new Map<string, FeedbackIncident>();
  for (const failure of state.reports.values()) {
    const previous = unique.get(failure.kind);
    if ((previous?.deadline ?? 0) <= (failure.deadline ?? 0)) unique.set(failure.kind, failure);
  }
  return [...unique.values()];
}

/** The question that waits for an answer, one at a time and in the order asked. */
export function currentQuestion(state: Pick<FeedbackState, 'questions'>): FeedbackQuestion | null {
  return state.questions.at(0) ?? null;
}

/** Whether a failure with this code (and these words) is reported now. */
export function isReported(state: Pick<FeedbackState, 'reports'>, code?: string | null, message?: string): boolean {
  return !!code && [...state.reports.values()].some((item) => item.code === code && (message === undefined || item.message === message));
}

/** Whether a message of the application has already said the failure with this code, now or earlier. */
export function isAnnounced(state: Pick<FeedbackState, 'said'>, code?: string | null): boolean {
  return !!code && state.said.has(code);
}

/** How an incident reads: `error` unless it says otherwise. */
export function incidentTone(incident: FeedbackIncident): IncidentTone {
  return incident.tone ?? 'error';
}

/** A support code: the prefix, then 16 random hexadecimal digits in capitals. */
export function newSupportCode(prefix = ''): string {
  // Web Crypto, which every host has; named here since the package compiles without a host's types.
  const { crypto } = globalThis as unknown as { crypto: { getRandomValues(array: Uint8Array): Uint8Array } };
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return prefix + Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export interface Feedback extends Store<FeedbackState> {
  /**
   * Queues the outcome of an operation and returns the way to withdraw it. One that already waits its turn is not
   * queued twice. One that is on screen when it happens again is replaced by a new one with the same words, so
   * whoever shows it says it again and gives it its own time.
   */
  success(message: string, undo?: () => void): () => void;
  dismissOutcome(outcome: FeedbackOutcome): void;
  /** Takes the outcome on screen away and undoes it. */
  undo(outcome: FeedbackOutcome): void;
  /**
   * Asks something that waits for its answer: unlike a message it never goes by itself, and clearing the messages
   * leaves it. Resolves `true` for `accept`, `false` for `decline`.
   */
  ask(question: FeedbackQuestion): Promise<boolean>;
  answer(question: FeedbackQuestion, accepted: boolean): void;
  /** Gives the open question its second answer, as Escape does: what it covers can be reached again. */
  postpone(): void;
  /** Reports a failure under a key; a later report under the same key replaces it. */
  report(key: string, failure: FeedbackIncident): void;
  /** Whether a failure with this code (and these words) is reported now. */
  reported(code?: string | null, message?: string): boolean;
  /** Whether a message of the application has already said the failure with this code, now or earlier. */
  announced(code?: string | null): boolean;
  /**
   * Records that a message has said this failure. Whoever shows the messages calls it for the ones it shows: a
   * failure that was only reported (another of its kind took the message, a dialog hid the page) is still unsaid,
   * and its place announces it.
   */
  markAnnounced(code: string): void;
  /** The operation under this key worked again: its failure goes. */
  recovered(key: string): void;
  dismiss(failure: FeedbackIncident): void;
  dismissKind(kind: string): void;
  clearIncidents(): void;
  /** Clears the outcomes and the incidents, as at sign-out; an open question stays. */
  clear(): void;
}

export function createFeedback(options: { readonly supportCodePrefix?: string } = {}): Feedback {
  const store = createStore<FeedbackState>({
    outcomes: [],
    reports: new Map(),
    questions: [],
    supportCode: newSupportCode(options.supportCodePrefix),
    said: new Set(),
  });
  const change = (part: Partial<FeedbackState>): void => store.set((state) => ({ ...state, ...part }));
  const state = store.get;

  const dismissOutcome = (outcome: FeedbackOutcome): void => {
    if (currentOutcome(state()) === outcome) change({ outcomes: state().outcomes.slice(1) });
  };
  const answer = (question: FeedbackQuestion, accepted: boolean): void => {
    const asked = state().questions.find((item) => item === question) as Asked | undefined;
    if (!asked) return;
    change({ questions: state().questions.filter((item) => item !== asked) });
    asked.resolve(accepted);
  };
  const dismissKind = (kind: string): void =>
    change({ reports: new Map([...state().reports].filter(([, item]) => item.kind !== kind)) });
  const clearIncidents = (): void => {
    if (state().reports.size) change({ reports: new Map() });
  };

  return {
    get: store.get,
    subscribe: store.subscribe,
    success(message, undo) {
      const same = (outcome: FeedbackOutcome): boolean => outcome.message === message && outcome.undo === undo;
      const queue = state().outcomes;
      const [current, ...waiting] = queue;
      const outcome: FeedbackOutcome = waiting.find(same) ?? (undo ? { message, undo } : { message });
      if (!waiting.includes(outcome)) change({ outcomes: current && same(current) ? [outcome, ...waiting] : [...queue, outcome] });
      return () => change({ outcomes: state().outcomes.filter((item) => item !== outcome) });
    },
    dismissOutcome,
    undo(outcome) {
      if (currentOutcome(state()) !== outcome) return;
      dismissOutcome(outcome);
      outcome.undo?.();
    },
    ask(question) {
      return new Promise((resolve) => {
        const asked: Asked = { ...question, resolve };
        change({ questions: [...state().questions, asked] });
      });
    },
    answer,
    postpone() {
      const question = currentQuestion(state());
      if (question) answer(question, false);
    },
    report(key, failure) {
      change({ supportCode: failure.code, reports: new Map(state().reports).set(key, failure) });
    },
    reported: (code, message) => isReported(state(), code, message),
    announced: (code) => isAnnounced(state(), code),
    markAnnounced(code) {
      if (!state().said.has(code)) change({ said: new Set(state().said).add(code) });
    },
    recovered(key) {
      if (!state().reports.has(key)) return;
      const remaining = new Map(state().reports);
      remaining.delete(key);
      change({ reports: remaining });
    },
    dismiss: (failure) => dismissKind(failure.kind),
    dismissKind,
    clearIncidents,
    clear() {
      clearIncidents();
      change({ outcomes: [] });
    },
  };
}
