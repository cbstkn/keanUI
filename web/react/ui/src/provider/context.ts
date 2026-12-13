'use client';
/**
 * What a tree of components shares (D5): the options of the application, the locale and its texts, the time zone,
 * the message times, the clock, the feedback store, the tooltip group and the input modality. One `UiProvider` holds
 * it per tree, so nothing is a module singleton and two trees never share a store.
 */
import type { Clock, Feedback, MessageId, MessageTimes, Store, TooltipGroup, UiOptions } from '@keanui/ui-core';
import { createContext, use } from 'react';

import type { Modality } from '../bindings/modality.ts';
import type { Voice } from '../feedback/voice.ts';
import type { SheetsState } from '../sheet/sheets.tsx';

export interface Ui {
  readonly options: UiOptions;
  readonly locale: string;
  /** The application's own words for some texts of the components. */
  readonly messages: Partial<Readonly<Record<MessageId, string>>>;
  /** The zone instants are shown in; the device's without it. */
  readonly timeZone: string | undefined;
  readonly messageTimes: MessageTimes;
  readonly clock: Clock;
  readonly feedback: Feedback;
  readonly tooltips: TooltipGroup;
  readonly modality: Store<Modality>;
  /** The live regions of the messages, lent to the notices of the page. */
  readonly voice: Voice;
  /** The dialogs and sheets open in the tree. */
  readonly sheets: SheetsState;
}

export const UiContext = createContext<Ui | null>(null);

/** What the provider around the component holds; outside one, an error that names it. */
export function useUi(): Ui {
  const ui = use(UiContext);
  if (!ui) throw new Error('A component of @keanui/ui-react was rendered outside <UiProvider>: wrap the application in one.');
  return ui;
}
