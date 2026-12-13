# Search, selection and file transfer

![Local filtering feeds the shared table and pager. Remote operations pass through the application adapter and only the current request can update the view.](data.svg)

## Use a data store

1. Create a store once for the lifetime of a screen. Read its snapshot with `get()` and subscribe with `subscribe(listener)`. Each listener receives a notification after a change. The snapshot keeps the same identity between changes.
2. Call the store's methods from controls. The view owns focus, labels, keyboard navigation and announcements. The application supplies any network calls and maps error codes to translated messages.
3. On teardown, call the unsubscribe function returned by `subscribe`. Call `cancel()` on async stores to stop timers and signal cancellation to the adapter. Reusing the store after cancellation is safe.

## Search a table

```ts
import { createDataTable, createFilters } from '@keanui/ui-core';

const filters = createFilters({ query: '' });
const table = createDataTable({
  rows: [{ id: 'a', city: 'Málaga' }, { id: 'b', city: 'Berlin' }],
  columns: [{ key: 'city', header: 'City', sortable: true }],
  key: row => row.id,
  locale: 'en',
});
const unsubscribe = filters.subscribe(() => table.setQuery(filters.get().query));
filters.patch({ query: 'malaga' });
table.togglePage();
table.get().selected; // ['a']
filters.reset();
unsubscribe();
```

`createFilters` accepts a plain record of values. Pass immutable replacements for nested fields. A patch with the same values leaves the snapshot alone. `reset()` restores the original defaults.

The table searches only declared columns, using the locale and formatted cell text. Spaces around the query, case and accents are ignored. Supply `matches(row, term)` for custom matching. A new search resets the page and removes selections that no longer match. Use `setRows` to replace the source while retaining the query. A sort or page change preserves selections.

- To render your own rows, read `shown` and `pager`. Page numbers start at zero.
- For a component that sorts and paginates its own input, pass `filtered` with `table.columns` and `table.rowKey`. This avoids paging twice.

## Search a remote list

```ts
import { createAutocomplete } from '@keanui/ui-core';

declare function findCities(term: string, signal: AbortSignal): Promise<string[]>;
const suggestions = createAutocomplete({ load: findCities, minLength: 2 });
suggestions.search('ber');
```

By default a single character is enough and typing must pause for 200 ms. Set `debounceMs: 0` for immediate loading. The snapshot preserves what the user typed and passes the trimmed value to the loader. A short query clears the suggestions. A new query aborts the previous request. Late results and failures are ignored even when the adapter ignores the signal. Handle `idle`, `loading`, `success` (including an empty list) and `error` with the code `load_failed`.

## Upload a file

```ts
import { createUpload } from '@keanui/ui-core';

declare function sendFile(file: File, signal: AbortSignal, progress: (fraction: number) => void): Promise<string>;
const transfer = createUpload({
  validate: file => file.size === 0 ? 'empty' : null,
  send: sendFile,
});
```

Call `transfer.upload(file)` for a file chosen by the user. Each store owns one file. Selecting another replaces the active request. The adapter can report progress from 0 to 1. Success sets progress to 1 and exposes `result`. Failures set `error` to the validation code or `upload_failed`. Use `retry()` after a failure, `cancel()` while uploading, and `reset()` to release the selected file and result. Awaiting an upload or retry waits for the adapter and does not imply success. Read `status` for the outcome.

The server must still enforce authorization, file type and size. Cancellation cannot undo server work that already completed. For files attached to an agent conversation use the [agent attachment adapter](../../agent-core/README.md), which also prepares message parts.

The [tests](../test/data.test.ts) exercise replacement, retry, unsubscription, local validation and stale responses.
