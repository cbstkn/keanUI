'use client';
/**
 * `useSheets()`: the opener of dialogs and sheets of the provider's tree (`KeanuSheets`), with the application's width
 * and density as defaults, and `confirm` for a confirmation.
 */
import { useUi } from '../provider/context.ts';
import { Confirmation, type ConfirmationOptions } from './confirmation.tsx';
import { type Sheets, sheetsOf } from './sheets.tsx';

export interface SheetsWithConfirm extends Sheets {
  /**
   * Asks for an explicit choice before an operation with lasting effects: an alert dialog with the cancel button
   * focused. Resolves `true` for the confirmation, `false` for cancel and nothing for Escape or the backdrop.
   */
  confirm(options: ConfirmationOptions): Promise<boolean | undefined>;
}

export function useSheets(): SheetsWithConfirm {
  const { sheets, options } = useUi();
  const defaults = { width: options.width, density: options.density };
  const opener = sheetsOf(sheets, defaults);
  return {
    ...opener,
    confirm(confirmation) {
      const id = sheets.nextId('keanu-confirmation');
      return opener.openDialog(Confirmation, confirmation, {
        id,
        role: 'alertdialog',
        autoFocus: '[data-keanu-cancel]',
        ariaDescribedBy: `${id}-message`,
      }).closed;
    },
  };
}
