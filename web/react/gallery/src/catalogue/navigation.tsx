import { Button, Icon, PageHeader, type PageHeaderHandle, PhoneFold, Sidebar, StatusChip } from '@keanui/ui-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { cover, draft, rowsFor, workspace } from '../../../../angular/gallery/src/catalogue/workspace.ts';
import { TEXTS } from '../playground/code.ts';
import { SIDEBAR } from '../screens/layout.tsx';
import { PROJECTS, STATES } from '../screens/lists.tsx';
import { LOCALE, t } from '../texts.ts';

const items = SIDEBAR.flatMap((section) => section.items);
const view = workspace(location.search);

export function NavigationDemo(): ReactNode {
  const [current, setCurrent] = useState('projects');
  const previous = useRef(current);
  const heading = useRef<PageHeaderHandle>(null);
  const add = useRef<HTMLElement>(null);
  const [collapsed, setCollapsed] = useState(view.collapsed);
  const [panel, setPanel] = useState<'filter' | 'create' | null>(null);
  const [notifications, setNotifications] = useState(true);
  const [filter, setFilter] = useState('');
  const [projects, setProjects] = useState(PROJECTS);
  const item = items.find((entry) => entry.id === current);
  const rows = rowsFor(current, projects, filter, LOCALE);

  useLayoutEffect(() => {
    if (previous.current !== current) heading.current?.focus();
    previous.current = current;
  }, [current]);

  function toggle(action: 'filter' | 'create'): void {
    setPanel(panel === action ? null : action);
  }

  function create(name: string): void {
    if (!name.trim()) return;
    setProjects([draft(name, projects.length), ...projects]);
    setFilter('');
    closeForm();
  }

  function closeForm(): void {
    setPanel(null);
    add.current?.focus();
  }

  return (
    <div className="keanu-workspace">
      {view.sidebar ? (
        <PhoneFold className="keanu-workspace-menu">
          <summary><Icon name="menu" />{t('gallery.layout.sidebar.work')}<Icon name="chevron-down" /></summary>
          <Sidebar label={t('gallery.layout.sidebar.label')} sections={SIDEBAR} current={current}
            collapsed={collapsed} onCollapsedChange={setCollapsed}
            onNavigate={(target, event) => { event.preventDefault(); setCurrent(target.id); setPanel(null); }} />
        </PhoneFold>
      ) : null}
      <div className="keanu-workspace-body">
        <PageHeader ref={heading} icons={view.icons} title={item?.label ?? t(TEXTS.projects)} context={t(TEXTS.projectsContext)}
          description={current === 'projects' ? t(TEXTS.projectsDescription) : ''} layout={view.layout} phoneDetails={view.details}>
          {current === 'projects' ? (
            <>
              <Button type="button" icon="filter" aria-expanded={panel === 'filter'} onClick={() => toggle('filter')}>
                {t(TEXTS.filters)}{filter ? ' · 1' : ''}
              </Button>
              <Button ref={add} type="button" className="keanu-button-primary" icon="add" aria-expanded={panel === 'create'}
                onClick={() => toggle('create')}>{t(TEXTS.newProject)}</Button>
            </>
          ) : null}
        </PageHeader>
        {panel === 'filter' ? (
          <label className="keanu-field gallery-workspace-tools">
            <span className="keanu-field-label">{t('gallery.layout.state')}</span>
            <select className="keanu-select" value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="">{t('gallery.lists.all')}</option>
              {Object.entries(STATES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        ) : panel === 'create' ? (
          <form className="gallery-workspace-tools" onSubmit={(event) => {
            event.preventDefault();
            create(String(new FormData(event.currentTarget).get('name') ?? ''));
          }}>
            <label className="keanu-field">
              <span className="keanu-field-label">{t('gallery.lists.name')}</span>
              <input name="name" className="keanu-input" required pattern=".*\S.*" maxLength={64} autoComplete="off" />
            </label>
            <button type="button" className="keanu-button" onClick={closeForm}>{t('gallery.cancel')}</button>
            <button type="submit" className="keanu-button keanu-button-primary">{t(TEXTS.addProject)}</button>
          </form>
        ) : null}
        {current === 'settings' ? (
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-switch" role="switch" checked={notifications} onChange={() => setNotifications(!notifications)} />
            <span>{t('gallery.lists.push')}</span>
          </label>
        ) : (
          <ul className="keanu-list-panel keanu-records" aria-live="polite">
            {rows.map((row) => (
              <li key={row.reference}>
                {current === 'projects' && cover(row.reference)
                  ? <img className="keanu-record-cover" src={cover(row.reference)} alt="" />
                  : <Icon name={item?.icon ?? 'document'} />}
                <div><strong>{row.name}</strong><small>{row.reference}</small></div>
                <StatusChip tone={row.tone}>{STATES[row.tone]}</StatusChip>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
