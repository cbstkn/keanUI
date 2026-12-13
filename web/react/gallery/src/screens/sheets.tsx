/**
 * Dialogs and sheets: each opens from a button, as a bottom sheet on a phone, and says how it closed; the command
 * palette opens from its button or with Ctrl+K.
 */
import {
  type Command,
  CommandsTrigger,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Icon,
  PageHeader,
  type SheetProps,
  useSheets,
} from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

/** How a dialog of the gallery closed, in the words the page shows. */
const RESULTS = {
  cancelled: t('gallery.sheets.cancelled'),
  renamed: t('gallery.sheets.renamed'),
  created: t('gallery.sheets.created'),
  confirmed: t('gallery.sheets.confirmed'),
  none: t('gallery.sheets.none'),
};

/** A centred dialog with one field: renaming a record. */
export function RenameDialog({ data }: SheetProps<{ readonly name: string }, string>): ReactNode {
  return element(
    'gallery-rename-dialog',
    null,
    <DialogTitle>{t('gallery.sheets.rename.title')}</DialogTitle>,
    <DialogContent>
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.sheets.rename.name')}</span>
        <input className="keanu-input" defaultValue={data.name} autoComplete="off" />
      </label>
    </DialogContent>,
    <DialogActions>
      <DialogClose className="keanu-button" result={RESULTS.cancelled}>
        {t('gallery.cancel')}
      </DialogClose>
      <DialogClose className="keanu-button keanu-button-primary" result={RESULTS.renamed}>
        {t('gallery.sheets.rename.save')}
      </DialogClose>
    </DialogActions>,
  );
}

/** An editor at the right edge, the full height: a new record with a few fields, and a header with a close button. */
export function PlaceSheet(): ReactNode {
  return element(
    'gallery-place-sheet',
    null,
    <DialogHeader>
      <DialogTitle>{t('gallery.sheets.place.title')}</DialogTitle>
    </DialogHeader>,
    <DialogContent className="gallery-fields">
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.sheets.place.name')}</span>
        <input className="keanu-input" autoComplete="off" />
      </label>
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.sheets.place.kind')}</span>
        <select className="keanu-select" aria-describedby="place-kind-hint">
          <option>{t('gallery.sheets.place.office')}</option>
          <option>{t('gallery.sheets.place.depot')}</option>
          <option>{t('gallery.sheets.place.shop')}</option>
        </select>
        <span id="place-kind-hint" className="keanu-field-hint">
          {t('gallery.sheets.place.kindHint')}
        </span>
      </label>
      <label className="keanu-field">
        <span className="keanu-field-label">{t('gallery.sheets.place.notes')}</span>
        <textarea className="keanu-textarea" rows={3} />
      </label>
    </DialogContent>,
    <DialogActions>
      <DialogClose className="keanu-button" result={RESULTS.cancelled}>
        {t('gallery.cancel')}
      </DialogClose>
      <DialogClose className="keanu-button keanu-button-primary" result={RESULTS.created}>
        {t('gallery.sheets.place.create')}
      </DialogClose>
    </DialogActions>,
  );
}

/** Twelve synthetic commands in three groups: one cannot be run now, two show their shortcut. */
const COMMANDS: readonly Command[] = [
  { id: 'new-project', label: t('gallery.commands.newProject'), group: t('gallery.commands.projects'), hint: 'Ctrl+N', icon: 'add' },
  { id: 'open-project', label: t('gallery.commands.openProject'), group: t('gallery.commands.projects'), icon: 'document' },
  { id: 'archive-project', label: t('gallery.commands.archiveProject'), group: t('gallery.commands.projects'), disabled: true },
  { id: 'export', label: t('gallery.commands.export'), group: t('gallery.commands.projects'), icon: 'download' },
  { id: 'north', label: 'North 1', group: t('gallery.commands.places'), icon: 'location' },
  { id: 'riverside', label: 'Riverside 2', group: t('gallery.commands.places'), icon: 'location' },
  { id: 'harbour', label: 'Harbour front 3', group: t('gallery.commands.places'), icon: 'location' },
  { id: 'settings', label: t('gallery.commands.settings'), group: t('gallery.commands.account'), hint: 'Ctrl+,', icon: 'settings' },
  { id: 'language', label: t('gallery.commands.language'), group: t('gallery.commands.account'), icon: 'language' },
  { id: 'theme', label: t('gallery.commands.theme'), group: t('gallery.commands.account'), icon: 'dark-mode', keywords: ['theme'] },
  { id: 'help', label: t('gallery.commands.help'), group: t('gallery.commands.account'), icon: 'help' },
  { id: 'sign-out', label: t('gallery.commands.signOut'), group: t('gallery.commands.account'), icon: 'sign-out' },
];

