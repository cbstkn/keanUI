export { createDataTable, createFilters, createAutocomplete, createUpload } from '../../core/ui-core/dist/src/data.js';
export { createTheme, createPreferences, createHotkeyHandler, createDragDrop } from '../../core/ui-core/dist/src/interactions.js';
import { Field, Choice, Toggle, Segments } from './forms.mjs';
import { inputs } from './inputs.mjs';
import { Action, Header, Kpi, Notice, Status, Progress, Empty, Skeleton } from './display.mjs';
import { Pager, DataTable } from './table.mjs';

const types = {
  ...inputs,
  field: Field, choice: Choice, switch: Toggle, segments: Segments,
  button: Action, header: Header, kpi: Kpi, notice: Notice, status: Status,
  progress: Progress, empty: Empty, skeleton: Skeleton, pager: Pager, table: DataTable,
};

// Framework templates use their own host tags. A separate prefix avoids upgrading those trees.
export function defineElements() {
  for (const [part, constructor] of Object.entries(types)) {
    const tag = 'keanu-web-' + part;
    if (!window.customElements.get(tag)) window.customElements.define(tag, constructor);
  }
}

defineElements();
