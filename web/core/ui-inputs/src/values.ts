import { button, el, icon, type Control, type Field } from './shared.ts';

function inputFor<T>({ options, uid }: Field<T>, type: string, label = options.label) {
  const input = el('input');
  input.type = type;
  input.disabled = !!options.disabled;
  input.setAttribute('aria-label', label);
  if (options.hint || options.error) {
    input.setAttribute('aria-describedby', uid + (options.error ? '-error' : '-hint'));
  }
  if (options.error) {
    input.setAttribute('aria-invalid', 'true');
    input.setCustomValidity(options.error);
  }
  if (type !== 'text') {
    if (options.min != null) input.min = String(options.min);
    if (options.max != null) input.max = String(options.max);
    if (options.step && options.step > 0) input.step = String(options.step);
  }
  return input;
}

export function numberInput(field: Field<number | null>): Control<number | null> {
  const { root, options, it } = field;
  const box = el('div', 'keanu-ic-input keanu-ic-stepper');
  const input = inputFor(field, 'number');
  input.inputMode = 'decimal';
  input.placeholder = options.placeholder ?? '';
  const less = button('keanu-ic-step', it ? 'Diminuisci' : 'Decrease', 'remove');
  const more = button('keanu-ic-step', it ? 'Aumenta' : 'Increase', 'add');
  const affix = el('span', 'keanu-ic-affix', options.unit);
  box.append(input, affix, less, more);
  root.append(box);

  function draw() {
    const n = input.valueAsNumber;
    less.disabled = input.disabled || (input.min !== '' && n <= Number(input.min));
    more.disabled = input.disabled || (input.max !== '' && n >= Number(input.max));
    input.style.width = Math.max(1, (input.value || input.placeholder).length) + 'ch';
    if (options.unit) input.setAttribute('aria-valuetext', (input.value + ' ' + options.unit).trim());
    input.setAttribute('aria-invalid', String(!input.validity.valid));
    box.classList.toggle('keanu-ic-invalid', !input.validity.valid);
  }
  function update() {
    draw();
    field.change(input.value === '' ? null : input.valueAsNumber);
  }
  function setValue(value: number | null) {
    input.value = String(value ?? '');
    draw();
  }
  input.oninput = update;
  less.onclick = () => { input.stepDown(); update(); };
  more.onclick = () => { input.stepUp(); update(); };
  affix.onclick = () => input.focus();
  setValue(field.value);
  return { setValue };
}

