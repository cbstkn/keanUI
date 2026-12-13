'use client';
/** `displayReference` as text in the language of its tree (`KeanuReferencePipe`): `<ReferenceText value={id} person={me} />`. */
import type { ReactNode } from 'react';

import { useUi } from '../provider/context.ts';
import { displayReference, type KnownPerson } from './reference.ts';

export interface ReferenceTextProps {
  readonly value: string | null | undefined;
  readonly person?: KnownPerson | null | undefined;
}

export function ReferenceText({ value, person }: ReferenceTextProps): ReactNode {
  const { locale, messages } = useUi();
  return displayReference(value, person, locale, messages);
}
