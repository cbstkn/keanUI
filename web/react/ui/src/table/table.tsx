'use client';
/**
 * Rows of records: `<Table label="Projects" rows={projects} columns={columns} rowKey={byId} sort={sort}
 * onSortChange={setSort} selected={chosen} onSelectedChange={setChosen} page={page} onPageChange={setPage} />`. On a
 * wide column a real table, a sort button in each sortable header (APG sortable table, `aria-sort` on the sorted
 * column) and a checkbox column; on a narrow one the same rows as cards and a sort list. Both are drawn and the
 * stylesheet shows one, by the table's own width. A bar shows the count of the chosen rows, the `actions` and a way to
 * clear them; the pager of the set turns the pages. `state` shows a list loading, empty (`emptyKind`) or failed
 * (`code`, and `onRetry`) instead of its rows. A new sort is said by the live regions of the messages.
 *
 * The twin of `keanu-table`: the same element, which takes no box, and the table store of @keanui/ui-core. Sort,
 * selection, page and size are each the application's when it gives them, else the table's own.
 */
import type { IconName } from '@keanui/design';
import { createTableStore, type Density, formatCell, formatNumber, type TableColumn, type TableSort, type TableStore } from '@keanui/ui-core';
import { type ChangeEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { useStore } from '../bindings/store.ts';
import { Notice } from '../feedback/notice.tsx';
import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { type ListTop, Pager } from '../pagination/pager.tsx';
import { useUi } from '../provider/context.ts';
import { useChosenDensity } from '../provider/options.ts';
import { useText } from '../provider/texts.ts';
import { EmptyState, type EmptyStateKind } from '../states/empty-state.tsx';
import { Skeleton } from '../states/skeleton.tsx';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';

/** What the table shows: its rows, or the state of the list instead. */
export type TableState = 'ready' | 'loading' | 'empty' | 'error';

export interface TableProps<Row> extends DataAttributes {
  /** The name of the table: its caption, and the name of its pager and of its cards. */
  readonly label: string;
  readonly rows: readonly Row[];
  readonly columns: readonly TableColumn[];
  /** The id of a row: what the selection holds. */
  readonly rowKey: (row: Row) => string;
  /** The name of a row, for its checkbox and its card; the column marked `phone: 'title'` when not given. */
  readonly rowTitle?: ((row: Row) => string) | undefined;
  readonly sort?: TableSort | null | undefined;
  readonly onSortChange?: ((sort: TableSort | null) => void) | undefined;
  readonly selected?: readonly string[] | undefined;
  readonly onSelectedChange?: ((selected: readonly string[]) => void) | undefined;
  readonly page?: number | undefined;
  readonly onPageChange?: ((page: number) => void) | undefined;
  readonly size?: number | undefined;
  readonly onSizeChange?: ((size: number) => void) | undefined;
  readonly sizes?: readonly number[] | undefined;
  readonly selectable?: boolean | undefined;
  readonly state?: TableState | undefined;
  readonly emptyKind?: EmptyStateKind | undefined;
  /** The level of the empty state's heading, under the section's. */
  readonly headingLevel?: number | undefined;
  /** The support code of a failed load. */
  readonly code?: string | null | undefined;
  readonly onRetry?: (() => void) | undefined;
  /** Cells drawn by the application, by column key; the others are written by the table. */
  readonly cells?: Readonly<Record<string, (row: Row) => ReactNode>> | undefined;
  /** The actions of the bar of the chosen rows. */
  readonly actions?: ReactNode;
  readonly density?: Density | '' | undefined;
}

const NONE: readonly number[] = [];
const sameSort = (a: TableSort | null, b: TableSort | null): boolean => a?.key === b?.key && a?.direction === b?.direction;
const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, index) => id === b[index]);

/** The store of a table and what defines its rows; made again only when one of those changes. */
interface Made<Row> {
  readonly store: TableStore<Row>;
  readonly rowKey: (row: Row) => string;
  readonly columns: readonly TableColumn[];
  readonly locale: string;
}

