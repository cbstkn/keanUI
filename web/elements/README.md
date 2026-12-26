# Web Components

![Shared tokens and behaviour become optional custom elements that use native form controls and events](docs/overview.svg)

## Run the standalone example

1. Install the pinned workspace dependencies. Build the design assets and the framework-free stores.
2. Run the build to bundle the adapter, the shared styles and the [localized demo](demo/index.html). The build uses the workspace versions of esbuild and Sass. Neither Angular nor React runs on the page.
3. Run the Chromium tests with the browser installed for the workspace. Serve the result over HTTP. Choose a language and a style on the page, or open [the English example](http://127.0.0.1:3000/?lang=en&style=quiet). The report preferences are local to the example and never sent.

```sh
pnpm install --frozen-lockfile
pnpm --filter @keanui/ui-inputs... --filter @keanui/ui-core build
node web/elements/build.mjs
pnpm --filter ./web/guards exec playwright install chromium
node --test web/elements/test/*.test.mjs
python3 -m http.server 3000 --bind 127.0.0.1 --directory web/elements/dist
```

## Integrate in HTML

Copy just `elements.css` and `elements.mjs` from `dist` beside the document. The stylesheet includes global base styles, the default brand, all style presets and the shared component classes. Put the theme and style on the document element. Use `data-keanu-style="mac"` on any device, or [try Mac in the demo](http://127.0.0.1:3000/?lang=en&style=mac). Try [Tide](http://127.0.0.1:3000/?lang=en&style=tide) for rounded teal controls or [Studio](http://127.0.0.1:3000/?lang=en&style=studio) for straight edges and burnt orange.

All 18 keanUI styles work on the supported elements. Set `data-keanu-style` on a shared ancestor. Try `expressive` for curved controls, `fluent` for fine edges, `linear` for compact tools, `spatial` for layered surfaces, `editorial` for serif headings or `ai-native` for coral accents. The style changes appearance only. See the Angular and React galleries for the complete assistant.

The module registers the elements when the browser loads it. Its exported `defineElements()` also tolerates repeated calls. Load it client-side, after rendering server templates. The extra `web-` segment keeps these names distinct from the host tags of either native framework.

```html
<html lang="en" data-keanu-style="lucid">
  <link rel="stylesheet" href="./elements.css">
  <script type="module" src="./elements.mjs"></script>
  <form method="post">
    <keanu-web-field label="Email" hint="For the weekly report">
      <input type="email" name="email" autocomplete="email" required>
    </keanu-web-field>
    <keanu-web-switch name="digest" label="Include summary" checked></keanu-web-switch>
    <keanu-web-button type="submit" variant="primary">Save</keanu-web-button>
  </form>
</html>
```

### Forms

1. A field uses a supplied native input, select or textarea. Without one it creates an input from attributes such as `name`, `type`, `required`, `pattern` and `value`. A choice uses a checkbox or radio. A switch uses a checkbox with the switch role. A group of segments uses the native arrow-key behaviour of labelled radio buttons.
2. The control lives in the light DOM. Listen to ordinary bubbling `input` and `change` events. Use `.control` for direct native operations and read the complete form with `new FormData(form)`. Use the wrapper's `.value` or `.checked` after connection for a live update. The HTML attributes provide defaults for reset.
3. Errors appear after blur or a failed validity check. Use `error` for localized copy or omit it to use the browser's validation message. Call `.setCustomValidity(message)` for application validation and pass an empty string when resolved. The server must validate submissions independently. Reset restores native values and hides inline errors. Removing the field releases the form listener.
4. For a radio group, put `keanu-web-choice type="radio"` elements in a fieldset with a legend. Give them the same `name` and distinct values. Selecting a radio or setting its wrapper's `.checked` refreshes existing errors on its peers in the same form. Reset hides the group's errors until the next blur or validity check.

```html
<keanu-web-field label="Subject" name="subject" required></keanu-web-field>
<keanu-web-choice label="Include CSV" name="csv"></keanu-web-choice>
<keanu-web-segments name="interval" label="Frequency" show-label>
  <label><input type="radio" value="day" checked>Daily</label>
  <label><input type="radio" value="week">Weekly</label>
</keanu-web-segments>
```

### Shared inputs

Open **Project scheduling** in the [standalone example](http://127.0.0.1:3000/?lang=en&style=quiet) to try the thirteen controls with synthetic data.

Supply a translated `label` for every input. Use `name` for form submission and `value` for the reset default. String values use plain text, including leading zeros in a one-time code. Numbers, booleans and arrays use JSON. Set `lang="it"` or `lang="en"` on the document or a parent for built-in messages.

```html
<form id="schedule">
  <keanu-web-select name="project" label="Project" value="ny"
    config='{"options":[{"value":"ny","label":"North yard","group":"Active","meta":"NY-12","tone":"success"},{"value":"ws","label":"West school","group":"Closed","disabled":true}]}'>
  </keanu-web-select>
  <keanu-web-tag-input name="tags" label="Labels" value='["permits","phase 2"]'
    placeholder="Add a label"></keanu-web-tag-input>
  <keanu-web-number-input name="size" label="Crew size" min="1" max="40" value="12" unit="people">
  </keanu-web-number-input>
  <button type="reset">Reset</button>
</form>
```

Use the `config` JSON object for additional [input options](../core/ui-inputs/src/shared.ts), including `options` for choices, `allowCreate` for a combobox, `multiple` for a toggle group and `marks` for a slider. Option labels and values are strings. Set `hint`, `placeholder`, `error` and `disabled` directly on the element. Escape dynamic attribute text or use `setAttribute('config', JSON.stringify(options))`.

Read or assign `.value` with its JavaScript type. A user edit emits a bubbling `change` with that value in `event.detail`. Assignment and reset are silent. `new FormData(form).getAll(name)` returns one string per array item in order. Disabled controls, unchecked toggles and empty numeric values add no entries.

### Data

Assign the table options from a module after importing the adapter. Supply a translated search label in the optional `search` attribute for local filtering across the declared columns. A new search resets the page. The table retains its store when detached and subscribes again on connection. Wide columns show a semantic table. Narrow columns switch to cards that use the same sort and page. The `tablechange` event carries the updated snapshot in `detail`. A standalone pager emits `pagechange` with a zero-based `detail.page`.

```html
<keanu-web-table label="Projects" search="Find projects"></keanu-web-table>
<script type="module">
  import './elements.mjs';
  const table = document.querySelector('keanu-web-table');
  table.options = {
    key: row => row.id,
    rows: [{ id: 'one', name: 'Atlas' }],
    columns: [{ key: 'name', header: 'Project', sortable: true }],
    size: 10,
  };
  table.store.setRows([{ id: 'two', name: 'Nova' }]);
</script>
```

### Headless controllers

The same module exports `createDataTable`, `createFilters`, `createAutocomplete`, `createUpload`, `createTheme`, `createPreferences`, `createHotkeyHandler` and `createDragDrop` from the framework-free core. See the [data controller guide](../core/ui-core/docs/data.md). For example, the demo binds a theme to the root element. On a shorter-lived view, keep the cleanup function to restore the previous settings.

```js
import { createTheme } from './elements.mjs';
const theme = createTheme({ style: 'quiet' });
const disconnect = theme.connect(document.documentElement);
theme.patch({ theme: 'dark' });
// Call disconnect() when removing the view.
```

## Scope

This optional browser adapter covers a subset of the component manifest. The Angular and React integrations keep their native APIs. It ships as static files and has no separate registry release. The example uses English and Italian messages from the shared catalogue. Pass translated labels in the consuming page. Set up child markup before connection and change attributes or use the control API afterward.

| Tag after `keanu-web-` | Input |
|---|---|
| `field`, `choice`, `switch`, `segments` | Native field semantics and labels as above |
| `select`, `combobox` | One option value as a string |
| `multiselect`, `tag-input`, `toggle-group` | Array of strings |
| `number-input`, `slider` | Number, or `null` for an empty number input |
| `otp-input` | Digit string, six digits by default |
| `date-picker`, `time-picker` | Date in YYYY-MM-DD or time in HH:mm |
| `date-range-picker`, `range-slider` | Pair of date strings or pair of numbers |
| `toggle` | Boolean |
| `button` | Button contents, type, disabled, variant primary or danger |
| `header` | Heading, context, description, layout, child actions |
| `kpi` | Label, numeric value, format number, compact or percent |
| `notice` | Message, tone and surface. The error tone announces urgently |
| `status` | Text content and tone |
| `progress` | Label, optional value from 0 to 100 and percentage flag |
| `empty` | Kind, heading and help, with optional child actions |
| `skeleton` | One to twenty decorative rows |
| `pager` | Label, total, size and zero-based page |
| `table` | Label and options as above |
