import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID, signal } from '@angular/core';
import {
  KeanuEmptyState,
  KeanuFieldError,
  KeanuNotice,
  KeanuPageHeader,
  KeanuPager,
  KeanuProgress,
  KeanuSegmentedControl,
  KeanuSkeleton,
  KeanuStatusChip,
  KeanuCell,
  KeanuTable,
  type SegmentedOption,
  type StatusTone,
  type TableColumn,
  type TableSort,
} from '@keanui/ui';

import { LOOK, lookName } from '../look';

interface Project {
  readonly name: string;
  readonly reference: string;
  readonly tone: StatusTone;
}

const STATES: Record<StatusTone, string> = {
  positive: $localize`:@@gallery.state.active:Active`,
  attention: $localize`:@@gallery.state.waiting:Waiting`,
  critical: $localize`:@@gallery.state.blocked:Blocked`,
  info: $localize`:@@gallery.state.scheduled:Scheduled`,
  neutral: $localize`:@@gallery.state.draft:Draft`,
};

/** A period of a report: one option cannot be chosen yet. */
const PERIODS: readonly SegmentedOption[] = [
  { value: 'day', label: $localize`:@@gallery.lists.day:Day` },
  { value: 'week', label: $localize`:@@gallery.lists.week:Week` },
  { value: 'month', label: $localize`:@@gallery.lists.month:Month` },
  { value: 'year', label: $localize`:@@gallery.lists.year:Year`, disabled: true },
];
/** Which projects to show, each with its count and icon. */
const SHOWS: readonly SegmentedOption[] = [
  { value: 'all', label: $localize`:@@gallery.lists.all:All`, count: 12045, icon: 'document' },
  { value: 'mine', label: $localize`:@@gallery.lists.mine:Mine`, count: 23, icon: 'person' },
  { value: 'team', label: $localize`:@@gallery.lists.teams:My team`, count: 418, icon: 'people' },
];
/** How the projects are laid out, sharing the width of the row. */
const VIEWS: readonly SegmentedOption[] = [
  { value: 'list', label: $localize`:@@gallery.lists.list:List` },
  { value: 'board', label: $localize`:@@gallery.lists.board:Board` },
];

/** A project as the table shows it: its amount and the day it changed, both synthetic. */
interface ProjectRecord extends Project {
  readonly amount: number;
  readonly updated: string;
}

/** The columns of the table: the name is the title of a card, the others its details. */
const COLUMNS: readonly TableColumn[] = [
  { key: 'name', header: $localize`:@@gallery.lists.columnName:Name`, sortable: true, phone: 'title' },
  { key: 'reference', header: $localize`:@@gallery.lists.columnReference:Reference`, sortable: true, phone: 'detail' },
  { key: 'tone', header: $localize`:@@gallery.lists.columnStatus:Status`, phone: 'detail' },
  { key: 'updated', header: $localize`:@@gallery.lists.columnUpdated:Updated`, sortable: true, format: 'date', phone: 'detail' },
  { key: 'amount', header: $localize`:@@gallery.lists.columnAmount:Amount`, sortable: true, align: 'end', format: 'number', phone: 'detail' },
];

const NAMES = ['North', 'Riverside', 'Harbour front', 'East gate', 'Old mill', 'Hillside', 'Station square'];
const TONES: readonly StatusTone[] = ['positive', 'attention', 'neutral', 'info', 'critical'];
/** 23 synthetic projects: enough for five pages of five. */
const PROJECTS: readonly Project[] = Array.from({ length: 23 }, (_, index) => ({
  name: `${NAMES[index % NAMES.length]} ${Math.floor(index / NAMES.length) + 1}`,
  reference: `PRJ-${String(1040 + index).padStart(4, '0')}`,
  tone: TONES[index % TONES.length] ?? 'neutral',
}));

interface Order {
  readonly party: string;
  readonly reference: string;
  readonly tone: StatusTone;
  readonly amount: number;
}

