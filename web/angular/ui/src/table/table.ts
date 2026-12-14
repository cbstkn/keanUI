import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  Directive,
  effect,
  type ElementRef,
  inject,
  input,
  LOCALE_ID,
  model,
  numberAttribute,
  output,
  signal,
  TemplateRef,
  untracked,
  viewChild,
} from '@angular/core';
import type { IconName } from '@keanui/design';
import { createTableStore, formatCell, formatNumber, type TableColumn, type TableSort, type TableState as StoreState } from '@keanui/ui-core';

import { KeanuNotice } from '../feedback/notice';
import { KeanuVoice } from '../feedback/voice';
import { KeanuIcon } from '../icon/icon';
import { KeanuPager, type ListTop } from '../pagination/pager';
import { KeanuEmptyState, type EmptyStateKind } from '../states/empty-state';
import { KeanuSkeleton } from '../states/skeleton';
import { KeanuDensity } from '../variants/density';

/** What the table shows: its rows, or the state of the list instead. */
export type TableState = 'ready' | 'loading' | 'empty' | 'error';

/**
 * A cell drawn by the application for one column: `<ng-template kCell="status" let-row>…</ng-template>` inside
 * `<div kTable>`. The other columns are written by the table, numbers and dates in the language of the page.
 */
@Directive({ selector: 'ng-template[kCell], ng-template[keanuCell]' })
export class KeanuCell {
  readonly kCell = input<string>();
  readonly keanuCell = input<string>();
  readonly key = computed(() => this.kCell() ?? this.keanuCell() ?? '');
  readonly template = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}

/** A name for each table, so that the ids of two tables on a page never meet. */
let tables = 0;

const sameSort = (a: TableSort | null, b: TableSort | null): boolean => a?.key === b?.key && a?.direction === b?.direction;
const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * Rows of records: `<div kTable label="Projects" [rows]="projects" [columns]="columns" [rowKey]="byId"
 * [(sort)]="sort" [(selected)]="chosen" [(page)]="page" [(size)]="size"></div>`. On a wide column a real table, a sort
 * button in each sortable header (APG sortable table, `aria-sort` on the sorted column) and a checkbox column; on a
 * narrow one the same rows as cards and a sort list. Both are drawn and the stylesheet shows one, by the table's own
 * width. A bar shows the count of the chosen rows, the actions given with `kTableActions` and a way to clear them;
 * the pager of the set turns the pages. `state` shows a list loading, empty (`emptyKind`) or failed (`code`, and
 * `retry`) instead of its rows. A new sort is said by the live regions of the messages.
 *
 * The logic is the table store of @keanui/ui-core, shared with the React twin. The host takes no box.
 */
