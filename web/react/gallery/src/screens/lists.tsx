/**
 * One list in each of its states: loading, empty for each reason, failed, and with its rows and pager; then the fields
 * of a form: one with its error, the choices (checkboxes, radios and switches) in every state, and segmented
 * controls (a disabled option; counts, icons and a shown label; sharing the width of the row), and a table of the
 * projects with its sort, selection and pager, then loading and failed.
 */
import {
  EmptyState,
  FieldError,
  Notice,
  PageHeader,
  Pager,
  Progress,
  SegmentedControl,
  type SegmentedOption,
  Skeleton,
  StatusChip,
  type StatusTone,
  Table,
  type TableColumn,
  type TableSort,
} from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { LOCALE, t } from '../texts.ts';

interface Project {
  readonly name: string;
  readonly reference: string;
  readonly tone: StatusTone;
}

const STATES: Record<StatusTone, string> = {
  positive: t('gallery.state.active'),
  attention: t('gallery.state.waiting'),
  critical: t('gallery.state.blocked'),
  info: t('gallery.state.scheduled'),
  neutral: t('gallery.state.draft'),
};

/** A period of a report: one option cannot be chosen yet. */
const PERIODS: readonly SegmentedOption[] = [
  { value: 'day', label: t('gallery.lists.day') },
  { value: 'week', label: t('gallery.lists.week') },
  { value: 'month', label: t('gallery.lists.month') },
  { value: 'year', label: t('gallery.lists.year'), disabled: true },
];
/** Which projects to show, each with its count and icon. */
const SHOWS: readonly SegmentedOption[] = [
  { value: 'all', label: t('gallery.lists.all'), count: 12045, icon: 'document' },
  { value: 'mine', label: t('gallery.lists.mine'), count: 23, icon: 'person' },
  { value: 'team', label: t('gallery.lists.teams'), count: 418, icon: 'people' },
];
/** How the projects are laid out, sharing the width of the row. */
const VIEWS: readonly SegmentedOption[] = [
  { value: 'list', label: t('gallery.lists.list') },
  { value: 'board', label: t('gallery.lists.board') },
];

/** A project as the table shows it: its amount and the day it changed, both synthetic. */
interface ProjectRecord extends Project {
  readonly amount: number;
  readonly updated: string;
}

/** The columns of the table: the name is the title of a card, the others its details. */
const COLUMNS: readonly TableColumn[] = [
  { key: 'name', header: t('gallery.lists.columnName'), sortable: true, phone: 'title' },
  { key: 'reference', header: t('gallery.lists.columnReference'), sortable: true, phone: 'detail' },
  { key: 'tone', header: t('gallery.lists.columnStatus'), phone: 'detail' },
  { key: 'updated', header: t('gallery.lists.columnUpdated'), sortable: true, format: 'date', phone: 'detail' },
  { key: 'amount', header: t('gallery.lists.columnAmount'), sortable: true, align: 'end', format: 'number', phone: 'detail' },
];

const NAMES = ['North', 'Riverside', 'Harbour front', 'East gate', 'Old mill', 'Hillside', 'Station square'];
const TONES: readonly StatusTone[] = ['positive', 'attention', 'neutral', 'info', 'critical'];
/** 23 synthetic projects: enough for five pages of five. */
const PROJECTS: readonly Project[] = Array.from({ length: 23 }, (_, index) => ({
  name: `${NAMES[index % NAMES.length]} ${Math.floor(index / NAMES.length) + 1}`,
  reference: `PRJ-${String(1040 + index).padStart(4, '0')}`,
  tone: TONES[index % TONES.length] ?? 'neutral',
}));

const RECORDS: readonly ProjectRecord[] = PROJECTS.map((project, index) => ({
  ...project,
  amount: Math.round(((index * 7919) % 50000) + 250) / 10,
  updated: `2026-${String((index % 12) + 1).padStart(2, '0')}-${String(((index * 5) % 27) + 1).padStart(2, '0')}`,
}));
const recordKey = (row: ProjectRecord): string => row.reference;
const recordTitle = (row: ProjectRecord): string => row.name;
const CELLS = { tone: (row: ProjectRecord) => <StatusChip tone={row.tone}>{STATES[row.tone]}</StatusChip> };
const TABLE_SIZES = [5, 10, 25];

