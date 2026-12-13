/**
 * The synthetic texts the preview shows, in the language of the page, and the
 * Angular template (or the call) that draws the preview for a choice: the inputs that
 * differ from their default, in the order of the controls, so the code is what a
 * project would write.
 */
import { changed, type Choice, valueOf } from './options';

export const TEXTS = {
  projects: $localize`:@@gallery.playground.text.projects:Projects`,
  projectsContext: $localize`:@@gallery.playground.text.projectsContext:North / Sample`,
  projectsDescription: $localize`:@@gallery.playground.text.projectsDescription:Every project of the team, newest first.`,
  newProject: $localize`:@@gallery.playground.text.newProject:New project`,
  filters: $localize`:@@gallery.playground.text.filters:Filters`,
  noticeHeading: $localize`:@@gallery.playground.text.noticeHeading:Import incomplete`,
  noticeMessage: $localize`:@@gallery.playground.text.noticeMessage:Two rows were not saved. Check them and try again.`,
  retry: $localize`:@@gallery.playground.text.retry:Try again`,
  addProject: $localize`:@@gallery.playground.text.addProject:Add a project`,
  approved: $localize`:@@gallery.playground.text.approved:Approved`,
  waiting: $localize`:@@gallery.playground.text.waiting:Waiting`,
  rejected: $localize`:@@gallery.playground.text.rejected:Rejected`,
  pagerLabel: $localize`:@@gallery.playground.text.pagerLabel:Pages of the projects`,
  saved: $localize`:@@gallery.playground.text.saved:Draft saved.`,
  unavailable: $localize`:@@gallery.playground.text.unavailable:The service does not answer. Try again in a few minutes.`,
  projectName: $localize`:@@gallery.sheets.rename.value:Sample project`,
};

/** ` key="value"` for each input that differs from its default, in the order of the controls. */
function inputs(choice: Choice, skip: readonly string[] = []): string {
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

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
/** A text inside a TypeScript string in single quotes. */
const quoted = (text: string): string => text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** The code of a choice. */
export function codeOf(choice: Choice): string {
  const t = TEXTS;
  switch (choice.component) {
    case 'button':
      return [
        `<button type="button" keanuButton class="keanu-button-primary" icon="add"${inputs(choice)}>${t.newProject}</button>`,
        `<button type="button" keanuButton icon="filter"${inputs(choice)}>${t.filters}</button>`,
      ].join('\n');
    case 'page-header': {
      const details = valueOf(choice, 'details') === 'on' ? ' phoneDetails' : '';
      return [
        `<keanu-page-header title="${escape(t.projects)}" context="${escape(t.projectsContext)}" description="${escape(t.projectsDescription)}"${inputs(choice, ['details'])}${details}>`,
        `  <button type="button" keanuButton icon="filter">${t.filters}</button>`,
        `  <button type="button" keanuButton class="keanu-button-primary" icon="add">${t.newProject}</button>`,
        `</keanu-page-header>`,
      ].join('\n');
    }
    case 'notice': {
      const heading = valueOf(choice, 'heading') === 'on' ? ` heading="${escape(t.noticeHeading)}"` : '';
      const dismissible = valueOf(choice, 'surface') === 'toast' ? ' dismissible' : '';
      return [
        `<keanu-notice tone="warning"${inputs(choice, ['heading'])}${heading} message="${escape(t.noticeMessage)}"${dismissible}>`,
        `  <button type="button" class="keanu-button">${t.retry}</button>`,
        `</keanu-notice>`,
      ].join('\n');
    }
    case 'empty-state': {
      const open = `<keanu-empty-state kind="first-use"${inputs(choice, ['action'])}`;
      if (valueOf(choice, 'action') === 'off') return `${open} />`;
      return [
        `${open}>`,
        `  <button type="button" keanuButton class="keanu-button-primary" icon="add">${t.addProject}</button>`,
        `</keanu-empty-state>`,
      ].join('\n');
    }
    case 'status-chip':
      return [
        `<keanu-status-chip tone="positive"${inputs(choice)}>${t.approved}</keanu-status-chip>`,
        `<keanu-status-chip tone="attention"${inputs(choice)}>${t.waiting}</keanu-status-chip>`,
        `<keanu-status-chip tone="critical"${inputs(choice)}>${t.rejected}</keanu-status-chip>`,
      ].join('\n');
    case 'pager':
      return [
        `<keanu-pager label="${escape(t.pagerLabel)}" [(page)]="page" [(size)]="size" [total]="143" [sizes]="[10, 25, 50]"`,
        `  [top]="heading"${inputs(choice)} />`,
      ].join('\n');
    case 'language-menu': {
      const labelled = valueOf(choice, 'label') === 'name' ? ' labelled' : '';
      const flags = valueOf(choice, 'flags') === 'off' ? ' [flags]="false"' : '';
      return `<keanu-language-menu${inputs(choice, ['label', 'flags'])}${labelled}${flags} />`;
    }
    case 'messages':
      return [
        `<keanu-messages${inputs(choice)} />`,
        ``,
        `feedback.success('${quoted(t.saved)}');`,
        `feedback.report('GET /projects', { kind: 'unavailable', code: 'GA-7F3A', message: '${quoted(t.unavailable)}', deadline: null });`,
      ].join('\n');
    case 'dialog':
      return `sheets.openDialog(RenameDialog, { name: '${quoted(t.projectName)}' }${config(choice)});`;
    case 'side-sheet':
      return `sheets.openSideSheet(PlaceSheet, { area: 'north' }${config(choice)});`;
  }
}