@Component({
  selector: 'div[kTable], keanu-table',
  imports: [NgTemplateOutlet, KeanuIcon, KeanuPager, KeanuSkeleton, KeanuEmptyState, KeanuNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  templateUrl: './table.html',
  styleUrl: './table.scss',
})
export class KeanuTable<Row = unknown> {
  /** The name of the table: its caption, and the name of its pager and of its cards. */
  readonly label = input.required<string>();
  readonly rows = input.required<readonly Row[]>();
  readonly columns = input.required<readonly TableColumn[]>();
  /** The id of a row: what the selection holds. */
  readonly rowKey = input.required<(row: Row) => string>();
  /** The name of a row, for its checkbox and its card; the column marked `phone: 'title'` when not given. */
  readonly rowTitle = input<((row: Row) => string) | undefined>(undefined);
  readonly sort = model<TableSort | null>(null);
  readonly selected = model<readonly string[]>([]);
  readonly page = model(0);
  readonly size = model(10);
  readonly sizes = input<readonly number[]>([]);
  readonly selectable = input(true, { transform: booleanAttribute });
  readonly state = input<TableState>('ready');
  readonly emptyKind = input<EmptyStateKind>('no-data');
  /** The level of the empty state's heading, under the section's. */
  readonly headingLevel = input(2, { transform: numberAttribute });
  /** The support code of a failed load. */
  readonly code = input<string | null | undefined>(undefined);
  readonly retry = output();

  protected readonly id = `keanu-table-${++tables}`;
  private readonly locale = inject(LOCALE_ID);
  private readonly voice = inject(KeanuVoice);
  protected readonly densityInUse = inject(KeanuDensity, { self: true }).value;
  private readonly cells = contentChildren(KeanuCell);
  private readonly caption = viewChild<ElementRef<HTMLElement>>('caption');
  private readonly cards = viewChild<ElementRef<HTMLElement>>('cards');

  protected readonly loadingText = $localize`:@@keanu.table.loading:Loading the rows`;
  protected readonly failedText = $localize`:@@keanu.table.failed:The rows could not be loaded.`;
  protected readonly retryText = $localize`:@@keanu.table.retry:Try again`;
  protected readonly clearText = $localize`:@@keanu.table.clear:Clear the selection`;
  protected readonly selectPageText = $localize`:@@keanu.table.selectPage:Select the rows of this page`;
  protected readonly sortByText = $localize`:@@keanu.table.sortBy:Sort by`;
  protected readonly directionText = $localize`:@@keanu.table.direction:Change the order`;

  /** The store of the table, made again only when what defines a row changes. */
  protected readonly store = computed(() =>
    createTableStore<Row>({
      rows: untracked(this.rows),
      key: this.rowKey(),
      columns: this.columns(),
      locale: this.locale,
      sort: untracked(this.sort),
      selected: untracked(this.selected),
      page: untracked(this.page),
      size: untracked(this.size),
    }),
  );
  protected readonly view = signal<StoreState<Row> | null>(null);
  protected readonly sortable = computed(() => this.columns().filter((column) => column.sortable));
  protected readonly details = computed(() => this.columns().filter((column) => column.phone === 'detail'));

  /** Where reading starts again after a page turn: the caption, or the cards where the table is narrow. */
  protected readonly top: ListTop = {
    focus: (options) => this.start()?.focus(options),
    scrollIntoView: (options) => this.start()?.scrollIntoView(options),
  };

  constructor() {
    effect((onCleanup) => {
      const store = this.store();
      const follow = () => {
        const state = store.get();
        this.view.set(state);
        if (!sameSort(state.sort, untracked(this.sort))) this.sort.set(state.sort);
        if (!sameIds(state.selected, untracked(this.selected))) this.selected.set(state.selected);
        if (state.page !== untracked(this.page)) this.page.set(state.page);
        if (state.size !== untracked(this.size)) this.size.set(state.size);
      };
      follow();
      onCleanup(store.subscribe(follow));
    });
    effect(() => {
      const rows = this.rows();
      untracked(() => this.store().setRows(rows));
    });
    effect(() => {
      const sort = this.sort();
      untracked(() => this.store().setSort(sort));
    });
    effect(() => {
      const selected = this.selected();
      untracked(() => this.store().setSelected(selected));
    });
    effect(() => {
      const page = this.page();
      untracked(() => page !== this.store().get().page && this.store().setPage(page));
    });
    effect(() => {
      const size = this.size();
      untracked(() => size !== this.store().get().size && this.store().setSize(size));
    });
  }

  protected keyOf(row: Row): string {
    return this.rowKey()(row);
  }

  protected cell(column: TableColumn, row: Row): string {
    return formatCell(column, (row as Record<string, unknown>)[column.key], this.locale);
  }

  protected templateOf(key: string): TemplateRef<{ $implicit: unknown }> | undefined {
    return this.cells().find((cell) => cell.key() === key)?.template;
  }

  protected cardTitle(row: Row): string {
    const title = this.columns().find((column) => column.phone === 'title');
    return this.rowTitle()?.(row) ?? (title ? this.cell(title, row) : this.keyOf(row));
  }

  protected selectRowText(row: Row): string {
    const name = this.cardTitle(row);
    return $localize`:@@keanu.table.selectRow:Select ${name}:name:`;
  }

  protected selectedText(count: number): string {
    const shown = formatNumber(this.locale, count);
    return $localize`:@@keanu.table.selected:${shown}:count: selected`;
  }

  protected ariaSort(column: TableColumn, sort: TableSort | null): string | null {
    return sort?.key === column.key ? sort.direction : null;
  }

  protected sortIcon(column: TableColumn, sort: TableSort | null): IconName {
    if (sort?.key !== column.key) return 'sort';
    return sort.direction === 'ascending' ? 'chevron-up' : 'chevron-down';
  }

  protected sortBy(column: TableColumn): void {
    this.store().sortBy(column.key);
    this.sayOrder();
  }

  protected sortFromList(event: Event): void {
    const key = (event.target as HTMLSelectElement).value;
    if (!key) return;
    this.store().setSort({ key, direction: 'ascending' });
    this.sayOrder();
  }

  protected flip(): void {
    const sort = this.store().get().sort;
    if (!sort) return;
    this.store().sortBy(sort.key);
    this.sayOrder();
  }

  /** Says the order now in use, once, through the live regions of the messages. */
  private sayOrder(): void {
    const sort = this.store().get().sort;
    const column = this.columns().find((item) => item.key === sort?.key)?.header ?? '';
    const direction =
      sort?.direction === 'descending' ? $localize`:@@keanu.table.descending:descending` : $localize`:@@keanu.table.ascending:ascending`;
    this.voice.say($localize`:@@keanu.table.sorted:Sorted by ${column}:column:, ${direction}:direction:`, false);
  }

  /** The start of the list as it is drawn now: the cards where they show, else the caption. */
  private start(): HTMLElement | undefined {
    const cards = this.cards()?.nativeElement;
    return cards && cards.getClientRects().length > 0 ? cards : this.caption()?.nativeElement;
  }
}