/** Synthetic orders, by whose they are: the rows of a list tinted by their state, with a filter for each state. */
const SIDES = [
  { id: 'customers', name: $localize`:@@gallery.lists.orders.customers:Customers` },
  { id: 'suppliers', name: $localize`:@@gallery.lists.orders.suppliers:Suppliers` },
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

/**
 * One list in each of its states: loading, empty for each reason, failed, and with its rows and pager.
 * Orders filtered by party and status, then the fields
 * of a form: one with its error, the choices (checkboxes, radios and switches) in every state, and segmented
 * controls (a disabled option; counts, icons and a shown label; sharing the width of the row), and a table of the
 * projects with its sort, selection and pager, then loading and failed.
 */
@Component({
  selector: 'gallery-lists',
  imports: [KeanuEmptyState, KeanuFieldError, KeanuNotice, KeanuPageHeader, KeanuPager, KeanuProgress, KeanuSegmentedControl, KeanuSkeleton, KeanuStatusChip, KeanuTable, KeanuCell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <keanu-page-header
      data-first-view="status"
      title="States of a list"
      i18n-title="@@gallery.lists.heading"
      [context]="lookName"
      description="The same list of projects while it loads, when it is empty, when it fails, and with its rows."
      i18n-description="@@gallery.lists.description"
    />

    <section class="gallery-section" aria-labelledby="content-heading">
      <h2 id="content-heading" #top tabindex="-1" i18n="@@gallery.lists.content">With content</h2>
      <ul class="gallery-rows keanu-list-panel" data-first-view="status" data-gallery="rows">
        @for (project of shown(); track project.reference) {
          <li>
            <span class="gallery-row-name">{{ project.name }}</span>
            <span class="gallery-row-reference">{{ project.reference }}</span>
            <keanu-status-chip [tone]="project.tone">{{ states[project.tone] }}</keanu-status-chip>
          </li>
        }
      </ul>
      <keanu-pager
        label="Pages of the projects"
        i18n-label="@@gallery.lists.pages"
        [(page)]="page"
        [(size)]="size"
        [total]="projects.length"
        [sizes]="[5, 10, 25]"
        [top]="top"
      />
    </section>
    <section class="gallery-section" aria-labelledby="orders-heading">
      <h2 id="orders-heading" i18n="@@gallery.lists.orders">Orders</h2>
      <div class="gallery-orders-bar">
        <div class="keanu-segmented" role="group" aria-label="Whose orders" i18n-aria-label="@@gallery.lists.orders.whose" data-gallery="sides">
          @for (item of sides; track item.id) {
            <button type="button" class="keanu-button keanu-chip" [attr.aria-pressed]="item.id === side() ? 'true' : 'false'" (click)="side.set(item.id)">
              {{ item.name }}
            </button>
          }
        </div>
        <div class="gallery-row" role="group" aria-label="Filters by state" i18n-aria-label="@@gallery.lists.orders.filters" data-gallery="filters">
          @for (tone of filters; track tone) {
            <button
              type="button"
              class="keanu-button keanu-chip"
              [attr.data-tone]="tone"
              [attr.aria-pressed]="tone === filter() ? 'true' : 'false'"
              (click)="filter.set(tone === filter() ? null : tone)"
            >
              {{ states[tone] }} <span class="keanu-chip-count">{{ count(tone) }}</span>
            </button>
          }
        </div>
      </div>
      <ul class="gallery-rows gallery-orders keanu-list-panel" data-gallery="orders">
        @for (order of orders(); track order.reference) {
          <li>
            <span class="gallery-row-name"
              ><strong>{{ order.party }}</strong> <span class="gallery-row-reference">{{ order.reference }}</span></span
            >
            <keanu-status-chip [tone]="order.tone">{{ states[order.tone] }}</keanu-status-chip>
            <span class="gallery-amount">{{ money.format(order.amount) }}</span>
          </li>
        }
      </ul>
    </section>

    <section class="gallery-section" aria-labelledby="loading-heading">
      <h2 id="loading-heading" i18n="@@gallery.lists.loading">Loading</h2>
      <keanu-skeleton label="Loading the projects" i18n-label="@@gallery.lists.loadingLabel" [rows]="4" />
    </section>

    <section class="gallery-section" aria-labelledby="error-heading">
      <h2 id="error-heading" i18n="@@gallery.lists.error">Failed</h2>
      <keanu-notice
        tone="error"
        surface="banner"
        [announce]="false"
        message="The projects could not be loaded."
        i18n-message="@@gallery.lists.failed"
        code="GA-7B10E4C2A95D3F68"
      >
        <button type="button" class="keanu-button" i18n="@@gallery.retry">Try again</button>
      </keanu-notice>
    </section>

    <section class="gallery-section" aria-labelledby="empty-heading">
      <h2 id="empty-heading" i18n="@@gallery.lists.empty">Empty</h2>
      <div class="gallery-stack" data-gallery="empty">
        <keanu-empty-state kind="first-use" headingLevel="3">
          <button type="button" class="keanu-button keanu-button-primary" i18n="@@gallery.lists.new">New project</button>
        </keanu-empty-state>
        <keanu-empty-state kind="filtered-empty" headingLevel="3">
          <button type="button" class="keanu-button" i18n="@@gallery.lists.clear">Clear the filters</button>
        </keanu-empty-state>
        <keanu-empty-state kind="no-permission" headingLevel="3" />
        <keanu-empty-state kind="no-data" headingLevel="3" />
      </div>
    </section>

    <section class="gallery-section" aria-labelledby="progress-heading">
      <h2 id="progress-heading" i18n="@@gallery.lists.progress">Progress</h2>
      <div class="gallery-stack">
        <keanu-progress label="Preparing the export" i18n-label="@@gallery.lists.preparing" />
        <keanu-progress label="Uploading the file" i18n-label="@@gallery.lists.uploading" [value]="40" percentage />
      </div>
    </section>

    <section class="gallery-section" aria-labelledby="field-heading">
      <h2 id="field-heading" i18n="@@gallery.lists.field">Field error</h2>
      <div class="keanu-field gallery-form">
        <label class="keanu-field-label" for="project-name" i18n="@@gallery.lists.name">Name of the project</label>
        <input id="project-name" class="keanu-input" aria-invalid="true" aria-describedby="project-name-error" autocomplete="off" />
        <p id="project-name-error" keanuFieldError i18n="@@gallery.lists.nameError">Write a name of at least three letters.</p>
      </div>
    </section>

    <section class="gallery-section" aria-labelledby="choices-heading">
      <h2 id="choices-heading" i18n="@@gallery.lists.choices">Choices</h2>
      <div class="gallery-stack gallery-form" data-gallery="choices">
        <fieldset class="keanu-choices">
          <legend class="keanu-choices-legend" i18n="@@gallery.lists.updates">Send the updates by</legend>
          <label class="keanu-choice">
            <input type="checkbox" class="keanu-checkbox" [indeterminate]="true" />
            <span i18n="@@gallery.lists.channels">Every channel</span>
          </label>
          <label class="keanu-choice">
            <input type="checkbox" class="keanu-checkbox" checked />
            <span i18n="@@gallery.lists.email">Email</span>
          </label>
          <label class="keanu-choice">
            <input type="checkbox" class="keanu-checkbox" />
            <span i18n="@@gallery.lists.textMessage">Text message</span>
          </label>
          <label class="keanu-choice">
            <input type="checkbox" class="keanu-checkbox" checked disabled />
            <span i18n="@@gallery.lists.push">Notification on the phone</span>
          </label>
        </fieldset>
        <fieldset class="keanu-choices">
          <legend class="keanu-choices-legend" i18n="@@gallery.lists.readers">Who can read the project</legend>
          <label class="keanu-choice">
            <input type="radio" name="readers" class="keanu-radio" checked />
            <span i18n="@@gallery.lists.onlyMe">Only me</span>
          </label>
          <label class="keanu-choice">
            <input type="radio" name="readers" class="keanu-radio" />
            <span i18n="@@gallery.lists.team">My team</span>
          </label>
          <label class="keanu-choice">
            <input type="radio" name="readers" class="keanu-radio" disabled />
            <span i18n="@@gallery.lists.everyone">Everyone</span>
          </label>
        </fieldset>
        <div class="keanu-choices">
          <label class="keanu-choice">
            <input type="checkbox" role="switch" class="keanu-switch" checked />
            <span i18n="@@gallery.lists.aloud">Read the answers aloud</span>
          </label>
          <label class="keanu-choice">
            <input type="checkbox" role="switch" class="keanu-switch" />
            <span i18n="@@gallery.lists.location">Use my location</span>
          </label>
          <label class="keanu-choice">
            <input type="checkbox" role="switch" class="keanu-switch" checked disabled />
            <span i18n="@@gallery.lists.usage">Share how the app is used</span>
          </label>
        </div>
      </div>
    </section>

    <section class="gallery-section" aria-labelledby="segmented-heading">
      <h2 id="segmented-heading" i18n="@@gallery.lists.segmented">Segmented control</h2>
      <div class="gallery-stack" data-gallery="segmented">
        <keanu-segmented-control label="Period" i18n-label="@@gallery.lists.period" [options]="periods" [(value)]="period" />
        <keanu-segmented-control
          label="Projects to show"
          i18n-label="@@gallery.lists.show"
          [options]="shows"
          [(value)]="show"
          icons="leading"
          showLabel
        />
        <keanu-segmented-control label="View" i18n-label="@@gallery.lists.view" [options]="views" [(value)]="view" fill />
      </div>
    </section>

    <section class="gallery-section" aria-labelledby="table-heading">
      <h2 id="table-heading" i18n="@@gallery.lists.table">Table</h2>
      <div class="gallery-stack" data-gallery="table">
        <keanu-table
          label="Projects"
          i18n-label="@@gallery.lists.tableLabel"
          [rows]="records"
          [columns]="columns"
          [rowKey]="recordKey"
          [rowTitle]="recordTitle"
          [(sort)]="sort"
          [(selected)]="chosen"
          [(page)]="tablePage"
          [(size)]="tableSize"
          [sizes]="[5, 10, 25]"
          headingLevel="3"
        >
          <ng-template keanuCell="tone" let-row>
            <keanu-status-chip [tone]="asRecord(row).tone">{{ states[asRecord(row).tone] }}</keanu-status-chip>
          </ng-template>
          <button type="button" keanuTableActions class="keanu-button" i18n="@@gallery.lists.archive">Archive</button>
        </keanu-table>
        <keanu-table label="Projects loading" i18n-label="@@gallery.lists.tableLoading" [rows]="records" [columns]="columns" [rowKey]="recordKey" state="loading" [size]="3" />
        <keanu-table
          label="Projects not loaded"
          i18n-label="@@gallery.lists.tableFailed"
          [rows]="records"
          [columns]="columns"
          [rowKey]="recordKey"
          state="error"
          code="GA-3C9E21B07D4F8A56"
        />
      </div>
    </section>
  `,
})
export class ListsScreen {
  protected readonly lookName = lookName(inject(LOOK));
  protected readonly projects = PROJECTS;
  protected readonly records: readonly ProjectRecord[] = PROJECTS.map((project, index) => ({
    ...project,
    amount: Math.round(((index * 7919) % 50000) + 250) / 10,
    updated: `2026-${String((index % 12) + 1).padStart(2, '0')}-${String(((index * 5) % 27) + 1).padStart(2, '0')}`,
  }));
  protected readonly columns = COLUMNS;
  protected readonly recordKey = (row: ProjectRecord): string => row.reference;
  protected readonly recordTitle = (row: ProjectRecord): string => row.name;
  protected readonly asRecord = (row: unknown): ProjectRecord => row as ProjectRecord;
  protected readonly sort = signal<TableSort | null>(null);
  protected readonly chosen = signal<readonly string[]>([]);
  protected readonly tablePage = signal(0);
  protected readonly tableSize = signal(5);
  protected readonly states = STATES;
  protected readonly periods = PERIODS;
  protected readonly period = signal('week');
  protected readonly shows = SHOWS;
  protected readonly show = signal('all');
  protected readonly views = VIEWS;
  protected readonly view = signal('list');
  protected readonly page = signal(0);
  protected readonly size = signal(5);
  protected readonly shown = computed(() => PROJECTS.slice(this.page() * this.size(), (this.page() + 1) * this.size()));
  protected readonly sides = SIDES;
  protected readonly filters = FILTERS;
  protected readonly side = signal<Side>('customers');
  protected readonly filter = signal<StatusTone | null>(null);
  protected readonly orders = computed(() => ORDERS[this.side()].filter((order) => this.filter() === null || order.tone === this.filter()));
  protected readonly money = new Intl.NumberFormat(inject(LOCALE_ID), { style: 'currency', currency: 'EUR' });

  protected count(tone: StatusTone): number {
    return ORDERS[this.side()].filter((order) => order.tone === tone).length;
  }
}

// The catalogue shows the same synthetic examples as this screen.
export { COLUMNS, PERIODS, STATES, PROJECTS };
