'use client';
/**
 * A date or an instant as text in the locale and the time zone of its tree (`KeanuDatePipe`): `<DateText
 * value={project.created} withTime />`. "n/a" for a missing value, in the language of the tree.
 */
import { formatDate } from '@keanui/ui-core';
import type { ReactNode } from 'react';

import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';

export interface DateTextProps {
  readonly value: string | null | undefined;
  readonly withTime?: boolean | undefined;
  /** A zone for this value over the zone of the application. */
  readonly timeZone?: string | undefined;
}

export function DateText({ value, withTime = false, timeZone }: DateTextProps): ReactNode {
  const { locale, timeZone: page } = useUi();
  const text = useText();
  if (!value) return text('keanu.format.missing');
  return formatDate(value, locale, withTime, timeZone, page);
}