/** The result of a dialog as the page says it; "no result" for Escape and the backdrop. */
function words(value: string | boolean | undefined): string {
  if (value === undefined) return RESULTS.none;
  if (typeof value === 'boolean') return value ? RESULTS.confirmed : RESULTS.cancelled;
  return value;
}

export function SheetsScreen(): ReactNode {
  const sheets = useSheets();
  /** How the last dialog closed, in words. */
  const [result, setResult] = useState('');
  const dialog = (): void => void sheets.openDialog(RenameDialog, { name: t('gallery.sheets.rename.value') }).closed.then((value) => setResult(words(value)));
  const sideSheet = (): void => void sheets.openSideSheet<{ readonly area: string }, string>(PlaceSheet, { area: 'north' }).closed.then((value) => setResult(words(value)));
  const confirm = (destructive: boolean): void => {
    const options = destructive
      ? {
          title: t('gallery.sheets.remove.title'),
          message: t('gallery.sheets.remove.message'),
          confirmLabel: t('gallery.sheets.remove.confirm'),
          destructive: true,
        }
      : {
          title: t('gallery.sheets.archive.title'),
          message: t('gallery.sheets.archive.message'),
          confirmLabel: t('gallery.sheets.archive.confirm'),
        };
    void sheets.confirm(options).then((value) => setResult(words(value)));
  };
  const chosen = (id: string): void => setResult(COMMANDS.find((command) => command.id === id)?.label ?? id);
  return element(
    'gallery-sheets',
    null,
    <PageHeader data-first-view="status" title={t('gallery.sheets.heading')} context={lookName(LOOK)} description={t('gallery.sheets.description')}>
      <button type="button" className="keanu-button keanu-button-primary" data-first-view="action" data-gallery-open="side-sheet" onClick={sideSheet}>
        {t('gallery.sheets.place.open')}
      </button>
    </PageHeader>,
    <p className="gallery-result" role="status">
      {result ? <span>{t('gallery.sheets.result', { INTERPOLATION: result })}</span> : null}
    </p>,
    <section className="gallery-section" aria-labelledby="dialog-heading">
      <h2 id="dialog-heading">{t('gallery.sheets.dialog')}</h2>
      <p className="gallery-note">{t('gallery.sheets.dialog.note')}</p>
      <button type="button" className="keanu-button" data-gallery-open="dialog" onClick={dialog}>
        {t('gallery.sheets.rename.open')}
      </button>
    </section>,
    <section className="gallery-section" aria-labelledby="side-heading">
      <h2 id="side-heading">{t('gallery.sheets.side')}</h2>
      <p className="gallery-note">{t('gallery.sheets.side.note')}</p>
      <button type="button" className="keanu-button" onClick={sideSheet}>
        {t('gallery.sheets.place.open')}
      </button>
    </section>,
    <section className="gallery-section" aria-labelledby="confirm-heading">
      <h2 id="confirm-heading">{t('gallery.sheets.confirm')}</h2>
      <p className="gallery-note">{t('gallery.sheets.confirm.note')}</p>
      <div className="gallery-row">
        <button type="button" className="keanu-button" data-gallery-open="confirmation" onClick={() => confirm(false)}>
          {t('gallery.sheets.archive.open')}
        </button>
        <button type="button" className="keanu-button" data-gallery-open="destructive" onClick={() => confirm(true)}>
          {t('gallery.sheets.remove.open')}
        </button>
      </div>
    </section>,
    <section className="gallery-section" aria-labelledby="commands-heading">
      <h2 id="commands-heading">{t('gallery.sheets.commands')}</h2>
      <p className="gallery-note">{t('gallery.sheets.commands.note')}</p>
      <CommandsTrigger commands={COMMANDS} onChosen={chosen} data-gallery-open="commands">
        <Icon name="search" />
        <span>{t('gallery.sheets.commands.open')}</span>
      </CommandsTrigger>
    </section>,
  );
}

// The catalogue shows the same synthetic examples as this screen.
export { COMMANDS, RESULTS };
