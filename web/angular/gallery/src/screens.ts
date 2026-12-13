/**
 * The screens of the gallery, in the order of its navigation. Each one is its own
 * address (`/en/sheets`), loaded as a whole page, so the gallery needs no router and
 * a test opens any state with one address.
 */
export interface GalleryScreen {
  /** The path under the base of the build; empty for the overview. */
  readonly slug: string;
  /** The name in the navigation. */
  readonly name: string;
  /** What the screen shows, on the overview. */
  readonly summary: string;
}

export const SCREENS: readonly GalleryScreen[] = [
  {
    slug: '',
    name: $localize`:@@gallery.screen.overview:Overview`,
    summary: $localize`:@@gallery.screen.overview.summary:The brand, the appearance and every screen of the gallery.`,
  },
  {
    slug: 'playground',
    name: $localize`:@@gallery.screen.playground:Playground`,
    summary: $localize`:@@gallery.screen.playground.summary:Every option of every component, live, with its code; the address keeps the choices.`,
  },
  {
    slug: 'layout',
    name: $localize`:@@gallery.screen.layout:Layout`,
    summary: $localize`:@@gallery.screen.layout.summary:Page header, phone fold, scroll row and term list.`,
  },
  {
    slug: 'sheets',
    name: $localize`:@@gallery.screen.sheets:Sheets`,
    summary: $localize`:@@gallery.screen.sheets.summary:Dialog, side sheet, bottom sheet and confirmation.`,
  },
  {
    slug: 'messages',
    name: $localize`:@@gallery.screen.messages:Messages`,
    summary: $localize`:@@gallery.screen.messages.summary:Floating messages: outcome, undo, warning, error, question, offline.`,
  },
  {
    slug: 'notices',
    name: $localize`:@@gallery.screen.notices:Notices`,
    summary: $localize`:@@gallery.screen.notices.summary:Every tone of a notice, in a page, as a banner and floating.`,
  },
  {
    slug: 'lists',
    name: $localize`:@@gallery.screen.lists:Lists`,
    summary: $localize`:@@gallery.screen.lists.summary:A list loading, empty, failed and with content; progress, a field error, the choices of a form, segmented controls and a table.`,
  },
  {
    slug: 'pager',
    name: $localize`:@@gallery.screen.pager:Pager`,
    summary: $localize`:@@gallery.screen.pager.summary:The first, a middle and the last page, one page, and many pages.`,
  },
  {
    slug: 'status',
    name: $localize`:@@gallery.screen.status:Status`,
    summary: $localize`:@@gallery.screen.status.summary:Every tone of the status chip, alone and in a list.`,
  },
  {
    slug: 'formats',
    name: $localize`:@@gallery.screen.formats:Formats`,
    summary: $localize`:@@gallery.screen.formats.summary:Dates and references as a reader sees them.`,
  },
  {
    slug: 'language',
    name: $localize`:@@gallery.screen.language:Language`,
    summary: $localize`:@@gallery.screen.language.summary:The language menu, compact and with the language's name.`,
  },
  {
    slug: 'copy',
    name: $localize`:@@gallery.screen.copy:Copy`,
    summary: $localize`:@@gallery.screen.copy.summary:Copy feedback, support codes and the countdown before a retry.`,
  },
  {
    slug: 'icons',
    name: $localize`:@@gallery.screen.icons:Icons`,
    summary: $localize`:@@gallery.screen.icons.summary:Every icon of the set, in the colour of the text.`,
  },
  {
    slug: 'agent-ui',
    name: $localize`:@@gallery.screen.agent:Agent interface`,
    summary: $localize`:@@gallery.screen.agent.summary:Every recorded conversation of the agent stream, as @keanui/agent-ui draws it.`,
  },
  {
    slug: 'home-ui',
    name: $localize`:@@gallery.screen.home:Home panel`,
    summary: $localize`:@@gallery.screen.home.summary:Home status, rooms, energy, activity and action confirmations.`,
  },
];
