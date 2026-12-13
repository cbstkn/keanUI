import { createStore, type Store } from './store.ts';

/** Explicit storage and element ports keep imports and store creation safe during SSR. */
export interface PreferencesStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Preferences<T> extends Store<T> {
  set(value: T): void;
  reset(): void;
  connect(storage: () => PreferencesStorage): () => void;
}

/** For non-sensitive JSON preferences. Storage failures never block an in-memory update. */
export function createPreferences<T>(key: string, initial: T, valid: (candidate: unknown) => candidate is T): Preferences<T> {
  const store = createStore(initial);
  let storage: PreferencesStorage | undefined;
  return {
    get: store.get,
    subscribe: store.subscribe,
    connect(resolve) {
      try {
        storage = resolve();
        const raw = storage.getItem(key);
        if (raw !== null) {
          const value: unknown = JSON.parse(raw);
          if (valid(value)) store.set(() => value);
        }
      } catch { /* Denied storage or invalid JSON leaves the current value intact. */ }
      return () => { storage = undefined; };
    },
    set(value) {
      try { storage?.setItem(key, JSON.stringify(value)); } catch { /* Storage may be full. */ }
      store.set(() => value);
    },
    reset() {
      try { storage?.removeItem(key); } catch { /* Storage may be blocked. */ }
      store.set(() => initial);
    },
  };
}

export interface Appearance {
  readonly theme?: 'light' | 'dark' | 'system';
  readonly style?: string;
  readonly brand?: string;
}

export interface AttributeTarget {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

export interface ThemeController extends Store<Appearance> {
  patch(options: Appearance): void;
  reset(): void;
  connect(target: AttributeTarget): () => void;
}

/** One owner per target. Missing options preserve the host's original attributes. */
export function createTheme(initial: Appearance = {}): ThemeController {
  const state = createStore(initial);
  return {
    get: state.get,
    subscribe: state.subscribe,
    patch: options => state.set(previous => ({ ...previous, ...options })),
    reset: () => state.set(initial),
    connect(target) {
      const keys = ['style','brand','theme'] as const;
      const bindings = keys.map(key => {
        const name = 'data-keanu-' + key;
        const previous = target.getAttribute(name);
        return (options: Appearance) => {
          const value = key === 'theme' && options.theme === 'system' ? null : options[key] ?? previous;
          if (value === null) target.removeAttribute(name);
          else target.setAttribute(name, value);
        };
      });
      const draw = () => bindings.forEach(apply => apply(state.get()));
      draw();
      const stop = state.subscribe(draw);
      return () => {
        stop();
        bindings.forEach(apply => apply({}));
      };
    },
  };
}

interface KeyStroke {
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
  readonly shiftKey?: boolean;
  readonly altKey?: boolean;
  readonly isComposing?: boolean;
  readonly repeat?: boolean;
  readonly defaultPrevented?: boolean;
}

/** A physical Ctrl or Command is required, so typing an ordinary letter never invokes a command. */
export function hotkeyOf(event: KeyStroke, editing = false): string | undefined {
  if (editing || event.repeat || event.defaultPrevented || event.isComposing || event.altKey || !!event.ctrlKey === !!event.metaKey) return undefined;
  return 'mod+' + (event.shiftKey ? 'shift+' : '') + event.key.toLowerCase();
}

/** Keyboard buttons use the same move as pointer drops. Indices always refer to the current order. */
export interface DragDropState<T> {
  readonly items: readonly T[];
  readonly dragging: number | null;
}
export interface DragDrop<T> extends Store<DragDropState<T>> {
  start(index: number): void;
  drop(index: number): void;
  move(from: number, to: number): void;
  cancel(): void;
  replace(items: readonly T[]): void;
}

export function createDragDrop<T>(initial: readonly T[]): DragDrop<T> {
  const store = createStore<DragDropState<T>>({items: initial, dragging: null});
  const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < store.get().items.length;
  const replace = (items: readonly T[]) => store.set({items, dragging: null});
  const cancel = () => { if (store.get().dragging !== null) replace(store.get().items); };
  const move = (from: number, to: number) => {
    if (!valid(from) || !valid(to) || from === to) return cancel();
    const items = [...store.get().items];
    items.splice(to, 0, ...items.splice(from, 1));
    replace(items);
  };
  return {
    get: store.get, subscribe: store.subscribe, move, replace, cancel,
    start(index) {
      if (valid(index)) store.set({items: store.get().items, dragging: index});
      else cancel();
    },
    drop(index) {
      const { dragging } = store.get();
      if (dragging !== null) move(dragging, index);
    },
  };
}

export type Hotkeys = Readonly<Record<string, () => void>>;

interface KeyEvent extends KeyStroke {
  composedPath(): readonly object[];
  preventDefault(): void;
}

/** Inspect the whole path so editable descendants of a shadow host also keep their keystrokes. */
export function createHotkeyHandler(bindings: Hotkeys): (event: KeyEvent) => void {
  return event => {
    const key = hotkeyOf(event);
    if (!key || !Object.hasOwn(bindings, key)) return;
    for (const node of event.composedPath()) {
      const element = node as {isContentEditable?: boolean; matches?(selector: string): boolean};
      if (element.isContentEditable || element.matches?.('input,textarea,select,[role="textbox"],[contenteditable="true"]')) return;
    }
    event.preventDefault();
    bindings[key]?.();
  };
}
