/**
 * The code of the preview for a choice, in JSX: the component with the props that differ from their default, in the
 * order of the controls, and the synthetic texts it shows, so the code is what a project would write. The texts come
 * from `text`, in the language of the page (`t` of texts.ts), so that a test reads them from a catalogue too.
 */
import type { TextId } from '../texts.ts';
import { changed, type Choice, valueOf } from './options.ts';

/** The texts of the preview, by their use. */
export const TEXTS = {
  projects: 'gallery.playground.text.projects',
  projectsContext: 'gallery.playground.text.projectsContext',
  projectsDescription: 'gallery.playground.text.projectsDescription',
  newProject: 'gallery.playground.text.newProject',
  filters: 'gallery.playground.text.filters',
  noticeHeading: 'gallery.playground.text.noticeHeading',
  noticeMessage: 'gallery.playground.text.noticeMessage',
  retry: 'gallery.playground.text.retry',
  addProject: 'gallery.playground.text.addProject',
  approved: 'gallery.playground.text.approved',
  waiting: 'gallery.playground.text.waiting',
  rejected: 'gallery.playground.text.rejected',
  pagerLabel: 'gallery.playground.text.pagerLabel',
  saved: 'gallery.playground.text.saved',
  unavailable: 'gallery.playground.text.unavailable',
  projectName: 'gallery.sheets.rename.value',
} as const satisfies Readonly<Record<string, TextId>>;

export type Text = (id: TextId) => string;

/** ` key="value"` for each prop that differs from its default, in the order of the controls. */
function props(choice: Choice, skip: readonly string[] = []): string {
  return changed(choice)
    .filter(([key]) => !skip.includes(key))
    .map(([key, value]) => ` ${key}="${value}"`)
    .join('');
}

/** The options of a dialog or a sheet, as the configuration of the call. */
function config(choice: Choice): string {
  const entries = changed(choice).map(([key, value]) => `${key}: '${value}'`);
  return entries.length ? `, { ${entries.join(', ')} }` : '';
}

/** A text inside a TypeScript string in single quotes. */
const quoted = (text: string): string => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** A text as the value of a JSX attribute in double quotes. */
const attribute = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
/** A text as JSX children: the characters JSX reads as code, as expressions of themselves. */
const words = (text: string): string => text.replace(/[{}<>]/g, (character) => `{'${character}'}`);

/** The code of a choice. */
export function codeOf(choice: Choice, text: Text): string {
  const t = (key: keyof typeof TEXTS): string => text(TEXTS[key]);
  switch (choice.component) {
    case 'button':
      return [
        `<Button type="button" className="keanu-button-primary" icon="add"${props(choice)}>${words(t('newProject'))}</Button>`,
        `<Button type="button" icon="filter"${props(choice)}>${words(t('filters'))}</Button>`,
      ].join('\n');
    case 'page-header': {
      const details = valueOf(choice, 'details') === 'on' ? ' phoneDetails' : '';
      return [
        `<PageHeader title="${attribute(t('projects'))}" context="${attribute(t('projectsContext'))}" description="${attribute(t('projectsDescription'))}"${props(choice, ['details'])}${details}>`,
        `  <Button type="button" icon="filter">${words(t('filters'))}</Button>`,
        `  <Button type="button" className="keanu-button-primary" icon="add">${words(t('newProject'))}</Button>`,
        `</PageHeader>`,
      ].join('\n');
    }
    case 'notice': {
      const heading = valueOf(choice, 'heading') === 'on' ? ` heading="${attribute(t('noticeHeading'))}"` : '';
      const dismissible = valueOf(choice, 'surface') === 'toast' ? ' dismissible' : '';
      return [
        `<Notice tone="warning"${props(choice, ['heading'])}${heading} message="${attribute(t('noticeMessage'))}"${dismissible}>`,
        `  <button type="button" className="keanu-button">${words(t('retry'))}</button>`,
        `</Notice>`,
      ].join('\n');
    }
    case 'empty-state': {
      const open = `<EmptyState kind="first-use"${props(choice, ['action'])}`;
      if (valueOf(choice, 'action') === 'off') return `${open} />`;
      return [
        `${open}>`,
        `  <Button type="button" className="keanu-button-primary" icon="add">${words(t('addProject'))}</Button>`,
        `</EmptyState>`,
      ].join('\n');
    }
    case 'status-chip':
      return [
        `<StatusChip tone="positive"${props(choice)}>${words(t('approved'))}</StatusChip>`,
        `<StatusChip tone="attention"${props(choice)}>${words(t('waiting'))}</StatusChip>`,
        `<StatusChip tone="critical"${props(choice)}>${words(t('rejected'))}</StatusChip>`,
      ].join('\n');
    case 'language-menu': {
      const labelled = valueOf(choice, 'label') === 'name' ? ' labelled' : '';
      const flags = valueOf(choice, 'flags') === 'off' ? ' flags={false}' : '';
      return `<LanguageMenu${props(choice, ['label', 'flags'])}${labelled}${flags} />`;
    }
    case 'pager':
      return [
        `<Pager label="${attribute(t('pagerLabel'))}" page={page} onPageChange={setPage} size={size} onSizeChange={setSize} total={143} sizes={[10, 25, 50]}`,
        `  top={heading}${props(choice)} />`,
      ].join('\n');
    case 'messages':
      return [
        `<Messages${props(choice)} />`,
        ``,
        `feedback.success('${quoted(t('saved'))}');`,
        `feedback.report('GET /projects', { kind: 'unavailable', code: 'GA-7F3A', message: '${quoted(t('unavailable'))}', deadline: null });`,
      ].join('\n');
    case 'dialog':
      return `sheets.openDialog(RenameDialog, { name: '${quoted(t('projectName'))}' }${config(choice)});`;
    case 'side-sheet':
      return `sheets.openSideSheet(PlaceSheet, { area: 'north' }${config(choice)});`;
  }
}