export function Table<Row>({
  label,
  rows,
  columns,
  rowKey,
  rowTitle,
  sort,
  onSortChange,
  selected,
  onSelectedChange,
  page,
  onPageChange,
  size,
  onSizeChange,
  sizes = NONE,
  selectable = true,
  state = 'ready',
  emptyKind = 'no-data',
  headingLevel = 2,
  code,
  onRetry,
  cells,
  actions,
  density,
  ...data
}: TableProps<Row>): ReactNode {
  const { locale, voice } = useUi();
  const t = useText();
  const chosenDensity = useChosenDensity(density);
  const id = `keanu-table-${useId().replace(/[^\w-]/g, '')}`;
  const caption = useRef<HTMLTableCaptionElement>(null);
  const cards = useRef<HTMLUListElement>(null);

  const make = (): Made<Row> => ({
    store: createTableStore<Row>({ rows, key: rowKey, columns, locale, sort: sort ?? null, selected: selected ?? [], page: page ?? 0, size: size ?? 10 }),
    rowKey,
    columns,
    locale,
  });
  const [made, setMade] = useState(make);
  // What defines a row changed: a store of its own, from what the table holds now (React's state from props).
  if (made.rowKey !== rowKey || made.columns !== columns || made.locale !== locale) setMade(make());
  const store = made.store;
  const view = useStore(store);

  // The application's values, where it gives them, go to the store.
  useEffect(() => store.setRows(rows), [store, rows]);
  useEffect(() => {
    if (sort !== undefined && !sameSort(sort, store.get().sort)) store.setSort(sort);
  }, [store, sort]);
  useEffect(() => {
    if (selected !== undefined && !sameIds(selected, store.get().selected)) store.setSelected(selected);
  }, [store, selected]);
  useEffect(() => {
    if (page !== undefined && page !== store.get().page) store.setPage(page);
  }, [store, page]);
  useEffect(() => {
    if (size !== undefined && size !== store.get().size) store.setSize(size);
  }, [store, size]);
  // And what the reader changes goes back to it.
  useEffect(
    () =>
      store.subscribe(() => {
        const now = store.get();
        if (!sameSort(now.sort, sort ?? null)) onSortChange?.(now.sort);
        if (!sameIds(now.selected, selected ?? [])) onSelectedChange?.(now.selected);
        if (now.page !== (page ?? 0)) onPageChange?.(now.page);
        if (now.size !== (size ?? 10)) onSizeChange?.(now.size);
      }),
    [store, sort, selected, page, size, onSortChange, onSelectedChange, onPageChange, onSizeChange],
  );

  const sortable = columns.filter((column) => column.sortable);
  const details = columns.filter((column) => column.phone === 'detail');
  const cell = (column: TableColumn, row: Row): string => formatCell(column, (row as Record<string, unknown>)[column.key], locale);
  const drawn = (column: TableColumn, row: Row): ReactNode => cells?.[column.key]?.(row) ?? cell(column, row);
  const cardTitle = (row: Row): string => {
    const title = columns.find((column) => column.phone === 'title');
    return rowTitle?.(row) ?? (title ? cell(title, row) : rowKey(row));
  };
  const sortIcon = (column: TableColumn): IconName => {
    if (view.sort?.key !== column.key) return 'sort';
    return view.sort.direction === 'ascending' ? 'chevron-up' : 'chevron-down';
  };

  /** Says the order now in use, once, through the live regions of the messages. */
  const sayOrder = (): void => {
    const now = store.get().sort;
    const column = columns.find((item) => item.key === now?.key)?.header ?? '';
    const direction = now?.direction === 'descending' ? t('keanu.table.descending') : t('keanu.table.ascending');
    voice.say(t('keanu.table.sorted', { column, direction }), false);
  };
  const sortBy = (column: TableColumn): void => {
    store.sortBy(column.key);
    sayOrder();
  };
  const sortFromList = (event: ChangeEvent<HTMLSelectElement>): void => {
    const key = event.target.value;
    if (!key) return;
    store.setSort({ key, direction: 'ascending' });
    sayOrder();
  };
  const flip = (): void => {
    const now = store.get().sort;
    if (!now) return;
    store.sortBy(now.key);
    sayOrder();
  };

  /** Where reading starts again after a page turn: the cards where they show, else the caption. */
  const start = (): HTMLElement | null => {
    const list = cards.current;
    return list && list.getClientRects().length > 0 ? list : caption.current;
  };
  const top: ListTop = {
    focus: (options) => start()?.focus(options),
    scrollIntoView: (options) => start()?.scrollIntoView(options),
  };

  const checkbox = (props: { checked: boolean; label?: string; mixed?: boolean; onChange: () => void }): ReactNode => (
    <input
      type="checkbox"
      className="keanu-checkbox"
      checked={props.checked}
      aria-label={props.label}
      ref={(input) => {
        if (input) input.indeterminate = props.mixed ?? false;
      }}
      onChange={props.onChange}
    />
  );

  return host(
    'keanu-table',
    { ...data, ...densityProps(chosenDensity, { display: 'contents' }) },
    <DensityRegion value={chosenDensity}>
      <div className="keanu-table" data-keanu-density={chosenDensity}>
        {state === 'loading' ? <Skeleton label={t('keanu.table.loading')} rows={view.size} /> : null}
        {state === 'empty' ? <EmptyState kind={emptyKind} headingLevel={headingLevel} /> : null}
        {state === 'error' ? (
          <Notice tone="error" surface="banner" message={t('keanu.table.failed')} code={code}>
            <button type="button" className="keanu-button keanu-table-retry" onClick={() => onRetry?.()}>
              {t('keanu.table.retry')}
            </button>
          </Notice>
        ) : null}
        {state === 'ready' ? (
          <>
            {selectable && view.selected.length ? (
              <div className="keanu-table-selection">
                <span className="keanu-table-count">{t('keanu.table.selected', { count: formatNumber(locale, view.selected.length) })}</span>
                {actions}
                <button type="button" className="keanu-link-button keanu-table-clear" onClick={() => store.clear()}>
                  {t('keanu.table.clear')}
                </button>
              </div>
            ) : null}

            {sortable.length ? (
              <div className="keanu-table-sorting">
                <label className="keanu-field">
                  <span className="keanu-field-label">{t('keanu.table.sortBy')}</span>
                  <select className="keanu-select" value={view.sort?.key ?? ''} onChange={sortFromList}>
                    {view.sort ? null : <option value="" />}
                    {sortable.map((column) => (
                      <option key={column.key} value={column.key}>
                        {column.header}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className="keanu-button" disabled={!view.sort} onClick={flip}>
                  <Icon name={view.sort?.direction === 'descending' ? 'chevron-down' : 'chevron-up'} />
                  {t('keanu.table.direction')}
                </button>
              </div>
            ) : null}

            <div className="keanu-table-scroll" role="region" tabIndex={0} aria-labelledby={`${id}-caption`}>
              <table className="keanu-table-grid">
                <caption className="keanu-table-caption keanu-visually-hidden" tabIndex={-1} id={`${id}-caption`} ref={caption}>
                  {label}
                </caption>
                <thead>
                  <tr>
                    {selectable ? (
                      <th className="keanu-table-select" scope="col">
                        <label className="keanu-choice">
                          {checkbox({
                            checked: view.pageSelection === 'all',
                            mixed: view.pageSelection === 'some',
                            label: t('keanu.table.selectPage'),
                            onChange: () => store.togglePage(),
                          })}
                        </label>
                      </th>
                    ) : null}
                    {columns.map((column) => (
                      <th
                        key={column.key}
                        className="keanu-table-header"
                        scope="col"
                        aria-sort={view.sort?.key === column.key ? view.sort.direction : undefined}
                        data-align={column.align === 'end' ? 'end' : undefined}
                      >
                        {column.sortable ? (
                          <button type="button" className="keanu-table-sort" onClick={() => sortBy(column)}>
                            {column.header}
                            <Icon name={sortIcon(column)} />
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {view.shown.map((row) => (
                    <tr key={rowKey(row)} className="keanu-table-row">
                      {selectable ? (
                        <td className="keanu-table-select">
                          <label className="keanu-choice">
                            {checkbox({
                              checked: view.selected.includes(rowKey(row)),
                              label: t('keanu.table.selectRow', { name: cardTitle(row) }),
                              onChange: () => store.toggle(rowKey(row)),
                            })}
                          </label>
                        </td>
                      ) : null}
                      {columns.map((column) => (
                        <td key={column.key} className="keanu-table-cell" data-align={column.align === 'end' ? 'end' : undefined} data-format={column.format}>
                          {drawn(column, row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="keanu-table-cards" tabIndex={-1} aria-label={label} ref={cards}>
              {view.shown.map((row) => (
                <li key={rowKey(row)} className="keanu-table-card">
                  {selectable ? (
                    <label className="keanu-choice">
                      {checkbox({ checked: view.selected.includes(rowKey(row)), onChange: () => store.toggle(rowKey(row)) })}
                      <span className="keanu-table-card-title">{cardTitle(row)}</span>
                    </label>
                  ) : (
                    <span className="keanu-table-card-title">{cardTitle(row)}</span>
                  )}
                  {details.length ? (
                    <dl className="keanu-table-card-details">
                      {details.map((column) => (
                        <div key={column.key}>
                          <dt>{column.header}</dt>
                          <dd>{drawn(column, row)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </li>
              ))}
            </ul>

            <Pager
              label={label}
              total={view.total}
              page={view.page}
              onPageChange={(next) => store.setPage(next)}
              size={view.size}
              onSizeChange={(next) => store.setSize(next)}
              sizes={sizes}
              top={top}
            />
          </>
        ) : null}
      </div>
    </DensityRegion>,
  );
}