export function otpInput(field: Field<string>): Control<string> {
  const { root, options } = field;
  const length = Math.min(32, Math.max(1, Math.trunc(options.length ?? 6) || 6));
  const box = el('div', 'keanu-ic-otp');
  const input = inputFor(field, 'text');
  input.autocomplete = 'one-time-code';
  input.inputMode = 'numeric';
  input.maxLength = length;
  input.pattern = '[0-9]{' + length + '}';
  box.append(input);
  const cells = Array.from({ length }, (_, i) => {
    if (i === length / 2 && length >= 6) box.append(el('span', 'keanu-ic-sep'));
    const cell = el('span', 'keanu-ic-cell');
    cell.setAttribute('aria-hidden', 'true');
    box.append(cell);
    return cell;
  });
  root.append(box);

  // One real input preserves native selection, backspace, autofill and leading zeros.
  const digits = (text: string) => text.replace(/\D/g, '').slice(0, length);
  function draw() {
    const start = input.selectionStart ?? 0;
    const end = input.selectionEnd ?? start;
    cells.forEach((cell, i) => {
      cell.textContent = input.value[i] ?? '';
      cell.classList.toggle('keanu-ic-focus', i === Math.min(start, length - 1));
      cell.classList.toggle('keanu-ic-selected', i >= start && i < end);
    });
  }
  function setValue(value: string) {
    input.value = digits(value);
    draw();
  }
  function update() {
    const text = digits(input.value);
    if (input.value !== text) {
      const cursor = digits(input.value.slice(0, input.selectionStart ?? length)).length;
      input.value = text;
      input.setSelectionRange(cursor, cursor);
    }
    draw();
    field.change(text);
  }
  input.oninput = update;
  input.onfocus = input.onkeyup = input.onselect = draw;
  input.onpaste = event => {
    if (!event.clipboardData) return;
    event.preventDefault();
    const text = digits(event.clipboardData.getData('text/plain'));
    if (!text) return;
    if (text.length === length) input.value = text;
    else input.setRangeText(text, input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end');
    update();
  };
  input.onclick = event => {
    const index = cells.findIndex(cell => event.clientX <= cell.getBoundingClientRect().right);
    if (index >= 0) input.setSelectionRange(index, index + 1);
    draw();
  };
  setValue(field.value);
  return { setValue };
}

function trackFor<T>(field: Field<T>, low: HTMLInputElement, high?: HTMLInputElement) {
  const { options, root, it, uid } = field;
  const detail = root.parentElement?.querySelector('#' + uid + '-detail');
  const wrap = el('div', high ? 'keanu-ic-track-wrap' : 'keanu-ic-track-wrap keanu-ic-single');
  const track = el('div', 'keanu-ic-track');
  const fill = el('span', 'keanu-ic-filled');
  const scale = el('div', 'keanu-ic-scale');
  scale.setAttribute('aria-hidden', 'true');
  track.append(fill);
  wrap.append(track);
  root.append(wrap);
  const min = Number(low.min || 0);
  const max = Number(low.max || 100);
  const position = (n: number) => max > min ? (n - min) * 100 / (max - min) : 0;
  const formatter = new Intl.NumberFormat(it ? 'it' : 'en', { maximumFractionDigits: 12 });
  const unit = options.unit ?? '';
  function format(n: number) {
    const text = formatter.format(n);
    if (unit === '€k') return '€' + text + (n === 0 ? '' : 'k');
    return text + (/^\p{L}/u.test(unit) ? ' ' : '') + unit;
  }
  for (const mark of options.marks ?? []) {
    if (!(mark >= min && mark <= max)) continue;
    const label = el('span', '', unit === '%' ? formatter.format(mark) : format(mark));
    label.style.left = position(mark) + '%';
    scale.append(label);
    if (!high) {
      const stop = el('span', 'keanu-ic-stop');
      stop.style.left = label.style.left;
      track.append(stop);
    }
  }
  if (scale.childElementCount) root.append(scale);
  function thumb(input: HTMLInputElement) {
    const handle = el('span', 'keanu-ic-thumb');
    const bubble = el('span', 'keanu-ic-bubble');
    handle.setAttribute('aria-hidden', 'true');
    if (!high) handle.append(bubble);
    track.append(input, handle);
    return () => {
      const text = format(input.valueAsNumber);
      handle.style.left = position(input.valueAsNumber) + '%';
      input.setAttribute('aria-valuetext', text);
      bubble.textContent = text;
      return text;
    };
  }
  const first = thumb(low);
  const last = high && thumb(high);
  detail?.classList.add('keanu-ic-read');
  return () => {
    const start = high ? position(low.valueAsNumber) : 0;
    const end = position((high ?? low).valueAsNumber);
    fill.style.left = start + '%';
    fill.style.width = end - start + '%';
    if (high) {
      // Split native hit areas halfway between thumbs so either can start a drag.
      const middle = (start + end) / 2;
      low.style.clipPath = 'inset(0 ' + (100 - middle) + '% 0 0)';
      high.style.clipPath = 'inset(0 0 0 ' + middle + '%)';
      low.setAttribute('aria-valuemax', high.value);
      high.setAttribute('aria-valuemin', low.value);
    }
    const text = first() + (last ? (it ? ' a ' : ' to ') + last() : '');
    if (detail) detail.textContent = text;
  };
}

export function slider(field: Field<number>): Control<number> {
  const input = inputFor(field, 'range');
  const draw = trackFor(field, input);
  function setValue(value: number) {
    input.value = String(value);
    draw();
  }
  input.oninput = () => {
    draw();
    field.change(input.valueAsNumber);
  };
  setValue(field.value);
  return { setValue };
}

export function rangeSlider(field: Field<readonly [number, number]>): Control<readonly [number, number]> {
  const { label } = field.options;
  const low = inputFor(field, 'range', label + (field.it ? ' minimo' : ' minimum'));
  const high = inputFor(field, 'range', label + (field.it ? ' massimo' : ' maximum'));
  const draw = trackFor(field, low, high);
  function setValue([start, end]: readonly [number, number]) {
    low.value = String(Math.min(start, end));
    high.value = String(Math.max(start, end));
    draw();
  }
  function update(input: HTMLInputElement, other: HTMLInputElement) {
    if (low.valueAsNumber > high.valueAsNumber) input.value = other.value;
    draw();
    field.change([low.valueAsNumber, high.valueAsNumber]);
  }
  low.oninput = () => update(low, high);
  high.oninput = () => update(high, low);
  setValue(field.value);
  return { setValue };
}

export function toggle(field: Field<boolean>): Control<boolean> {
  const { options } = field;
  const node = button('keanu-ic-button keanu-ic-toggle', options.label);
  if (options.icon) node.prepend(icon(options.icon));
  if (options.count != null) node.append(el('span', 'keanu-ic-count', String(options.count)));
  node.disabled = !!options.disabled;
  field.root.append(node);
  function setValue(value: boolean) {
    node.setAttribute('aria-pressed', String(value));
  }
  node.onclick = () => {
    const next = node.getAttribute('aria-pressed') !== 'true';
    setValue(next);
    field.change(next);
  };
  setValue(field.value);
  return { setValue };
}

export function toggleGroup(field: Field<readonly string[]>): Control<readonly string[]> {
  const { root, options } = field;
  const group = el('div', 'keanu-ic-segmented');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', options.label);
  root.append(group);
  let current = field.value;
  const buttons = (options.options ?? []).map(option => {
    const node = button(option.icon ? 'keanu-ic-icon-only' : '', option.label, option.icon);
    if (option.icon === 'list' || option.icon === 'board') {
      node.querySelector('svg')?.setAttribute('viewBox', '0 0 16 16');
      node.querySelector('path')?.setAttribute('d', option.icon === 'list'
        ? 'M2 3.5h12v1.5H2zM2 7.25h12v1.5H2zM2 11h12v1.5H2z'
        : 'M2 2.5h3.2v11H2zM6.4 2.5h3.2v7H6.4zM10.8 2.5H14v9h-3.2z');
    }
    node.disabled = !!(options.disabled || option.disabled);
    node.value = option.value;
    node.onclick = () => {
      if (!options.multiple && current.includes(node.value)) return;
      const next = !options.multiple ? [node.value] : current.includes(node.value)
        ? current.filter(value => value !== node.value) : [...current, node.value];
      setValue(next);
      field.change(next);
    };
    group.append(node);
    return node;
  });
  const enabled = buttons.filter(node => !node.disabled);
  for (const [index, node] of enabled.entries()) {
    node.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const count = enabled.length;
      let next;
      switch (event.key) {
        case 'ArrowLeft': case 'ArrowUp': next = (index + count - 1) % count; break;
        case 'ArrowRight': case 'ArrowDown': next = (index + 1) % count; break;
        case 'Home': next = 0; break;
        case 'End': next = count - 1; break;
        default: return;
      }
      event.preventDefault();
      enabled[next]?.focus();
    };
  }
  function setValue(value: readonly string[]) {
    current = options.multiple ? value : value.slice(0, 1);
    for (const node of buttons) node.setAttribute('aria-pressed', String(current.includes(node.value)));
  }
  setValue(field.value);
  return { setValue };
}