/** A checkbox that stands for others of which only some are chosen: mixed, a state only a script can set. */
const mixed = (input: HTMLInputElement | null): void => {
  if (input) input.indeterminate = true;
};

interface Order {
  readonly party: string;
  readonly reference: string;
  readonly tone: StatusTone;
  readonly amount: number;
}

/** Synthetic orders, by whose they are: the rows of a list tinted by their state, with a filter for each state. */
const SIDES = [
  { id: 'customers', name: t('gallery.lists.orders.customers') },
  { id: 'suppliers', name: t('gallery.lists.orders.suppliers') },
] as const;
type Side = (typeof SIDES)[number]['id'];
const ORDERS: Readonly<Record<Side, readonly Order[]>> = {
  customers: [
    { party: 'Hardware North', reference: 'ORD-2026-0415', tone: 'critical', amount: 222.1 },
    { party: 'Riverside Workshop', reference: 'ORD-2026-0412', tone: 'attention', amount: 1370.8 },
    { party: 'East Gate Supplies', reference: 'ORD-2026-0409', tone: 'positive', amount: 858.4 },
    { party: 'Old Mill Builders', reference: 'ORD-2026-0407', tone: 'positive', amount: 764.5 },
    { party: 'Hillside Paints', reference: 'ORD-2026-0402', tone: 'info', amount: 96 },
  ],
  suppliers: [
    { party: 'Screws and Bolts', reference: 'PO-2026-0188', tone: 'critical', amount: 3410 },
    { party: 'Station Tools', reference: 'PO-2026-0185', tone: 'positive', amount: 1250.25 },
    { party: 'Valley Timber', reference: 'PO-2026-0179', tone: 'attention', amount: 640 },
  ],
};
/** The states a filter can pick, problems first. */
const FILTERS: readonly StatusTone[] = ['critical', 'attention', 'positive'];
const MONEY = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR' });

