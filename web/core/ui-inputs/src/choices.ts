import { button, type Control, el, type Field, icon, type InputOption, popup } from './shared.ts';

type Values = readonly string[];

function editor<T>({ root, uid, options }: Field<T>, multiple: boolean) {
  const box = el('div', multiple ? 'keanu-ic-input keanu-ic-multi' : 'keanu-ic-input');
  const input = el('input', 'keanu-ic-choice-editor');
  input.id = uid + '-input';
  input.autocomplete = 'off';
  input.placeholder = options.placeholder ?? '';
  input.disabled = !!options.disabled;
  input.setAttribute('aria-labelledby', uid + '-label');
  input.setAttribute('aria-describedby', uid + '-hint ' + uid + '-error');
  if (options.error) input.setAttribute('aria-invalid', 'true');
  box.append(input);
  root.append(box);
  return { box, input };
}

function avatar(initials: string) {
  const badge = el('span', 'keanu-ic-avatar keanu-ic-tiny', initials);
  badge.setAttribute('aria-hidden', 'true');
  return badge;
}

function token(option: InputOption, it: boolean, disabled: boolean, remove: () => void) {
  const chip = el('span', 'keanu-ic-token');
  if (option.invalid) {
    chip.setAttribute('aria-invalid', 'true');
    chip.append(icon('error'));
  } else if (option.avatar) chip.append(avatar(option.avatar));
  else chip.classList.add('keanu-ic-plain');
  const action = button('keanu-ic-token-remove', (it ? 'Rimuovi ' : 'Remove ') + option.label, 'close');
  action.disabled = disabled || !!option.disabled;
  action.onclick = event => {
    event.stopPropagation();
    remove();
  };
  chip.append(el('span', 'keanu-ic-token-text', option.label), action);
  return chip;
}

export function tagInput(field: Field<Values>): Control<Values> {
  const { root, uid, change, it, options } = field;
  const { box, input } = editor(field, true);
  const error = root.parentElement?.querySelector('#' + uid + '-error');
  const tokens = el('span', 'keanu-ic-tokens');
  box.prepend(tokens);
  box.onclick = () => input.focus();
  let values = field.value;

  function setValue(next: Values) {
    values = next;
    input.value = '';
    const items = next.map(value => {
      const item = options.options?.find(option => option.value === value);
      const invalid = item?.invalid ?? !/^[\p{L}\p{M}\p{N} ]+$/u.test(value);
      return { label: value, value, ...item, invalid };
    });
    tokens.replaceChildren(...items.map(item => token(item, it, input.disabled, () => remove(item.value))));
    const invalid = items.find(item => item.invalid);
    const message = options.error || (invalid ? (it
      ? '“' + invalid.label + '” può contenere solo lettere, numeri e spazi'
      : '“' + invalid.label + '” can use letters, numbers and spaces only') : '');
    if (error) error.textContent = message;
    input.setCustomValidity(message);
    input.setAttribute('aria-invalid', String(!!message));
  }

  function remove(value: string) {
    if (options.options?.some(option => option.value === value && option.disabled)) return;
    setValue(values.filter(tag => tag !== value));
    input.focus();
    change(values);
  }

  function add(raw: string) {
    const tags = raw.split(',').map(tag => tag.trim()).filter(Boolean);
    const next = [...new Set([...values, ...tags])];
    input.value = '';
    if (next.length === values.length) return;
    setValue(next);
    change(next);
  }

  input.onkeydown = event => {
    if (event.isComposing || input.disabled) return;
    const last = values.at(-1);
    if (event.key === ',' || (event.key === 'Enter' && input.value)) {
      event.preventDefault();
      add(input.value);
    } else if (event.key === 'Backspace' && !input.value && last !== undefined) {
      event.preventDefault();
      remove(last);
    }
  };
  input.oninput = event => {
    if ((event as InputEvent).isComposing || input.disabled) return;
    const split = input.value.lastIndexOf(',');
    if (split < 0) return;
    const text = input.value;
    add(text.slice(0, split));
    input.value = text.slice(split + 1);
  };
  setValue(values);
  input.value = options.query ?? '';
  return { setValue };
}

