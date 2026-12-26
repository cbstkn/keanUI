# `@keanui/ui-inputs`

The [Angular](../../angular/ui/README.md#shared-inputs), [React](../../react/ui/README.md#shared-inputs) and [HTML](../../elements/README.md#shared-inputs) adapters share these browser controls. Try them in the [Inputs gallery](http://127.0.0.1:4173/#inputs?lang=en) after [building the catalogue](../../catalogue/README.md). Use the adapter for your application and load the [shared styles](../ui-css/README.md) once.

## Values and options

The table uses React export names. Prefix them with `Keanu` for Angular. Prefix the ID with `keanu-` for Angular tags and `keanu-web-` for HTML tags. The two framework packages export the [`InputValues` map](src/index.ts), [`InputOptions` and `InputOption`](src/shared.ts).

| Control | ID | Value | Behaviour |
|---|---|---|---|
| Select | `select` | String | Arrow keys move the highlight. Enter commits the option value. Escape cancels. |
| Combobox | `combobox` | String | Filters local labels as you type. With `allowCreate`, an unmatched name can become a new value. Persist it in the application. |
| Multiselect | `multiselect` | Readonly string array | Toggle options, remove individual chips or clear the selection. |
| TagInput | `tag-input` | Readonly string array | Enter or comma adds a tag. Backspace in the empty editor removes the last one. Tags accept letters, numbers and spaces. Invalid tags stay visible for correction. |
| NumberInput | `number-input` | Number or `null` | Clearing the field yields `null`. Set `min`, `max`, `step` and a display `unit`. |
| OtpInput | `otp-input` | Digit string | A single native editor preserves leading zeros. The default `length` is six. The application verifies the code. |
| DatePicker | `date-picker` | `YYYY-MM-DD` or empty string | Monday starts the week. Set date strings for `min` and `max`. |
| DateRangePicker | `date-range-picker` | Readonly pair of date strings | Choose a preset or two dates, then apply. The empty range is `['', '']`. |
| TimePicker | `time-picker` | `HH:mm` or empty string | `min` and `max` use 24-hour time. `step` is in minutes and defaults to 15. |
| Slider | `slider` | Number | Set numeric bounds, `step`, optional `marks` and a display `unit`. |
| RangeSlider | `range-slider` | Readonly pair of numbers | Lower and upper bounds move independently. The thumbs stop at each other. |
| Toggle | `toggle` | Boolean | Press to switch state. An optional `icon` and `count` accompany the label. |
| ToggleGroup | `toggle-group` | Readonly string array | The default allows one selection. Set `multiple` for independent buttons. |

Supply a translated `label` and, where useful, a `hint`, `placeholder` or `error`. Built-in messages use Italian for Italian locales and English otherwise. Give each option a unique nonempty string `value` and a translated `label`. The selectors also accept `group`, `meta`, avatar initials and `disabled`. Use the selected values for application state. Search text stays local until a choice is confirmed.

Set `name` to include values in a form. Arrays produce repeated entries in order. Disabled controls, `null` and `false` contribute no entries. Validate submitted values on the server. Keep codes and other sensitive data out of logs and examples.

## The light of a scene

`createSceneLight(canvas, { seed, live })` draws the light behind a `keanu-scene` and returns `update` and `destroy`. Every scene of a page shares one WebGL context and copies its picture to a 2D canvas. The colour is the computed background of the scene, read again when the theme, the style or the brand changes. `live` lets the folds drift in for less than five seconds, never with reduced motion. Without WebGL nothing is drawn and the gradient of the stylesheet stays.

## Adapter lifecycle

After the host element exists in the browser, call `bindInput(host, kind, emit)` once. The binding owns the host's children. Call `update(options, value)` to mount or update a field. Omit the value to use the current value or the control's initial default. Updating configuration can rebuild the editor, so keep options stable while users type. Call `destroy()` on teardown to release document listeners and remove the field.

Run these checks from the workspace root.

```sh
pnpm --filter @keanui/ui-inputs... build
pnpm --filter @keanui/ui-inputs lint
pnpm --filter @keanui/ui-inputs typecheck
pnpm --filter @keanui/ui-inputs test
```
