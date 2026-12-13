import { createStore, type Store } from './store.ts';

/** Essential services belong outside the gate. Only declared optional services can be enabled. */
export type ConsentPurpose = 'analytics' | 'media';

export interface ConsentDecision {
  readonly version: string;
  readonly granted: readonly ConsentPurpose[];
}

/** Supply a synchronous adapter only when a choice should survive this controller. */
export interface ConsentStorage {
  read(): unknown;
  write(decision: ConsentDecision): void;
}

export interface ConsentOptions {
  /** Change this whenever the purpose, provider or disclosure changes. */
  readonly version: string;
  readonly purposes?: readonly ConsentPurpose[];
  readonly storage?: ConsentStorage;
  /** Report unavailable persistence or a failed service without interrupting other cleanups. */
  readonly onError?: (error: unknown) => void;
}

/** Give each purpose an informative description in the visitor's language. */
export interface ConsentLabels {
  readonly title: string;
  readonly description: string;
  readonly necessary: string;
  readonly analytics: string;
  readonly media: string;
  readonly accept: string;
  readonly reject: string;
  readonly save: string;
  readonly manage: string;
}

export interface ConsentController extends Store<ConsentDecision | null> {
  readonly purposes: readonly ConsentPurpose[];
  allows(purpose: ConsentPurpose): boolean;
  save(granted: readonly ConsentPurpose[]): void;
  acceptAll(): void;
  rejectAll(): void;
  /**
   * Start only after a grant. Return a cleanup that cancels work and removes optional resources.
   * Call the returned disposer on unmount. Register a new gate for each independent service.
   */
  gate(purpose: ConsentPurpose, start: () => () => void): () => void;
}

/** Create one controller per application or server request. No browser APIs are accessed here. */
export function createConsent({ version, purposes: requested = [], storage, onError }: ConsentOptions): ConsentController {
  if (!version.trim()) throw new TypeError('Consent needs a policy version');
  const purposes = Object.freeze([...new Set(requested)].filter(key => key === 'analytics' || key === 'media'));
  const decision = (keys: readonly ConsentPurpose[]): ConsentDecision =>
    Object.freeze({ version, granted: Object.freeze(purposes.filter(key => keys.includes(key))) });

  function attempt<T>(work: () => T): T | undefined {
    try {
      return work();
    } catch (error) {
      // A broken reporting callback must not leave the next optional service running.
      try { onError?.(error); } catch { /* Reporting is best effort. */ }
      return undefined;
    }
  }

  function restore(): ConsentDecision | null {
    if (!purposes.length || !storage) return null;
    const record = storage.read();
    if (!record || typeof record !== 'object' || !Object.hasOwn(record, 'version') || !Object.hasOwn(record, 'granted')) return null;
    const { version: saved, granted } = record as Record<string, unknown>;
    if (saved !== version || !Array.isArray(granted) || !granted.every(key => purposes.includes(key))) return null;
    return decision(granted);
  }

  const state = createStore<ConsentDecision | null>(attempt(restore) ?? null);
  const allows = (purpose: ConsentPurpose): boolean => state.get()?.granted.includes(purpose) ?? false;
  function save(granted: readonly ConsentPurpose[]): void {
    if (!purposes.length) return;
    const next = decision(Array.isArray(granted) ? granted : []);
    if (storage) attempt(() => storage.write(next));
    state.set(next);
  }

  function gate(purpose: ConsentPurpose, start: () => () => void): () => void {
    let cleanup: (() => void) | undefined;
    let starting = false;
    let disposed = false;
    function sync(): void {
      if (!disposed && allows(purpose) && !cleanup && !starting) {
        starting = true;
        cleanup = attempt(start);
        starting = false;
      }
      // A service may itself synchronously revoke consent while it starts.
      if ((disposed || !allows(purpose)) && cleanup) {
        const stop = cleanup;
        cleanup = undefined;
        attempt(stop);
      }
    }
    const unsubscribe = state.subscribe(sync);
    sync();
    return () => {
      disposed = true;
      unsubscribe();
      sync();
    };
  }

  return {
    purposes, get: state.get, subscribe: listener => state.subscribe(() => attempt(listener)),
    allows, save, acceptAll: () => save(purposes), rejectAll: () => save([]), gate,
  };
}
