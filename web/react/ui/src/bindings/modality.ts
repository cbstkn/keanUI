/**
 * The input the reader used last (the CDK's `InputModalityDetector`): the keyboard after a key that is not a
 * modifier alone, the mouse after a press of its button, touch after a finger. A screen reader's virtual click
 * presses no button and counts as the keyboard's, and the mouse events a browser sends after a touch count as the
 * touch's. A tooltip asks it when the focus arrives.
 */
import type { WritableStore } from '@keanui/ui-core';

export type Modality = 'keyboard' | 'mouse' | 'touch' | null;

/** How long after a touch the browser's emulated mouse events still belong to it (the CDK's `TOUCH_BUFFER_MS`). */
const TOUCH_BUFFER = 650;

const MODIFIERS: ReadonlySet<string> = new Set(['Alt', 'AltGraph', 'Control', 'Meta', 'Shift', 'OS']);

/** Sets `store` from the keys, presses and touches of `document`; returns the way to stop. */
export function trackModality(document: Document, store: WritableStore<Modality>): () => void {
  const options = { capture: true, passive: true };
  const key = (event: Event) => {
    if (!MODIFIERS.has((event as KeyboardEvent).key)) store.set('keyboard');
  };
  let touched = -Infinity;
  const press = (event: Event) => {
    if (event.timeStamp - touched < TOUCH_BUFFER) return;
    const { buttons, detail } = event as MouseEvent;
    store.set(buttons === 0 || detail === 0 ? 'keyboard' : 'mouse');
  };
  const touch = (event: Event) => {
    touched = event.timeStamp;
    store.set('touch');
  };
  document.addEventListener('keydown', key, options);
  document.addEventListener('mousedown', press, options);
  document.addEventListener('touchstart', touch, options);
  return () => {
    document.removeEventListener('keydown', key, options);
    document.removeEventListener('mousedown', press, options);
    document.removeEventListener('touchstart', touch, options);
  };
}
