/**
 * The one reactive primitive of the package: a value and the listeners that want to know when it changes. Both
 * frameworks read it natively, Angular through a signal that subscribes, React through `useSyncExternalStore`, whose
 * contract it follows: `get()` returns the same value until something changes it.
 */
export interface Store<T> {
  get(): T;
  /**
   * Calls `listener` after every change; returns the way to stop. A listener subscribed twice is called once per
   * change and stays until both subscriptions stop; stopping one subscription twice stops it once.
   */
  subscribe(listener: () => void): () => void;
}

/** A store a holder can change. */
export interface WritableStore<T> extends Store<T> {
  /** A new value, or a function of the current one. A value equal to the current one (`Object.is`) changes nothing. */
  set(next: T | ((current: T) => T)): void;
}

export function createStore<T>(initial: T): WritableStore<T> {
  let value = initial;
  /** Each listener with the number of its subscriptions. */
  const listeners = new Map<() => void, number>();
  return {
    get: () => value,
    subscribe(listener) {
      listeners.set(listener, (listeners.get(listener) ?? 0) + 1);
      let subscribed = true;
      return () => {
        if (!subscribed) return;
        subscribed = false;
        // Still there: only this subscription's stop removes its count.
        const count = (listeners.get(listener) as number) - 1;
        if (count > 0) listeners.set(listener, count);
        else listeners.delete(listener);
      };
    },
    set(next) {
      const updated = typeof next === 'function' ? (next as (current: T) => T)(value) : next;
      if (Object.is(updated, value)) return;
      value = updated;
      // A listener that stops listening while it is called does not stop the others.
      for (const listener of [...listeners.keys()]) listener();
    },
  };
}

/** A store whose value is computed from another's, recomputed only when that one changes. */
export function mapStore<T, U>(source: Store<T>, select: (value: T) => U): Store<U> {
  let input = source.get();
  let output = select(input);
  const read = (): U => {
    const current = source.get();
    if (!Object.is(current, input)) {
      input = current;
      output = select(current);
    }
    return output;
  };
  return { get: read, subscribe: (listener) => source.subscribe(listener) };
}