function optionRow(option: InputOption, selected: boolean, multi: boolean, query: string) {
  const row = el('div', 'keanu-ic-item');
  row.setAttribute('role', 'option');
  row.setAttribute('aria-selected', String(selected));
  if (option.disabled) row.setAttribute('aria-disabled', 'true');
  if (multi) {
    const check = el('span', 'keanu-ic-check');
    if (selected) check.append(icon('check'));
    row.append(check);
  }
  if (option.tone) row.append(el('span', 'keanu-ic-dot keanu-ic-' + option.tone));
  if (option.avatar) row.append(avatar(option.avatar));
  const { label } = option;
  const text = el('span', 'keanu-ic-grow');
  const start = label.toLowerCase().indexOf(query);
  if (query && start >= 0) {
    const end = start + query.length;
    text.append(label.slice(0, start), el('mark', '', label.slice(start, end)), label.slice(end));
  } else text.textContent = label;
  row.append(text);
  if (option.meta) row.append(el('span', 'keanu-ic-meta', option.meta));
  if (selected && !multi) {
    const tick = el('span', 'keanu-ic-tick');
    tick.append(icon('check'));
    row.append(tick);
  }
  return row;
}

function createRow(label: string, it: boolean) {
  const row = el('div', 'keanu-ic-item');
  row.setAttribute('role', 'option');
  row.setAttribute('aria-selected', 'false');
  const glyph = el('span', 'keanu-ic-add-glyph');
  glyph.append(icon('add'));
  const text = el('span', 'keanu-ic-grow', it ? 'Crea ' : 'Create ');
  text.append(el('strong', '', '“' + label + '”'));
  const enter = el('span', 'keanu-ic-key', '↵');
  enter.setAttribute('aria-hidden', 'true');
  row.append(glyph, text, enter);
  return row;
}

function valuesOf(value: string | Values): Values {
  return typeof value === 'string' ? (value ? [value] : []) : value;
}

