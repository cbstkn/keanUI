import { DIALOG_DATA } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  type Command,
  KeanuCommandsTrigger,
  KeanuDialogActions,
  KeanuDialogClose,
  KeanuDialogContent,
  KeanuDialogHeader,
  KeanuDialogTitle,
  KeanuIcon,
  KeanuPageHeader,
  KeanuSheets,
} from '@keanui/ui';

import { LOOK, lookName } from '../look';

/** How a dialog of the gallery closed, in the words the page shows. */
const RESULTS = {
  cancelled: $localize`:@@gallery.sheets.cancelled:cancelled`,
  renamed: $localize`:@@gallery.sheets.renamed:renamed`,
  created: $localize`:@@gallery.sheets.created:created`,
  confirmed: $localize`:@@gallery.sheets.confirmed:confirmed`,
  none: $localize`:@@gallery.sheets.none:no result`,
};

/** A centred dialog with one field: renaming a record. */
@Component({
  selector: 'gallery-rename-dialog',
  imports: [KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 keanuDialogTitle i18n="@@gallery.sheets.rename.title">Rename the project</h2>
    <div keanuDialogContent>
      <label class="keanu-field"
        ><span class="keanu-field-label" i18n="@@gallery.sheets.rename.name">Name</span>
        <input class="keanu-input" [value]="data.name" autocomplete="off"
      /></label>
    </div>
    <div keanuDialogActions>
      <button type="button" class="keanu-button" [keanuDialogClose]="results.cancelled" i18n="@@gallery.cancel">Cancel</button>
      <button type="button" class="keanu-button keanu-button-primary" [keanuDialogClose]="results.renamed" i18n="@@gallery.sheets.rename.save">
        Save
      </button>
    </div>
  `,
})
export class RenameDialog {
  protected readonly results = RESULTS;
  protected readonly data = inject<{ name: string }>(DIALOG_DATA);
}

/** An editor at the right edge, the full height: a new record with a few fields, and a header with a close button. */
@Component({
  selector: 'gallery-place-sheet',
  imports: [KeanuDialogHeader, KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header keanuDialogHeader><h2 keanuDialogTitle i18n="@@gallery.sheets.place.title">New place</h2></header>
    <div keanuDialogContent class="gallery-fields">
      <label class="keanu-field"
        ><span class="keanu-field-label" i18n="@@gallery.sheets.place.name">Name</span> <input class="keanu-input" autocomplete="off"
      /></label>
      <label class="keanu-field"
        ><span class="keanu-field-label" i18n="@@gallery.sheets.place.kind">Kind</span>
        <select class="keanu-select" aria-describedby="place-kind-hint">
          <option i18n="@@gallery.sheets.place.office">Office</option>
          <option i18n="@@gallery.sheets.place.depot">Depot</option>
          <option i18n="@@gallery.sheets.place.shop">Shop</option>
        </select>
        <span id="place-kind-hint" class="keanu-field-hint" i18n="@@gallery.sheets.place.kindHint">Where the team works from.</span>
      </label>
      <label class="keanu-field"
        ><span class="keanu-field-label" i18n="@@gallery.sheets.place.notes">Notes</span> <textarea class="keanu-textarea" rows="3"></textarea
      ></label>
    </div>
    <div keanuDialogActions>
      <button type="button" class="keanu-button" [keanuDialogClose]="results.cancelled" i18n="@@gallery.cancel">Cancel</button>
      <button type="button" class="keanu-button keanu-button-primary" [keanuDialogClose]="results.created" i18n="@@gallery.sheets.place.create">
        Create
      </button>
    </div>
  `,
})
export class PlaceSheet {
  protected readonly results = RESULTS;
  protected readonly data = inject<{ area: string }>(DIALOG_DATA);
}

/** Twelve synthetic commands in three groups: one cannot be run now, two show their shortcut. */
const COMMANDS: readonly Command[] = [
  { id: 'new-project', label: $localize`:@@gallery.commands.newProject:New project`, group: $localize`:@@gallery.commands.projects:Projects`, hint: 'Ctrl+N', icon: 'add' },
  { id: 'open-project', label: $localize`:@@gallery.commands.openProject:Open a project`, group: $localize`:@@gallery.commands.projects:Projects`, icon: 'document' },
  { id: 'archive-project', label: $localize`:@@gallery.commands.archiveProject:Archive the project`, group: $localize`:@@gallery.commands.projects:Projects`, disabled: true },
  { id: 'export', label: $localize`:@@gallery.commands.export:Export the list`, group: $localize`:@@gallery.commands.projects:Projects`, icon: 'download' },
  { id: 'north', label: 'North 1', group: $localize`:@@gallery.commands.places:Places`, icon: 'location' },
  { id: 'riverside', label: 'Riverside 2', group: $localize`:@@gallery.commands.places:Places`, icon: 'location' },
  { id: 'harbour', label: 'Harbour front 3', group: $localize`:@@gallery.commands.places:Places`, icon: 'location' },
  { id: 'settings', label: $localize`:@@gallery.commands.settings:Settings`, group: $localize`:@@gallery.commands.account:Account`, hint: 'Ctrl+,', icon: 'settings' },
  { id: 'language', label: $localize`:@@gallery.commands.language:Language`, group: $localize`:@@gallery.commands.account:Account`, icon: 'language' },
  { id: 'theme', label: $localize`:@@gallery.commands.theme:Dark appearance`, group: $localize`:@@gallery.commands.account:Account`, icon: 'dark-mode', keywords: ['theme'] },
  { id: 'help', label: $localize`:@@gallery.commands.help:Help`, group: $localize`:@@gallery.commands.account:Account`, icon: 'help' },
  { id: 'sign-out', label: $localize`:@@gallery.commands.signOut:Sign out`, group: $localize`:@@gallery.commands.account:Account`, icon: 'sign-out' },
];

/**
 * Dialogs and sheets: each opens from a button, as a bottom sheet on a phone, and says how it closed; the command
 * palette opens from its button or with Ctrl+K.
 */
@Component({
  selector: 'gallery-sheets',
  imports: [KeanuPageHeader, KeanuCommandsTrigger, KeanuIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Dialogs and sheets"
      i18n-title="@@gallery.sheets.heading"
      [context]="lookName"
      description="Each opens from its button; on a phone each is a bottom sheet. Escape and the backdrop close them."
      i18n-description="@@gallery.sheets.description"
    >
      <button
        type="button"
        class="keanu-button keanu-button-primary"
        data-first-view="action"
        data-gallery-open="side-sheet"
        (click)="sideSheet()"
        i18n="@@gallery.sheets.place.open"
      >New place</button
      >
    </keanu-page-header>
    <p class="gallery-result" role="status">
      @if (result(); as result) {
        <span i18n="@@gallery.sheets.result">Closed with: {{ result }}</span>
      }
    </p>
    <section class="gallery-section" aria-labelledby="dialog-heading">
      <h2 id="dialog-heading" i18n="@@gallery.sheets.dialog">Dialog</h2>
      <p class="gallery-note" i18n="@@gallery.sheets.dialog.note">520 px wide in the centre from 600 px up.</p>
      <button type="button" class="keanu-button" data-gallery-open="dialog" (click)="dialog()" i18n="@@gallery.sheets.rename.open">
        Rename the project
      </button>
    </section>
    <section class="gallery-section" aria-labelledby="side-heading">
      <h2 id="side-heading" i18n="@@gallery.sheets.side">Side sheet</h2>
      <p class="gallery-note" i18n="@@gallery.sheets.side.note">480 px wide at the right edge, the full height, with a close button in its header.</p>
      <button type="button" class="keanu-button" (click)="sideSheet()" i18n="@@gallery.sheets.place.open">New place</button>
    </section>
    <section class="gallery-section" aria-labelledby="confirm-heading">
      <h2 id="confirm-heading" i18n="@@gallery.sheets.confirm">Confirmation</h2>
      <p class="gallery-note" i18n="@@gallery.sheets.confirm.note">An alert dialog with the cancel button focused.</p>
      <div class="gallery-row">
        <button type="button" class="keanu-button" data-gallery-open="confirmation" (click)="confirm(false)" i18n="@@gallery.sheets.archive.open">
          Archive the project
        </button>
        <button type="button" class="keanu-button" data-gallery-open="destructive" (click)="confirm(true)" i18n="@@gallery.sheets.remove.open">
          Remove the item
        </button>
      </div>
    </section>
    <section class="gallery-section" aria-labelledby="commands-heading">
      <h2 id="commands-heading" i18n="@@gallery.sheets.commands">Command palette</h2>
      <p class="gallery-note" i18n="@@gallery.sheets.commands.note">Opens from its button or with Ctrl+K (⌘K on a Mac); type to filter, the arrows to move, Enter to choose.</p>
      <button type="button" class="keanu-button" keanuCommands data-gallery-open="commands" [commands]="commands" (chosen)="chosen($event)">
        <keanu-icon name="search" />
        <span i18n="@@gallery.sheets.commands.open">Search the commands</span>
      </button>
    </section>
  `,
})
export class SheetsScreen {
  private readonly sheets = inject(KeanuSheets);
  protected readonly lookName = lookName(inject(LOOK));
  /** How the last dialog closed, in words. */
  protected readonly result = signal('');
  protected readonly commands = COMMANDS;

  protected chosen(id: string): void {
    this.result.set(COMMANDS.find((command) => command.id === id)?.label ?? id);
  }

  protected dialog(): void {
    this.sheets
      .openDialog<string, { name: string }, RenameDialog>(RenameDialog, { name: $localize`:@@gallery.sheets.rename.value:Sample project` })
      .closed.subscribe((value) => this.result.set(this.words(value)));
  }

  protected sideSheet(): void {
    this.sheets
      .openSideSheet<string, { area: string }, PlaceSheet>(PlaceSheet, { area: 'north' })
      .closed.subscribe((value) => this.result.set(this.words(value)));
  }

  protected confirm(destructive: boolean): void {
    const options = destructive
      ? {
          title: $localize`:@@gallery.sheets.remove.title:Remove the item?`,
          message: $localize`:@@gallery.sheets.remove.message:The item will be removed from the draft.`,
          confirmLabel: $localize`:@@gallery.sheets.remove.confirm:Remove`,
          destructive: true,
        }
      : {
          title: $localize`:@@gallery.sheets.archive.title:Archive the project?`,
          message: $localize`:@@gallery.sheets.archive.message:An archived project stays readable and can be restored.`,
          confirmLabel: $localize`:@@gallery.sheets.archive.confirm:Archive`,
        };
    this.sheets.confirm(options).closed.subscribe((value) => this.result.set(this.words(value)));
  }

  /** The result of a dialog as the page says it; "no result" for Escape and the backdrop. */
  private words(value: string | boolean | undefined): string {
    if (value === undefined) return RESULTS.none;
    if (typeof value === 'boolean') return value ? RESULTS.confirmed : RESULTS.cancelled;
    return value;
  }
}

// The catalogue shows the same synthetic examples as this screen.
export { COMMANDS, RESULTS };
