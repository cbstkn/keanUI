'use client';
/**
 * What leaves with an animation (`animate.leave` of Angular): an item gone from a list stays on screen, in its place,
 * with a class whose keyframes the styles give (`keanu-notice-leaving`, `keanu-messages-leaving`), and goes when the
 * animation ends; at once with reduced motion or when nothing animates.
 */
import { type ReactNode, useLayoutEffect, useState } from 'react';

import { reducedMotion } from '../sheet/motion.ts';

export interface Shown<T> {
  readonly item: T;
  readonly key: string;
  /** It is gone from the list and plays its exit. */
  readonly leaving: boolean;
}

interface Gone<T> {
  readonly item: T;
  readonly key: string;
  readonly index: number;
}

/** Plays the exit of `element` with `name`, then calls `done`. */
export function leave(element: Element | null, name: string, done: () => void): void {
  if (!element?.isConnected || reducedMotion()) {
    done();
    return;
  }
  element.classList.add(name);
  const animations = element.getAnimations?.() ?? [];
  if (!animations.length) {
    done();
    return;
  }
  Promise.all(animations.map((animation) => animation.finished)).then(done, done);
}

const keysOf = <T,>(items: readonly T[], keyOf: (item: T) => string): string => items.map(keyOf).join('\n');

/**
 * The items to draw: those of `items` in their order, and the ones that left in the place they had, marked
 * `leaving`, until `left(key)` says their exit ended (`Leaving` calls it).
 */
export function useLeaving<T>(items: readonly T[], keyOf: (item: T) => string): { shown: readonly Shown<T>[]; left: (key: string) => void } {
  const [last, setLast] = useState(items);
  const [gone, setGone] = useState<readonly Gone<T>[]>([]);
  const keys = new Set(items.map(keyOf));

  // What has left since the last change of the list, stored while rendering (a state set as React allows), so it
  // never disappears for a frame; an item that comes back is no longer leaving.
  if (keysOf(last, keyOf) !== keysOf(items, keyOf)) {
    const left = last.flatMap((item, index) => (keys.has(keyOf(item)) ? [] : [{ item, key: keyOf(item), index }]));
    setLast(items);
    setGone((all) => [...all.filter((entry) => !keys.has(entry.key) && !left.some((other) => other.key === entry.key)), ...left]);
  }

  const shown: Shown<T>[] = items.map((item) => ({ item, key: keyOf(item), leaving: false }));
  for (const entry of gone) {
    if (keys.has(entry.key)) continue;
    shown.splice(Math.min(entry.index, shown.length), 0, { item: entry.item, key: entry.key, leaving: true });
  }
  const left = (key: string): void => setGone((all) => all.filter((entry) => entry.key !== key));
  return { shown, left };
}

const playing = new WeakSet<Element>();

/** Draws one item, and plays its exit with `name` once it is `leaving`; `children` receives the ref of its element. */
export function Leaving({
  leaving,
  name,
  onLeft,
  children,
}: {
  readonly leaving: boolean;
  readonly name: string;
  readonly onLeft: () => void;
  readonly children: (ref: (element: Element | null) => void) => ReactNode;
}): ReactNode {
  const [element, setElement] = useState<Element | null>(null);
  useLayoutEffect(() => {
    if (!leaving) return;
    if (!element) {
      onLeft();
      return;
    }
    // Once per element: a drawing while it leaves starts nothing again.
    if (playing.has(element)) return;
    playing.add(element);
    leave(element, name, onLeft);
  }, [leaving, element, name, onLeft]);
  return children(setElement);
}
