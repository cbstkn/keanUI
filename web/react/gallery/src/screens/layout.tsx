/** The parts of a screen's layout: its header, what a phone folds, a row of tabs, a list of terms. */
import { DateText, PageHeader, PhoneFold, ScrollRow, Sidebar, type SidebarItem, type SidebarSection } from '@keanui/ui-react';
import { type MouseEvent, type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName, screenHref } from '../look.ts';
import { t } from '../texts.ts';

/** The navigation of a sample application: three sections, two counts, the projects current. */
const SIDEBAR: readonly SidebarSection[] = [
  {
    label: t('gallery.layout.sidebar.work'),
    items: [
      { id: 'inbox', label: t('gallery.layout.sidebar.inbox'), icon: 'inbox', href: '#inbox', count: 12 },
      { id: 'projects', label: t('gallery.layout.sidebar.projects'), icon: 'document', href: '#projects' },
      { id: 'calendar', label: t('gallery.layout.sidebar.calendar'), icon: 'calendar', href: '#calendar', count: 3 },
    ],
  },
  {
    label: t('gallery.layout.sidebar.team'),
    items: [
      { id: 'people', label: t('gallery.layout.sidebar.people'), icon: 'people', href: '#people' },
      { id: 'places', label: t('gallery.layout.sidebar.places'), icon: 'location', href: '#places' },
    ],
  },
  { items: [{ id: 'settings', label: t('gallery.layout.sidebar.settings'), icon: 'settings', href: '#settings' }] },
];

/** The sections of the sample project, a row of tabs longer than a phone is wide. */
const TABS = [
  { id: 'summary', name: t('gallery.layout.tab.summary') },
  { id: 'members', name: t('gallery.layout.tab.members') },
  { id: 'schedule', name: t('gallery.layout.tab.schedule') },
  { id: 'documents', name: t('gallery.layout.tab.documents') },
  { id: 'deliveries', name: t('gallery.layout.tab.deliveries') },
  { id: 'reports', name: t('gallery.layout.tab.reports') },
  { id: 'settings', name: t('gallery.layout.tab.settings') },
] as const;

/** The tab of the address; the sixth, so that a phone has tabs hidden on both sides. */
const CURRENT = new URLSearchParams(location.search).get('tab') ?? 'reports';

export function LayoutScreen(): ReactNode {
  const [chosen, setChosen] = useState('projects');
  const [open, setOpen] = useState(false);
  const [folded, setFolded] = useState(true);
  /** The gallery stays on its screen: the chosen item becomes the current one. */
  const choose = (item: SidebarItem, event: MouseEvent<HTMLAnchorElement>): void => {
    event.preventDefault();
    setChosen(item.id);
  };
  return element(
    'gallery-layout',
    null,
    <PageHeader data-first-view="status" title={t('gallery.layout.heading')} context={lookName(LOOK)} description={t('gallery.layout.description')}>
      <button type="button" className="keanu-button">
        {t('gallery.layout.export')}
      </button>
      <button type="button" className="keanu-button keanu-button-primary" data-first-view="action">
        {t('gallery.layout.new')}
      </button>
    </PageHeader>,

    <section className="gallery-section" aria-labelledby="fold-heading">
      <h2 id="fold-heading">{t('gallery.layout.fold')}</h2>
      <p className="gallery-note">{t('gallery.layout.fold.note')}</p>
      <PhoneFold className="gallery-fold" data-gallery="fold">
        <summary>{t('gallery.layout.filters')}</summary>
        <div className="gallery-fields gallery-filters">
          <label className="keanu-field">
            <span className="keanu-field-label">{t('gallery.layout.state')}</span>
            <select className="keanu-select">
              <option>{t('gallery.layout.state.any')}</option>
              <option>{t('gallery.layout.state.open')}</option>
              <option>{t('gallery.layout.state.closed')}</option>
            </select>
          </label>
          <label className="gallery-check">
            <input type="checkbox" />
            <span>{t('gallery.layout.mine')}</span>
          </label>
        </div>
      </PhoneFold>
    </section>,

    <section className="gallery-section" aria-labelledby="row-heading">
      <h2 id="row-heading">{t('gallery.layout.row')}</h2>
      <p className="gallery-note">{t('gallery.layout.row.note')}</p>
      <ScrollRow render={<nav />} className="gallery-tabs" data-gallery="tabs" aria-label={t('gallery.layout.row.label')}>
        {TABS.map((tab) => (
          <a key={tab.id} href={screenHref('layout', LOOK, { tab: tab.id })} aria-current={tab.id === CURRENT ? 'page' : undefined}>
            {tab.name}
          </a>
        ))}
      </ScrollRow>
    </section>,

    <section className="gallery-section" aria-labelledby="terms-heading">
      <h2 id="terms-heading">{t('gallery.layout.terms')}</h2>
      <dl className="gallery-terms">
        <dt>{t('gallery.layout.reference')}</dt>
        <dd>PRJ-2026-0042</dd>
        <dt>{t('gallery.layout.owner')}</dt>
        <dd>Sample Team North</dd>
        <dt>{t('gallery.layout.created')}</dt>
        <dd>
          <DateText value="2026-10-05" />
        </dd>
        <dt>{t('gallery.layout.address')}</dt>
        <dd>replies.sample-team-north@example.org</dd>
      </dl>
    </section>,

    <section className="gallery-section" aria-labelledby="sidebar-heading">
      <h2 id="sidebar-heading">{t('gallery.layout.sidebar')}</h2>
      <p className="gallery-note">{t('gallery.layout.sidebar.note')}</p>
      <div className="gallery-row" data-gallery="sidebars">
        <Sidebar
          label={t('gallery.layout.sidebar.label')}
          sections={SIDEBAR}
          current={chosen}
          collapsed={open}
          onCollapsedChange={setOpen}
          headingLevel={3}
          onNavigate={choose}
        />
        <Sidebar
          label={t('gallery.layout.sidebar.folded')}
          sections={SIDEBAR}
          current={chosen}
          collapsed={folded}
          onCollapsedChange={setFolded}
          headingLevel={3}
          onNavigate={choose}
        />
      </div>
    </section>,
  );
}

// The catalogue shows the same synthetic examples as this screen.
export { SIDEBAR, TABS };
