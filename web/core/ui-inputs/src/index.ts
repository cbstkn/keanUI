export { createSceneLight, type SceneLight, type SceneLightOptions, sceneTime } from './scene-light.ts';
import { datePicker, dateRangePicker, timePicker } from './calendar.ts';
import { combobox, multiselect, select, tagInput } from './choices.ts';
import { type Control, el, type Field, icon, type InputOptions } from './shared.ts';
import { numberInput, otpInput, rangeSlider, slider, toggle, toggleGroup } from './values.ts';

export type { InputOption, InputOptions } from './shared.ts';

export interface InputValues {
  select: string;
  combobox: string;
  multiselect: readonly string[];
  'tag-input': readonly string[];
  'number-input': number | null;
  'otp-input': string;
  'date-picker': string;
  'date-range-picker': readonly [string, string];
  'time-picker': string;
  slider: number;
  'range-slider': readonly [number, number];
  toggle: boolean;
  'toggle-group': readonly string[];
}

export type InputKind = keyof InputValues;
const controls: { [K in InputKind]: (field: Field<InputValues[K]>) => Control<InputValues[K]> } = {
  select, combobox, multiselect, 'tag-input': tagInput, 'number-input': numberInput,
  'otp-input': otpInput, 'date-picker': datePicker, 'date-range-picker': dateRangePicker,
  'time-picker': timePicker, slider, 'range-slider': rangeSlider, toggle, 'toggle-group': toggleGroup,
};

export const inputKinds = Object.keys(controls) as InputKind[];

export function initialValue<K extends InputKind>(kind: K, options: InputOptions): InputValues[K] {
  const values: InputValues = {
    select: '', combobox: '', multiselect: [], 'tag-input': [], 'number-input': null,
    'otp-input': '', 'date-picker': '', 'date-range-picker': ['', ''], 'time-picker': '',
    slider: Number(options.min ?? 0), 'range-slider': [Number(options.min ?? 0), Number(options.max ?? 100)],
    toggle: false, 'toggle-group': [],
  };
  return values[kind];
}

let nextId = 0;

/** Browser-only rendering shared by the adapters. Each instance owns its listeners and form entries. */
export function mountInput<K extends InputKind>(
  host: HTMLElement, kind: K, options: InputOptions, value: InputValues[K], emit: (next: InputValues[K]) => void,
) {
  const uid = 'keanu-control-' + ++nextId;
  const controller = new AbortController();
  const { signal } = controller;
  const it = (options.locale ?? document.documentElement.lang).toLowerCase().startsWith('it');
  const label = el('span', 'keanu-ic-label', options.label);
  label.id = uid + '-label';
  const detail = el('span', 'keanu-ic-muted', options.detail);
  detail.id = uid + '-detail';
  label.append(detail);
  const root = el('div', 'keanu-control');
  root.inert = !!options.disabled;
  const hint = el('span', 'keanu-ic-hint', options.hint);
  hint.id = uid + '-hint';
  if (options.loading) {
    hint.setAttribute('aria-busy', 'true');
    hint.prepend(el('span', 'keanu-ic-spinner'));
  }
  if (kind === 'tag-input' && options.hint) {
    hint.replaceChildren(...options.hint.split(/([↵⌫])/).map(text =>
      text === '↵' || text === '⌫' ? el('kbd', 'keanu-ic-key', text) : text));
  }
  const error = el('span', 'keanu-ic-error-text');
  error.id = uid + '-error';
  error.setAttribute('aria-live', 'polite');
  if (options.error) error.append(icon('error'), options.error);
  const data = el('span');
  data.hidden = true;
  const frame = el('div', 'keanu-input-field');
  frame.append(label, root, error, hint, data);
  host.replaceChildren(frame);

  let current = value;
  function sync(next: InputValues[K]): void {
    current = next;
    if (!options.name || options.disabled) return;
    data.replaceChildren();
    for (const part of Array.isArray(next) ? next : [next]) {
      if (part === null || part === false) continue;
      const hidden = el('input');
      hidden.type = 'hidden';
      hidden.name = options.name;
      hidden.value = String(part);
      data.append(hidden);
    }
  }
  sync(value);
  const control = controls[kind]({
    root, options, value, it, uid, signal,
    change(next) {
      sync(next);
      emit(next);
    },
  });
  const primary = root.querySelector<HTMLElement>('input:not([type=hidden])') ?? root.querySelector<HTMLElement>('button, [tabindex="0"]');
  label.addEventListener('click', () => primary?.focus(), {signal});
  if (options.disabled) frame.setAttribute('aria-disabled', 'true');
  return {
    get value() { return current; },
    setValue(next: InputValues[K]) {
      if (!Object.is(current, next)) {
        sync(next);
        control.setValue(next);
      }
    },
    destroy() {
      controller.abort();
      control.destroy?.();
      frame.remove();
    },
  };
}

/** A controlled input must retain focus and the user's draft when its owner renders a new value. */
export function bindInput<K extends InputKind>(host: HTMLElement, kind: K, emit: (next: InputValues[K]) => void) {
  let mounted: ReturnType<typeof mountInput<K>> | undefined;
  let previous: InputOptions | undefined;
  return {
    update(options: InputOptions, value?: InputValues[K]) {
      const current = value === undefined ? mounted?.value : value;
      if (mounted && previous && sameOptions(previous, options)) {
        if (value !== undefined) mounted.setValue(value);
        return;
      }
      mounted?.destroy();
      previous = options;
      mounted = mountInput(host, kind, options, current === undefined ? initialValue(kind, options) : current, emit);
    },
    destroy() { mounted?.destroy(); },
  };
}

function sameOptions(a: InputOptions, b: InputOptions): boolean {
  const keys = Object.keys(a) as (keyof InputOptions)[];
  return keys.length === Object.keys(b).length && keys.every(key => {
    if (a[key] === b[key]) return true;
    return (key === 'options' || key === 'marks') && JSON.stringify(a[key]) === JSON.stringify(b[key]);
  });
}
