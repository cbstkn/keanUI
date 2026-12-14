import { ChangeDetectionStrategy, Component, input, type Signal } from '@angular/core';
import type { DataTable, DataTableState } from '@keanui/ui-core';

import { KeanuTable } from '../table/table';

/** The controlled table is still available for custom actions and cell templates. */
@Component({
  selector: 'keanu-data-table, div[kDataTable]',
  imports: [KeanuTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './data-table.html',
})
export class KeanuDataTable<T> {
  readonly label = input.required<string>();
  readonly controller = input.required<DataTable<T> & {readonly state: Signal<DataTableState<T>>}>();
}
