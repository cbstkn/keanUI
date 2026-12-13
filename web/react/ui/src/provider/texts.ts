'use client';
/**
 * The texts of the components, from the catalogues of `@keanui/ui-core` through `Intl` only (D6), in the locale of the
 * tree and with the application's own words; and the feedback store of the tree (`KeanuFeedback`).
 */
import { type Feedback, message, type MessageId } from '@keanui/ui-core';
import { useCallback } from 'react';

import { useUi } from './context.ts';

/** A text of the components with its placeholders filled. */
export type Text = (id: MessageId, values?: Readonly<Record<string, string | number>>) => string;

export function useText(): Text {
  const { locale, messages } = useUi();
  return useCallback<Text>((id, values) => message(id, values, locale, messages), [locale, messages]);
}

/** The feedback store of the tree: the same methods as `KeanuFeedback`, from `createFeedback` of `@keanui/ui-core`. */
export function useFeedback(): Feedback {
  return useUi().feedback;
}

/** The locale of the nearest provider, for adapters using the application's language. */
export function useLocale(): string {
  return useUi().locale;
}
