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
 * A cell drawn by the application for one column: `<ng-template keanuCell="status" let-row>…</ng-template>` inside
 * `keanu-table`. The other columns are written by the table, numbers and dates in the language of the page.
 */
@Directive({ selector: 'ng-template[keanuCell]' })
export class KeanuCell {
  readonly key = input.required<string>({ alias: 'keanuCell' });
  readonly template = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}

/** A name for each table, so that the ids of two tables on a page never meet. */
let tables = 0;

const sameSort = (a: TableSort | null, b: TableSort | null): boolean => a?.key === b?.key && a?.direction === b?.direction;
const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * Rows of records: `<keanu-table label="Projects" [rows]="projects" [columns]="columns" [rowKey]="byId"
 * [(sort)]="sort" [(selected)]="chosen" [(page)]="page" [(size)]="size" />`. On a wide column a real table, a sort
 * button in each sortable header (APG sortable table, `aria-sort` on the sorted column) and a checkbox column; on a
 * narrow one the same rows as cards and a sort list. Both are drawn and the stylesheet shows one, by the table's own
 * width. A bar shows the count of the chosen rows, the actions given with `keanuTableActions` and a way to clear them;
 * the pager of the set turns the pages. `state` shows a list loading, empty (`emptyKind`) or failed (`code`, and
 * `retry`) instead of its rows. A new sort is said by the live regions of the messages.
 *
 * The logic is the table store of @keanui/ui-core, shared with the React twin. The host takes no box.
 */
@Component({
  selector: 'keanu-table',
  imports: [NgTemplateOutlet, KeanuIcon, KeanuPager, KeanuSkeleton, KeanuEmptyState, KeanuNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: KeanuDensity, inputs: ['keanuDensity: density'] }],
  host: { style: 'display: contents' },
  template: `<div class="keanu-table" [attr.data-keanu-density]="densityInUse()">
    @switch (state()) {
      @case ('loading') {
        <keanu-skeleton [label]="loadingText" [rows]="size()" />
      }
      @case ('empty') {
        <keanu-empty-state [kind]="emptyKind()" [headingLevel]="headingLevel()" />
      }
      @case ('error') {
        <keanu-notice tone="error" surface="banner" [message]="failedText" [code]="code()">
          <button type="button" class="keanu-button keanu-table-retry" (click)="retry.emit()">{{ retryText }}</button>
        </keanu-notice>
      }
    }
    @if (state() === 'ready' && view(); as view) {
      @if (selectable() && view.selected.length) {
        <div class="keanu-table-selection">
          <span class="keanu-table-count">{{ selectedText(view.selected.length) }}</span>
          <ng-content select="[keanuTableActions]" />
          <button type="button" class="keanu-link-button keanu-table-clear" (click)="store().clear()">{{ clearText }}</button>
        </div>
      }

      @if (sortable().length) {
        <div class="keanu-table-sorting">
          <label class="keanu-field">
            <span class="keanu-field-label">{{ sortByText }}</span>
            <select class="keanu-select" (change)="sortFromList($event)">
              @if (!view.sort) {
                <option value="" selected></option>
              }
              @for (column of sortable(); track column.key) {
                <option [value]="column.key" [selected]="view.sort?.key === column.key">{{ column.header }}</option>
              }
            </select>
          </label>
          <button type="button" class="keanu-button" [disabled]="!view.sort" (click)="flip()">
            <keanu-icon [name]="view.sort?.direction === 'descending' ? 'chevron-down' : 'chevron-up'" />
            {{ directionText }}
          </button>
        </div>
      }

      <div class="keanu-table-scroll" role="region" tabindex="0" [attr.aria-labelledby]="id + '-caption'">
        <table class="keanu-table-grid">
          <caption class="keanu-table-caption keanu-visually-hidden" tabindex="-1" [id]="id + '-caption'" #caption>{{ label() }}</caption>
          <thead>
            <tr>
              @if (selectable()) {
                <th class="keanu-table-select" scope="col">
                  <label class="keanu-choice">
                    <input
                      type="checkbox"
                      class="keanu-checkbox"
                      [checked]="view.pageSelection === 'all'"
                      [indeterminate]="view.pageSelection === 'some'"
                      [attr.aria-label]="selectPageText"
                      (change)="store().togglePage()"
                    />
                  </label>
                </th>
              }
              @for (column of columns(); track column.key) {
                <th class="keanu-table-header" scope="col" [attr.aria-sort]="ariaSort(column, view.sort)" [attr.data-align]="column.align === 'end' ? 'end' : null">
                  @if (column.sortable) {
                    <button type="button" class="keanu-table-sort" (click)="sortBy(column)">
                      {{ column.header }}<keanu-icon [name]="sortIcon(column, view.sort)" />
                    </button>
                  } @else {
                    {{ column.header }}
                  }
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of view.shown; track keyOf(row)) {
              <tr class="keanu-table-row">
                @if (selectable()) {
                  <td class="keanu-table-select">
                    <label class="keanu-choice">
                      <input
                        type="checkbox"
                        class="keanu-checkbox"
                        [checked]="view.selected.includes(keyOf(row))"
                        [attr.aria-label]="selectRowText(row)"
                        (change)="store().toggle(keyOf(row))"
                      />
                    </label>
                  </td>
                }
                @for (column of columns(); track column.key) {
                  <td class="keanu-table-cell" [attr.data-align]="column.align === 'end' ? 'end' : null" [attr.data-format]="column.format ?? null">
                    <ng-container *ngTemplateOutlet="cellTemplate; context: { $implicit: row, column }" />
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      <ul class="keanu-table-cards" tabindex="-1" [attr.aria-label]="label()" #cards>
        @for (row of view.shown; track keyOf(row)) {
          <li class="keanu-table-card">
            @if (selectable()) {
              <label class="keanu-choice">
                <input type="checkbox" class="keanu-checkbox" [checked]="view.selected.includes(keyOf(row))" (change)="store().toggle(keyOf(row))" />
                <span class="keanu-table-card-title">{{ cardTitle(row) }}</span>
              </label>
            } @else {
              <span class="keanu-table-card-title">{{ cardTitle(row) }}</span>
            }
            @if (details().length) {
              <dl class="keanu-table-card-details">
                @for (column of details(); track column.key) {
                  <div>
                    <dt>{{ column.header }}</dt>
                    <dd><ng-container *ngTemplateOutlet="cellTemplate; context: { $implicit: row, column }" /></dd>
                  </div>
                }
              </dl>
            }
          </li>
        }
      </ul>

      <keanu-pager [label]="label()" [total]="view.total" [page]="view.page" (pageChange)="store().setPage($event)" [size]="view.size" (sizeChange)="store().setSize($event)" [sizes]="sizes()" [top]="top" />
    }

    <ng-template #cellTemplate let-row let-column="column">
      @if (templateOf(column.key); as template) {
        <ng-container *ngTemplateOutlet="template; context: { $implicit: row }" />
      } @else {
        {{ cell(column, row) }}
      }
    </ng-template>
  </div>`,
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
