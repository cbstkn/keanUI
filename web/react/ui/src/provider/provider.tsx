'use client';
/**
 * The provider of a tree of components: `provideKeanuUi`, `LOCALE_ID`, `KEANU_TIME_ZONE`, `KEANU_SUPPORT_CODE_PREFIX`
 * and `KEANU_MESSAGE_TIMES` of `@keanui/ui` in one element. It owns the stores of its tree (D5) and feeds the tooltips
 * with the keys and presses of the document while it is mounted. The dialogs and sheets of the tree render after its
 * children, in an overlay at the end of the body.
 */
import {
  type Clock,
  createFeedback,
  createStore,
  type MessageId,
  MESSAGE_TIMES,
  type MessageTimes,
  systemClock,
  tooltipGroup,
  type UiOptions,
} from '@keanui/ui-core';
import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { type Modality, trackModality } from '../bindings/modality.ts';
import { createVoice } from '../feedback/voice.ts';
import { createSheetsState, SheetsOutlet } from '../sheet/sheets.tsx';
import { type Ui, UiContext } from './context.ts';

export interface UiProviderProps {
  /** The defaults of every component of the application; a component's own prop wins. */
  readonly options?: UiOptions | undefined;
  /** The locale of the texts, numbers and dates; `en` without it. */
  readonly locale?: string | undefined;
  /** The application's own words for some texts of the components (a brand's tone of voice). */
  readonly messages?: Partial<Readonly<Record<MessageId, string>>> | undefined;
  /** The zone instants are shown in (an IANA name, `Europe/Rome`); the device's without it. */
  readonly timeZone?: string | undefined;
  /** What every support code of the tree starts with. */
  readonly supportCodePrefix?: string | undefined;
  /** How long each kind of message stays; the set's own times for the ones not given. */
  readonly messageTimes?: Partial<MessageTimes> | undefined;
  /** The time the waits of the tree run on: a test gives a `manualClock()`. */
  readonly clock?: Clock | undefined;
  readonly children?: ReactNode;
}

const NONE = {};

export function UiProvider({
  options = NONE,
  locale = 'en',
  messages = NONE,
  timeZone,
  supportCodePrefix,
  messageTimes = NONE,
  clock = systemClock,
  children,
}: UiProviderProps): ReactNode {
  // The stores of the tree, made once; a prefix or a clock given later is for the next tree.
  const [stores] = useState(() => ({
    feedback: createFeedback(supportCodePrefix === undefined ? {} : { supportCodePrefix }),
    tooltips: tooltipGroup({ clock }),
    modality: createStore<Modality>(null),
    voice: createVoice(),
    sheets: createSheetsState(),
  }));

  useEffect(() => {
    const { tooltips, modality } = stores;
    const listening = { capture: true, passive: true };
    const key = (event: Event) => tooltips.key((event as KeyboardEvent).key);
    const press = () => tooltips.press();
    const presses = ['mousedown', 'pointerdown', 'touchstart'];
    document.addEventListener('keydown', key, listening);
    for (const type of presses) document.addEventListener(type, press, listening);
    const stopModality = trackModality(document, modality);
    return () => {
      document.removeEventListener('keydown', key, listening);
      for (const type of presses) document.removeEventListener(type, press, listening);
      stopModality();
    };
  }, [stores]);

  const ui = useMemo<Ui>(
    () => ({ ...stores, options, locale, messages, timeZone, clock, messageTimes: { ...MESSAGE_TIMES, ...messageTimes } }),
    [stores, options, locale, messages, timeZone, clock, messageTimes],
  );
  return (
    <UiContext value={ui}>
      {children}
      <SheetsOutlet state={stores.sheets} />
    </UiContext>
  );
}