function picker<T extends string | Values>(field: Field<T>, kind: 'select' | 'combobox' | 'multiselect', result: (values: Values) => T): Control<T> {
  const { root, uid, it, options } = field;
  const multi = kind === 'multiselect';
  const combo = kind === 'combobox';
  const items = [...(options.options ?? [])];
  const find = (value: string) => items.find(option => option.value === value);
  const { box, input } = editor(field, multi);
  const tokens = el('span', 'keanu-ic-tokens');
  const detail = root.parentElement?.querySelector('#' + uid + '-detail');
  const clear = button(combo ? 'keanu-ic-clear' : 'keanu-ic-link-button', it ? 'Cancella' : 'Clear', combo ? 'close' : undefined);
  const arrow = icon('chevron-down');
  if (multi) box.prepend(tokens);
  if (combo) box.prepend(icon('search'));
  else box.append(arrow);
  input.readOnly = kind === 'select';
  input.setAttribute('role', 'combobox');
  if (!input.readOnly) input.setAttribute('aria-autocomplete', 'list');
  const layer = el('div', 'keanu-ic-layer keanu-ic-choice-layer');
  const list = el('div');
  list.id = uid + '-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-labelledby', uid + '-label');
  if (multi) list.setAttribute('aria-multiselectable', 'true');
  input.setAttribute('aria-controls', list.id);
  const footer = el('div', 'keanu-ic-layer-foot keanu-ic-split-foot');
  const count = el('span');
  count.setAttribute('role', 'status');
  footer.append(count);
  if (multi) footer.append(clear);
  list.onmousedown = event => event.preventDefault();

  let values = valuesOf(field.value);
  let query = input.readOnly ? '' : options.query ?? '';
  let enabled: HTMLElement[] = [];
  let active: HTMLElement | undefined;
  let initial = options.activeIndex;

  function activate(row?: HTMLElement) {
    active?.classList.remove('keanu-ic-active');
    active = row;
    if (row) {
      row.classList.add('keanu-ic-active');
      input.setAttribute('aria-activedescendant', row.id);
    } else input.removeAttribute('aria-activedescendant');
  }

  function choose(option: InputOption) {
    if (option.disabled || input.disabled) return;
    if (!find(option.value)) items.push(option);
    const value = option.value;
    const next = values.includes(value) ? values.filter(key => key !== value) : [...values, value];
    commit(multi ? next : [value]);
  }

  function refresh(preferred?: string) {
    const search = query.trim().toLowerCase();
    const matches = items.filter(option => option.label.toLowerCase().includes(search));
    const create = combo && options.allowCreate && search && !matches.length && !find(query.trim());
    const total = Math.max(options.total ?? 0, items.length);
    const noun = options.optionName ?? '';
    layer.replaceChildren();
    list.replaceChildren();
    enabled = [];
    let group = list;
    let preferredRow: HTMLElement | undefined;
    if (!matches.length) {
      const empty = el('div', 'keanu-ic-empty-row');
      empty.setAttribute('role', 'status');
      empty.append(icon('search-off'), it ? 'Nessun risultato' : noun ? 'No ' + noun + ' match' : 'No matches');
      layer.append(empty);
      if (create) {
        layer.append(el('hr'));
        matches.push({ label: query.trim(), value: query.trim() });
      }
    }
    layer.append(list);
    matches.forEach((option, index) => {
      if (option.group !== matches[index - 1]?.group) {
        group = list;
        if (option.group) {
          group = el('div');
          group.setAttribute('role', 'group');
          group.setAttribute('aria-label', option.group);
          const title = el('div', 'keanu-ic-group-label', option.group);
          title.setAttribute('aria-hidden', 'true');
          group.append(title);
          list.append(group);
        }
      }
      const selected = values.includes(option.value);
      const row = create ? createRow(option.label, it) : optionRow(option, selected, multi, search);
      row.id = uid + '-option-' + index;
      group.append(row);
      if (option.disabled) return;
      row.onpointermove = () => activate(row);
      row.onclick = () => choose(option);
      enabled.push(row);
      if (initial !== undefined ? index === initial : preferred !== undefined ? preferred === option.value : selected && !multi) preferredRow = row;
    });
    initial = undefined;
    if (multi || (combo && matches.length && !create)) {
      count.textContent = (multi ? values.length : matches.length) + (it ? ' di ' : ' of ') + total + (combo && noun ? ' ' + noun : '');
      layer.append(footer);
    }
    activate(preferredRow ?? enabled[0]);
  }

  function display() {
    input.value = query || (!multi && values[0] ? find(values[0])?.label ?? values[0] : '');
    if (combo) {
      if (input.value) box.append(clear);
      else clear.remove();
    }
    clear.disabled = input.disabled || (multi && !values.some(value => !find(value)?.disabled));
    if (!multi) return;
    if (detail) detail.textContent = values.length + (it ? ' selezionati' : ' selected');
    tokens.replaceChildren(...values.map(value => {
      const option = find(value) ?? { value, label: value };
      return token(option, it, input.disabled, () => choose(option));
    }));
  }

  display();
  const menu = popup(field, input, layer, open => {
    if (open) refresh();
    else {
      query = '';
      activate();
      display();
    }
  });
  function setValue(value: T) {
    values = valuesOf(value);
    query = '';
    display();
    if (menu.isOpen()) refresh();
  }

  function commit(next: Values) {
    const value = result(next);
    input.focus();
    if (!multi) menu.close();
    setValue(value);
    field.change(value);
  }

  clear.onclick = event => {
    event.stopPropagation();
    commit(multi ? values.filter(value => find(value)?.disabled) : []);
  };
  box.onclick = event => {
    if (input.disabled) return;
    input.focus();
    if (input.readOnly || (multi && event.target !== input)) menu.toggle();
    else menu.open();
  };
  input.oninput = () => {
    if (input.disabled || input.readOnly) return;
    query = input.value;
    if (combo) {
      if (query) box.append(clear);
      else clear.remove();
    }
    if (menu.isOpen()) refresh();
    else menu.open();
  };

  let prefix = '';
  let lastKey = 0;
  input.onkeydown = event => {
    if (event.isComposing || event.ctrlKey || event.metaKey || input.disabled) return;
    const { key } = event;
    const open = menu.isOpen();
    const last = values.at(-1);
    if (multi && key === 'Backspace' && !input.value && last !== undefined) {
      if (!find(last)?.disabled) commit(values.slice(0, -1));
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (!open) menu.open();
      const direction = key === 'ArrowDown' ? 1 : -1;
      const index = active ? enabled.indexOf(active) : -1;
      if (open && enabled.length) activate(enabled[(index + direction + enabled.length) % enabled.length]);
      else if (!open && direction < 0 && !values.length) activate(enabled.at(-1));
    } else if ((input.readOnly || (open && !input.value)) && (key === 'Home' || key === 'End')) {
      if (!open) menu.open();
      activate(key === 'Home' ? enabled[0] : enabled.at(-1));
    } else if ((key === 'Enter' && (open || input.readOnly)) || (key === ' ' && input.readOnly)) {
      if (open) active?.click();
      else menu.open();
    } else if (input.readOnly && key.length === 1 && !event.altKey) {
      prefix = (event.timeStamp - lastKey < 600 ? prefix : '') + key.toLowerCase();
      lastKey = event.timeStamp;
      if (!open) menu.open();
      const match = items.find(option => !option.disabled && option.label.toLowerCase().startsWith(prefix));
      if (match) refresh(match.value);
    } else return;
    event.preventDefault();
    active?.scrollIntoView?.({ block: 'nearest' });
  };
  return { setValue };
}

const single = (values: Values) => values[0] ?? '';

export function select(field: Field<string>): Control<string> {
  return picker(field, 'select', single);
}
export function combobox(field: Field<string>): Control<string> {
  return picker(field, 'combobox', single);
}
export function multiselect(field: Field<Values>): Control<Values> {
  return picker(field, 'multiselect', values => values);
}
