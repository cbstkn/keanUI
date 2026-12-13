// The bindings of the ui-core stores to React: a store read through useSyncExternalStore, and the stores of the
// browser the components share (the phone breakpoint, the connection, the input modality).
import { act, render, screen } from '@testing-library/react';
import { createStore, PHONE_QUERY } from '@keanui/ui-core';
import { afterEach, describe, expect, it } from 'vitest';

import { mediaStore, usePhone } from '../src/bindings/media.ts';
import { trackModality, type Modality } from '../src/bindings/modality.ts';
import { onlineStore, useOnline } from '../src/bindings/online.ts';
import { useStore } from '../src/bindings/store.ts';
import { clearOverlays, onPhone } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('useStore', () => {
  it('shows the value of a store and follows each change with one render', () => {
    const store = createStore(1);
    let renders = 0;
    function Reader() {
      renders++;
      return <output>{useStore(store)}</output>;
    }
    render(<Reader />);
    expect(screen.getByRole('status').textContent).toBe('1');
    const before = renders;
    act(() => store.set(2));
    expect(screen.getByRole('status').textContent).toBe('2');
    expect(renders - before).toBe(1);
    // A value equal to the current one changes nothing, so nothing renders again.
    act(() => store.set(2));
    expect(renders - before).toBe(1);
  });

  it('gives every reader of one store the same value in the same render: no tearing', () => {
    const store = createStore('a');
    const seen: string[][] = [];
    function Reader({ id }: { id: number }) {
      const value = useStore(store);
      (seen[id] ??= []).push(value);
      return <span>{value}</span>;
    }
    render(
      <>
        <Reader id={0} />
        <Reader id={1} />
      </>,
    );
    act(() => store.set('b'));
    expect(seen[0]?.at(-1)).toBe('b');
    expect(seen[1]?.at(-1)).toBe('b');
  });

  it('stops listening when the reader goes', () => {
    const store = createStore(0);
    let listening = 0;
    const counted = {
      get: store.get,
      subscribe(listener: () => void) {
        listening++;
        const stop = store.subscribe(listener);
        return () => {
          listening--;
          stop();
        };
      },
    };
    function Reader() {
      return <span>{useStore(counted)}</span>;
    }
    const { unmount } = render(<Reader />);
    expect(listening).toBe(1);
    unmount();
    expect(listening).toBe(0);
  });
});

describe('the media store', () => {
  it('reads the phone breakpoint, below 600 px, and follows it when the window turns', () => {
    onPhone(true);
    function Phone() {
      return <output>{usePhone() ? 'phone' : 'wide'}</output>;
    }
    render(<Phone />);
    expect(screen.getByRole('status').textContent).toBe('phone');
    act(() => onPhone(false));
    expect(screen.getByRole('status').textContent).toBe('wide');
  });

  it('is never a phone where the window cannot be asked (a server, a test without matchMedia)', () => {
    const store = mediaStore(PHONE_QUERY, {});
    expect(store.get()).toBe(false);
    const stop = store.subscribe(() => undefined);
    expect(typeof stop).toBe('function');
    stop();
  });
});

describe('the online store', () => {
  function Connection() {
    return <output>{useOnline() ? 'online' : 'offline'}</output>;
  }

  it('reads the connection and follows its events', () => {
    const target = new EventTarget();
    const navigator = { onLine: true };
    const store = onlineStore({ navigator, target });
    const seen: boolean[] = [];
    const stop = store.subscribe(() => seen.push(store.get()));
    expect(store.get()).toBe(true);
    navigator.onLine = false;
    target.dispatchEvent(new Event('offline'));
    navigator.onLine = true;
    target.dispatchEvent(new Event('online'));
    expect(seen).toEqual([false, true]);
    stop();
    navigator.onLine = false;
    target.dispatchEvent(new Event('offline'));
    expect(seen).toEqual([false, true]);
  });

  it('counts a page that cannot ask as online', () => {
    expect(onlineStore({}).get()).toBe(true);
    const stop = onlineStore({}).subscribe(() => undefined);
    stop();
  });

  it('is what the window says, through a hook', () => {
    render(<Connection />);
    expect(screen.getByRole('status').textContent).toBe('online');
  });
});

describe('the input modality', () => {
  function track() {
    const store = createStore<Modality>(null);
    const stop = trackModality(document, store);
    return { store, stop };
  }

  it('is the keyboard after a key, the mouse after a press of its button, touch after a finger', () => {
    const { store, stop } = track();
    expect(store.get()).toBeNull();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(store.get()).toBe('keyboard');
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    expect(store.get()).toBe('mouse');
    document.body.dispatchEvent(new Event('touchstart', { bubbles: true }));
    expect(store.get()).toBe('touch');
    stop();
  });

  it('takes a modifier alone for no key, and a press a screen reader makes for the keyboard', () => {
    const { store, stop } = track();
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }));
    expect(store.get()).toBe('mouse');
    // A screen reader's virtual click presses no button.
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 0, detail: 0 }));
    expect(store.get()).toBe('keyboard');
    stop();
  });

  it('takes the mouse events a browser sends after a touch for the touch', () => {
    const { store, stop } = track();
    document.body.dispatchEvent(new Event('touchstart', { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    expect(store.get()).toBe('touch');
    stop();
  });

  it('stops listening when it is stopped', () => {
    const { store, stop } = track();
    stop();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(store.get()).toBeNull();
  });
});