export function ListsScreen(): ReactNode {
  const [side, setSide] = useState<Side>('customers');
  const [filter, setFilter] = useState<StatusTone | null>(null);
  const orders = ORDERS[side].filter((order) => filter === null || order.tone === filter);
  const count = (tone: StatusTone): number => ORDERS[side].filter((order) => order.tone === tone).length;
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(5);
  const [top, setTop] = useState<HTMLElement | null>(null);
  const [period, setPeriod] = useState('week');
  const [show, setShow] = useState('all');
  const [view, setView] = useState('list');
  const [sort, setSort] = useState<TableSort | null>(null);
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [tablePage, setTablePage] = useState(0);
  const [tableSize, setTableSize] = useState(5);
  const shown = PROJECTS.slice(page * size, (page + 1) * size);
  return element(
    'gallery-lists',
    null,
    <PageHeader data-first-view="status" title={t('gallery.lists.heading')} context={lookName(LOOK)} description={t('gallery.lists.description')} />,

    <section className="gallery-section" aria-labelledby="content-heading">
      <h2 id="content-heading" ref={setTop} tabIndex={-1}>
        {t('gallery.lists.content')}
      </h2>
      <ul className="gallery-rows keanu-list-panel" data-first-view="status" data-gallery="rows">
        {shown.map((project) => (
          <li key={project.reference}>
            <span className="gallery-row-name">{project.name}</span>
            <span className="gallery-row-reference">{project.reference}</span>
            <StatusChip tone={project.tone}>{STATES[project.tone]}</StatusChip>
          </li>
        ))}
      </ul>
      <Pager label={t('gallery.lists.pages')} page={page} onPageChange={setPage} size={size} onSizeChange={setSize} total={PROJECTS.length} sizes={[5, 10, 25]} top={top} />
    </section>,

    <section className="gallery-section" aria-labelledby="orders-heading">
      <h2 id="orders-heading">{t('gallery.lists.orders')}</h2>
      <div className="gallery-orders-bar">
        <div className="keanu-segmented" role="group" aria-label={t('gallery.lists.orders.whose')} data-gallery="sides">
          {SIDES.map((item) => (
            <button key={item.id} type="button" className="keanu-button keanu-chip" aria-pressed={item.id === side ? 'true' : 'false'} onClick={() => setSide(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        <div className="gallery-row" role="group" aria-label={t('gallery.lists.orders.filters')} data-gallery="filters">
          {FILTERS.map((tone) => (
            <button
              key={tone}
              type="button"
              className="keanu-button keanu-chip"
              data-tone={tone}
              aria-pressed={tone === filter ? 'true' : 'false'}
              onClick={() => setFilter(tone === filter ? null : tone)}
            >
              {STATES[tone]} <span className="keanu-chip-count">{count(tone)}</span>
            </button>
          ))}
        </div>
      </div>
      <ul className="gallery-rows gallery-orders keanu-list-panel" data-gallery="orders">
        {orders.map((order) => (
          <li key={order.reference}>
            <span className="gallery-row-name">
              <strong>{order.party}</strong> <span className="gallery-row-reference">{order.reference}</span>
            </span>
            <StatusChip tone={order.tone}>{STATES[order.tone]}</StatusChip>
            <span className="gallery-amount">{MONEY.format(order.amount)}</span>
          </li>
        ))}
      </ul>
    </section>,

    <section className="gallery-section" aria-labelledby="loading-heading">
      <h2 id="loading-heading">{t('gallery.lists.loading')}</h2>
      <Skeleton label={t('gallery.lists.loadingLabel')} rows={4} />
    </section>,

    <section className="gallery-section" aria-labelledby="error-heading">
      <h2 id="error-heading">{t('gallery.lists.error')}</h2>
      <Notice tone="error" surface="banner" announce={false} message={t('gallery.lists.failed')} code="GA-7B10E4C2A95D3F68">
        <button type="button" className="keanu-button">
          {t('gallery.retry')}
        </button>
      </Notice>
    </section>,

    <section className="gallery-section" aria-labelledby="empty-heading">
      <h2 id="empty-heading">{t('gallery.lists.empty')}</h2>
      <div className="gallery-stack" data-gallery="empty">
        <EmptyState kind="first-use" headingLevel={3}>
          <button type="button" className="keanu-button keanu-button-primary">
            {t('gallery.lists.new')}
          </button>
        </EmptyState>
        <EmptyState kind="filtered-empty" headingLevel={3}>
          <button type="button" className="keanu-button">
            {t('gallery.lists.clear')}
          </button>
        </EmptyState>
        <EmptyState kind="no-permission" headingLevel={3} />
        <EmptyState kind="no-data" headingLevel={3} />
      </div>
    </section>,

    <section className="gallery-section" aria-labelledby="progress-heading">
      <h2 id="progress-heading">{t('gallery.lists.progress')}</h2>
      <div className="gallery-stack">
        <Progress label={t('gallery.lists.preparing')} />
        <Progress label={t('gallery.lists.uploading')} value={40} percentage />
      </div>
    </section>,

    <section className="gallery-section" aria-labelledby="field-heading">
      <h2 id="field-heading">{t('gallery.lists.field')}</h2>
      <div className="keanu-field gallery-form">
        <label className="keanu-field-label" htmlFor="project-name">
          {t('gallery.lists.name')}
        </label>
        <input id="project-name" className="keanu-input" aria-invalid="true" aria-describedby="project-name-error" autoComplete="off" />
        <FieldError id="project-name-error">{t('gallery.lists.nameError')}</FieldError>
      </div>
    </section>,

    <section className="gallery-section" aria-labelledby="choices-heading">
      <h2 id="choices-heading">{t('gallery.lists.choices')}</h2>
      <div className="gallery-stack gallery-form" data-gallery="choices">
        <fieldset className="keanu-choices">
          <legend className="keanu-choices-legend">{t('gallery.lists.updates')}</legend>
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-checkbox" ref={mixed} />
            <span>{t('gallery.lists.channels')}</span>
          </label>
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-checkbox" defaultChecked />
            <span>{t('gallery.lists.email')}</span>
          </label>
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-checkbox" />
            <span>{t('gallery.lists.textMessage')}</span>
          </label>
          <label className="keanu-choice">
            <input type="checkbox" className="keanu-checkbox" defaultChecked disabled />
            <span>{t('gallery.lists.push')}</span>
          </label>
        </fieldset>
        <fieldset className="keanu-choices">
          <legend className="keanu-choices-legend">{t('gallery.lists.readers')}</legend>
          <label className="keanu-choice">
            <input type="radio" name="readers" className="keanu-radio" defaultChecked />
            <span>{t('gallery.lists.onlyMe')}</span>
          </label>
          <label className="keanu-choice">
            <input type="radio" name="readers" className="keanu-radio" />
            <span>{t('gallery.lists.team')}</span>
          </label>
          <label className="keanu-choice">
            <input type="radio" name="readers" className="keanu-radio" disabled />
            <span>{t('gallery.lists.everyone')}</span>
          </label>
        </fieldset>
        <div className="keanu-choices">
          <label className="keanu-choice">
            <input type="checkbox" role="switch" className="keanu-switch" defaultChecked />
            <span>{t('gallery.lists.aloud')}</span>
          </label>
          <label className="keanu-choice">
            <input type="checkbox" role="switch" className="keanu-switch" />
            <span>{t('gallery.lists.location')}</span>
          </label>
          <label className="keanu-choice">
            <input type="checkbox" role="switch" className="keanu-switch" defaultChecked disabled />
            <span>{t('gallery.lists.usage')}</span>
          </label>
        </div>
      </div>
    </section>,

    <section className="gallery-section" aria-labelledby="segmented-heading">
      <h2 id="segmented-heading">{t('gallery.lists.segmented')}</h2>
      <div className="gallery-stack" data-gallery="segmented">
        <SegmentedControl label={t('gallery.lists.period')} options={PERIODS} value={period} onValueChange={setPeriod} />
        <SegmentedControl label={t('gallery.lists.show')} options={SHOWS} value={show} onValueChange={setShow} icons="leading" showLabel />
        <SegmentedControl label={t('gallery.lists.view')} options={VIEWS} value={view} onValueChange={setView} fill />
      </div>
    </section>,

    <section className="gallery-section" aria-labelledby="table-heading">
      <h2 id="table-heading">{t('gallery.lists.table')}</h2>
      <div className="gallery-stack" data-gallery="table">
        <Table
          label={t('gallery.lists.tableLabel')}
          rows={RECORDS}
          columns={COLUMNS}
          rowKey={recordKey}
          rowTitle={recordTitle}
          sort={sort}
          onSortChange={setSort}
          selected={chosen}
          onSelectedChange={setChosen}
          page={tablePage}
          onPageChange={setTablePage}
          size={tableSize}
          onSizeChange={setTableSize}
          sizes={TABLE_SIZES}
          headingLevel={3}
          cells={CELLS}
          actions={
            <button type="button" className="keanu-button">
              {t('gallery.lists.archive')}
            </button>
          }
        />
        <Table label={t('gallery.lists.tableLoading')} rows={RECORDS} columns={COLUMNS} rowKey={recordKey} state="loading" size={3} />
        <Table label={t('gallery.lists.tableFailed')} rows={RECORDS} columns={COLUMNS} rowKey={recordKey} state="error" code="GA-3C9E21B07D4F8A56" />
      </div>
    </section>,
  );
}

// The catalogue shows the same synthetic examples as this screen.
export { CELLS, COLUMNS, PERIODS, PROJECTS, RECORDS, STATES, recordKey };
