import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { KeanuPreventClickThrough } from '../feedback/prevent-click-through';
import { KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogTitle } from './dialog-parts';

/** What a confirmation asks; every word comes from the caller but the cancel button's. */
export interface ConfirmationOptions {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  /** The cancel button; "Cancel" in the language of the page without it. */
  readonly cancelLabel?: string;
  /** Draws the confirmation in the danger colours of the brand. */
  readonly destructive?: boolean;
}

/** Requires an explicit choice before an operation with lasting effects (`KeanuSheets.confirm`). */
@Component({
  selector: 'keanu-confirmation',
  imports: [KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose, KeanuPreventClickThrough],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 keanuDialogTitle>{{ data.title }}</h2>
    <div keanuDialogContent [id]="ref.id + '-message'">{{ data.message }}</div>
    <div keanuDialogActions>
      <button class="keanu-button" type="button" data-keanu-cancel [keanuDialogClose]="false" keanuPreventClickThrough>
        @if (data.cancelLabel) {
          {{ data.cancelLabel }}
        } @else {
          <ng-container i18n="@@keanu.confirmation.cancel">Cancel</ng-container>
        }
      </button>
      <button
        class="keanu-button keanu-button-primary"
        type="button"
        [class.keanu-button-danger]="data.destructive"
        [keanuDialogClose]="true"
        keanuPreventClickThrough
      >
        {{ data.confirmLabel }}
      </button>
    </div>
  `,
})
export class KeanuConfirmation {
  protected readonly data = inject<ConfirmationOptions>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean, KeanuConfirmation>>(DialogRef);
}
