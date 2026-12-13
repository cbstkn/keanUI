'use client';
/**
 * Requires an explicit choice before an operation with lasting effects (`keanu-confirmation`, opened by
 * `useSheets().confirm`): the title, the message that describes the dialog, then cancel and the confirmation. Cancel
 * has the focus, so Enter never confirms by accident.
 */
import type { MouseEvent, ReactNode } from 'react';

import { preventClickThrough } from '../feedback/prevent-click-through.tsx';
import { host } from '../host.ts';
import { useText } from '../provider/texts.ts';
import { DialogActions, DialogContent, DialogTitle } from './dialog-parts.tsx';
import type { SheetProps } from './sheets.tsx';

/** What a confirmation asks; every word comes from the caller but the cancel button's. */
export interface ConfirmationOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  /** The cancel button; "Cancel" in the language of the page without it. */
  readonly cancelLabel?: string | undefined;
  /** Draws the confirmation in the danger colours of the brand. */
  readonly destructive?: boolean | undefined;
}

export function Confirmation({ data, close, id }: SheetProps<ConfirmationOptions, boolean>): ReactNode {
  const t = useText();
  const answer = (result: boolean) => (event: MouseEvent<HTMLButtonElement>) => {
    preventClickThrough(event.nativeEvent);
    close(result);
  };
  return host(
    'keanu-confirmation',
    {},
    <DialogTitle>{data.title}</DialogTitle>,
    <DialogContent id={`${id}-message`}>{data.message}</DialogContent>,
    <DialogActions>
      <button className="keanu-button" type="button" data-keanu-cancel="" onClick={answer(false)}>
        {data.cancelLabel || t('keanu.confirmation.cancel')}
      </button>
      <button className={`keanu-button keanu-button-primary${data.destructive ? ' keanu-button-danger' : ''}`} type="button" onClick={answer(true)}>
        {data.confirmLabel}
      </button>
    </DialogActions>,
  );
}
