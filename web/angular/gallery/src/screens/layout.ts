import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { KeanuDatePipe, KeanuPageHeader, KeanuPhoneFold, KeanuScrollRow, KeanuSidebar, type SidebarNavigation, type SidebarSection } from '@keanui/ui';

import { LOOK, lookName, screenHref } from '../look';

/** The navigation of a sample application: three sections, two counts, the projects current. */
const SIDEBAR: readonly SidebarSection[] = [
  {
    label: $localize`:@@gallery.layout.sidebar.work:Work`,
    items: [
      { id: 'inbox', label: $localize`:@@gallery.layout.sidebar.inbox:Inbox`, icon: 'inbox', href: '#inbox', count: 12 },
      { id: 'projects', label: $localize`:@@gallery.layout.sidebar.projects:Projects`, icon: 'document', href: '#projects' },
      { id: 'calendar', label: $localize`:@@gallery.layout.sidebar.calendar:Calendar`, icon: 'calendar', href: '#calendar', count: 3 },
    ],
  },
  {
    label: $localize`:@@gallery.layout.sidebar.team:Team`,
    items: [
      { id: 'people', label: $localize`:@@gallery.layout.sidebar.people:People`, icon: 'people', href: '#people' },
      { id: 'places', label: $localize`:@@gallery.layout.sidebar.places:Places`, icon: 'location', href: '#places' },
    ],
  },
  { items: [{ id: 'settings', label: $localize`:@@gallery.layout.sidebar.settings:Settings`, icon: 'settings', href: '#settings' }] },
];

/** The sections of the sample project, a row of tabs longer than a phone is wide. */
const TABS = [
  { id: 'summary', name: $localize`:@@gallery.layout.tab.summary:Summary` },
  { id: 'members', name: $localize`:@@gallery.layout.tab.members:Members` },
  { id: 'schedule', name: $localize`:@@gallery.layout.tab.schedule:Schedule` },
  { id: 'documents', name: $localize`:@@gallery.layout.tab.documents:Documents` },
  { id: 'deliveries', name: $localize`:@@gallery.layout.tab.deliveries:Deliveries` },
  { id: 'reports', name: $localize`:@@gallery.layout.tab.reports:Reports` },
  { id: 'settings', name: $localize`:@@gallery.layout.tab.settings:Settings` },
] as const;

/** The parts of a screen's layout: its header, what a phone folds, a row of tabs, a list of terms. */
@Component({
  selector: 'gallery-layout',
  imports: [KeanuPageHeader, KeanuPhoneFold, KeanuScrollRow, KeanuDatePipe, KeanuSidebar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="Layout"
      i18n-title="@@gallery.layout.heading"
      [context]="lookName"
      description="The header of a screen with its context, its description and two actions; where a phone has no room, the actions go under the title."
      i18n-description="@@gallery.layout.description"
    >
      <button type="button" class="keanu-button" i18n="@@gallery.layout.export">Export</button>
      <button type="button" class="keanu-button keanu-button-primary" data-first-view="action" i18n="@@gallery.layout.new">
        New project
      </button>
    </keanu-page-header>

    <section class="gallery-section" aria-labelledby="fold-heading">
      <h2 id="fold-heading" i18n="@@gallery.layout.fold">Phone fold</h2>
      <p class="gallery-note" i18n="@@gallery.layout.fold.note">Closed on a phone, open and without its summary on a wider screen.</p>
      <details keanuPhoneFold class="gallery-fold" data-gallery="fold">
        <summary i18n="@@gallery.layout.filters">Filters</summary>
        <div class="gallery-fields gallery-filters">
          <label class="keanu-field"
            ><span class="keanu-field-label" i18n="@@gallery.layout.state">State</span>
            <select class="keanu-select">
              <option i18n="@@gallery.layout.state.any">Any</option>
              <option i18n="@@gallery.layout.state.open">Open</option>
              <option i18n="@@gallery.layout.state.closed">Closed</option>
            </select>
          </label>
          <label class="gallery-check"
            ><input type="checkbox" /><span i18n="@@gallery.layout.mine">Only mine</span></label
          >
        </div>
      </details>
    </section>

    <section class="gallery-section" aria-labelledby="row-heading">
      <h2 id="row-heading" i18n="@@gallery.layout.row">Scroll row</h2>
      <p class="gallery-note" i18n="@@gallery.layout.row.note">
        A row of tabs that scrolls sideways, fading only the ends that hide more.
      </p>
      <nav keanuScrollRow class="gallery-tabs" data-gallery="tabs" aria-label="Sections of the sample project" i18n-aria-label="@@gallery.layout.row.label">
        @for (tab of tabs; track tab.id) {
          <a [href]="href(tab.id)" [attr.aria-current]="tab.id === current ? 'page' : null">{{ tab.name }}</a>
        }
      </nav>
    </section>

    <section class="gallery-section" aria-labelledby="terms-heading">
      <h2 id="terms-heading" i18n="@@gallery.layout.terms">Term list</h2>
      <dl class="gallery-terms">
        <dt i18n="@@gallery.layout.reference">Reference</dt>
        <dd>PRJ-2026-0042</dd>
        <dt i18n="@@gallery.layout.owner">Owner</dt>
        <dd>Sample Team North</dd>
        <dt i18n="@@gallery.layout.created">Created</dt>
        <dd>{{ '2026-10-05' | keanuDate }}</dd>
        <dt i18n="@@gallery.layout.address">Address for replies</dt>
        <dd>replies.sample-team-north&#64;example.org</dd>
      </dl>
    </section>

    <section class="gallery-section" aria-labelledby="sidebar-heading">
      <h2 id="sidebar-heading" i18n="@@gallery.layout.sidebar">Sidebar</h2>
      <p class="gallery-note" i18n="@@gallery.layout.sidebar.note">With its labels, and folded to a rail of icons from 600 px up; on a phone always the whole width.</p>
      <div class="gallery-row" data-gallery="sidebars">
        <keanu-sidebar label="Main" i18n-label="@@gallery.layout.sidebar.label" [sections]="sidebar" [current]="chosen()" [(collapsed)]="open" headingLevel="3" (navigate)="choose($event)" />
        <keanu-sidebar
          label="Main, folded"
          i18n-label="@@gallery.layout.sidebar.folded"
          [sections]="sidebar"
          [current]="chosen()"
          [(collapsed)]="folded"
          headingLevel="3"
          (navigate)="choose($event)"
        />
      </div>
    </section>
  `,
})
export class LayoutScreen {
  protected readonly sidebar = SIDEBAR;
  protected readonly chosen = signal('projects');
  protected readonly open = signal(false);
  protected readonly folded = signal(true);

  /** The gallery stays on its screen: the chosen item becomes the current one. */
  protected choose(navigation: SidebarNavigation): void {
    navigation.event.preventDefault();
    this.chosen.set(navigation.item.id);
  }

  private readonly look = inject(LOOK);
  protected readonly lookName = lookName(this.look);
  protected readonly tabs = TABS;
  /** The tab of the address; the sixth, so that a phone has tabs hidden on both sides. */
  protected readonly current = new URLSearchParams(location.search).get('tab') ?? 'reports';

  protected href(tab: string): string {
    return screenHref('layout', this.look, { tab });
  }
}

// The catalogue shows the same synthetic examples as this screen.
export { SIDEBAR, TABS };
