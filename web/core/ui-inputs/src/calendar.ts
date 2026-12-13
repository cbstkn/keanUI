import { button, el, icon, popup, type Control, type Field } from './shared.ts';

type Range = readonly [string, string];
const DAY = 86_400_000;

// Calendar arithmetic uses UTC midnight, so a change of clocks cannot shorten or extend a period.
function iso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function valid(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && iso(Date.parse(value)) === value;
}

function addDays(date: string, days: number): string {
  return iso(Date.parse(date) + days * DAY);
}

function month(date: string, offset = 0): string {
  const first = new Date(date);
  return iso(first.setUTCMonth(first.getUTCMonth() + offset, 1));
}

function weekday(date: string): number {
  return (new Date(date).getUTCDay() + 6) % 7;
}

function pickerButton<T>({ root, uid, options }: Field<T>, kind: 'time' | 'date' | 'range') {
  const trigger = button('keanu-ic-input keanu-ic-' + kind + '-input', '');
  trigger.disabled = !!options.disabled;
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', kind === 'time' ? 'listbox' : 'dialog');
  trigger.setAttribute('aria-labelledby', uid + '-label');
  trigger.setAttribute('aria-describedby', uid + '-hint ' + uid + '-error');
  if (options.error) trigger.setAttribute('aria-invalid', 'true');
  trigger.classList.toggle('keanu-ic-invalid', !!options.error);
  trigger.classList.toggle('keanu-ic-disabled', !!options.disabled);
  root.append(trigger);
  return trigger;
}

function tick() {
  const mark = el('span', 'keanu-ic-tick');
  mark.append(icon('check'));
  return mark;
}

export function datePicker(field: Field<string>): Control<string> {
  const picker = calendar({ ...field, value: [field.value, ''], change: ([value]) => field.change(value) }, false);
  return { setValue: value => picker.setValue([value, '']) };
}

export function dateRangePicker(field: Field<Range>): Control<Range> {
  return calendar(field, true);
}

function calendar(field: Field<Range>, range: boolean): Control<Range> {
  const { it, options } = field;
  const now = new Date();
  const today = valid(options.today) ? options.today : iso(now.getTime() - now.getTimezoneOffset() * 60_000);
  const min = valid(options.min) ? options.min : '0001-01-01';
  const max = valid(options.max) ? options.max : '9999-12-31';
  const allowed = (date: string) => valid(date) && date >= min && date <= max;
  const formatter = (format: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(it ? 'it-IT' : 'en-GB', { ...format, timeZone: 'UTC' }).format;
  const heading = formatter({ month: 'long', year: 'numeric' });
  const full = formatter({ dateStyle: 'full' });
  const week = formatter({ weekday: 'short' });
  const short = formatter({ month: 'short', day: 'numeric' });
  const display = (date: string, year = true) => short(Date.parse(date)).replace('Sept', 'Sep') + (year ? ' ' + date.slice(0, 4) : '');
  const join = it ? ' al ' : ' to ';
  const title = range ? (it ? 'Scegli un periodo' : 'Choose a period') : (it ? 'Scegli una data' : 'Choose a date');
  const currentQuarter = month(today, -(new Date(today).getUTCMonth() % 3));
  const presets: [string, Range][] = [
    [it ? 'Oggi' : 'Today', [today, today]],
    [it ? 'Ultimi 7 giorni' : 'Last 7 days', [addDays(today, -6), today]],
    [it ? 'Questo mese' : 'This month', [month(today), addDays(month(today, 1), -1)]],
    [it ? 'Trimestre scorso' : 'Last quarter', [month(currentQuarter, -3), addDays(currentQuarter, -1)]],
    [it ? 'Personalizzato' : 'Custom', ['', '']],
  ];
  const presetOf = ([start, end]: Range) => presets.find(([, [a, b]]) => start && start === a && end === b)?.[0];
  const trigger = pickerButton(field, range ? 'range' : 'date');
  const layer = el('div', range ? 'keanu-ic-range-layer' : 'keanu-ic-cal-layer');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', title);
  const months = el('div', range ? 'keanu-ic-months' : '');
  const foot = el('div', range ? 'keanu-ic-range-foot' : 'keanu-ic-cal-foot');
  const summary = el('span', 'keanu-ic-secondary');
  const apply = button('keanu-ic-button keanu-ic-primary', it ? 'Applica' : 'Apply');
  const list = el('div', 'keanu-ic-presets');
  let committed = field.value;
  let draft = committed;
  let cursor = today;
  let visibleMonth = month(today);

  function showValue() {
    const [start, end] = committed;
    trigger.replaceChildren(icon('calendar'));
    if (!valid(start) || (range && !valid(end))) {
      trigger.append(el('span', 'keanu-ic-placeholder', options.placeholder ?? title));
    } else if (!range) {
      trigger.append(el('span', 'keanu-ic-value', week(Date.parse(start)) + ' ' + display(start)));
    } else {
      const preset = presetOf(committed);
      if (preset) {
        const period = display(start, start.slice(0, 4) !== end.slice(0, 4)) + join + display(end);
        trigger.append(el('span', 'keanu-ic-value', preset), el('span', 'keanu-ic-muted keanu-ic-grow-text', period), icon('chevron-down'));
      } else {
        const arrow = el('span', 'keanu-ic-to');
        arrow.append(icon('arrow-forward'));
        trigger.append(el('span', 'keanu-ic-value', display(start)), arrow, el('span', 'keanu-ic-value', display(end)));
      }
    }
  }

  function commit(value: Range) {
    committed = value;
    showValue();
    overlay.close();
    trigger.focus();
    field.change(value);
  }

  function paint([start, end] = draft) {
    for (const cell of months.querySelectorAll<HTMLButtonElement>('.keanu-ic-day')) {
      const value = cell.value;
      const edge = value === start || value === end;
      const inside = value > start && value < end;
      cell.classList.toggle('keanu-ic-selected', edge);
      cell.classList.toggle('keanu-ic-range-start', !!end && value === start && start < end);
      cell.classList.toggle('keanu-ic-range-end', value === end && start < end);
      cell.classList.toggle('keanu-ic-in-range', inside);
      cell.parentElement?.setAttribute('aria-selected', String(edge || inside));
      cell.tabIndex = value === cursor ? 0 : -1;
    }
    if (!range) return;
    apply.disabled = !allowed(draft[0]) || !allowed(draft[1]) || draft[0] > draft[1];
    if (valid(start) && valid(end) && start <= end) {
      const count = 1 + (Date.parse(end) - Date.parse(start)) / DAY;
      const unit = it ? (count === 1 ? 'giorno' : 'giorni') : (count === 1 ? 'day' : 'days');
      summary.replaceChildren(el('strong', '', count + ' ' + unit), el('span', 'keanu-ic-muted', ', ' + display(start, false) + join + display(end, false)));
    } else {
      summary.textContent = start ? (it ? 'Scegli la fine' : 'Choose an end date') : title;
    }
    const selected = presetOf(draft);
    for (const item of list.querySelectorAll('button')) {
      const active = selected ? item.value === selected : item === list.lastChild;
      item.setAttribute('aria-selected', String(active));
      item.tabIndex = active ? 0 : -1;
      item.querySelector('.keanu-ic-tick')?.remove();
      if (active) item.append(tick());
    }
  }

  function between(date: string): Range {
    return date < draft[0] ? [date, draft[0]] : [draft[0], date];
  }

  function choosingEnd() {
    return range && !!draft[0] && !draft[1];
  }

  function move(event: KeyboardEvent, date: string) {
    const days: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday(date), End: 6 - weekday(date),
    };
    let next: string;
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      const offset = (event.key === 'PageDown' ? 1 : -1) * (event.shiftKey ? 12 : 1);
      const first = month(date, offset);
      const last = addDays(month(first, 1), -1);
      next = addDays(first, Math.min(Number(date.slice(-2)), Number(last.slice(-2))) - 1);
    } else {
      const delta = days[event.key];
      if (delta === undefined) return;
      next = addDays(date, delta);
    }
    event.preventDefault();
    if (!allowed(next)) return;
    cursor = next;
    const left = months.firstElementChild;
    const two = range && left && getComputedStyle(left).display !== 'none';
    if (month(next) > visibleMonth || month(next) < month(visibleMonth, two ? -1 : 0)) {
      visibleMonth = month(next, two && next < visibleMonth ? 1 : 0);
      draw();
    }
    paint(choosingEnd() ? between(next) : draft);
    focusDay();
  }

  function drawMonth(first: string, left: boolean) {
    const calendar = el('div', left ? 'keanu-ic-calendar keanu-ic-wide-only' : 'keanu-ic-calendar');
    const head = el('div', 'keanu-ic-cal-head');
    const label = heading(Date.parse(first));
    const previous = button(range && !left ? 'keanu-ic-nav-button keanu-ic-phone-nav' : 'keanu-ic-nav-button', it ? 'Mese precedente' : 'Previous month', 'chevron-left');
    const next = button('keanu-ic-nav-button', it ? 'Mese successivo' : 'Next month', 'chevron-right');
    previous.disabled = first <= month(min);
    next.disabled = first >= month(max);
    previous.onclick = () => navigate(-1, left);
    next.onclick = () => navigate(1, false);
    head.append(previous, el('strong', '', label), left ? el('span', 'keanu-ic-nav-spacer') : next);
    const grid = el('table', 'keanu-ic-cal-grid');
    grid.setAttribute('role', 'grid');
    grid.setAttribute('aria-label', label);
    if (range) grid.setAttribute('aria-multiselectable', 'true');
    const firstDay = addDays(first, -weekday(first));
    const header = grid.createTHead().insertRow();
    for (let i = 0; i < 7; i++) {
      const name = week(Date.parse(addDays(firstDay, i)));
      header.append(el('th', 'keanu-ic-dow', name[0]?.toUpperCase() + name.slice(1, 2)));
    }
    const body = grid.createTBody();
    const last = addDays(month(first, 1), -1);
    for (let i = 0; i < 42 && addDays(firstDay, i) <= last; i += 7) {
      const row = body.insertRow();
      for (let column = 0; column < 7; column++) {
        const cell = row.insertCell();
        const date = addDays(firstDay, i + column);
        const outside = date < first || date > last;
        if ((range && outside) || !valid(date)) continue;
        const day = button('keanu-ic-day', String(Number(date.slice(-2))));
        day.value = date;
        day.disabled = !allowed(date);
        day.setAttribute('aria-label', full(Date.parse(date)));
        day.classList.toggle('keanu-ic-outside', outside);
        if (date === today) day.setAttribute('aria-current', 'date');
        if (range && date === first) day.classList.add('keanu-ic-cap-start');
        if (range && date === last) day.classList.add('keanu-ic-cap-end');
        day.onkeydown = event => move(event, date);
        day.onmouseenter = () => { if (!day.disabled && choosingEnd()) paint(between(date)); };
        day.onclick = () => {
          if (!range) return commit([date, '']);
          cursor = date;
          draft = choosingEnd() ? between(date) : [date, ''];
          paint();
        };
        cell.append(day);
      }
    }
    calendar.append(head, grid);
    months.append(calendar);
  }

  function draw() {
    months.replaceChildren();
    if (range) drawMonth(month(visibleMonth, -1), true);
    drawMonth(visibleMonth, false);
    paint();
  }

  function navigate(offset: number, left: boolean) {
    visibleMonth = month(visibleMonth, offset);
    cursor = visibleMonth < min ? min : visibleMonth;
    draw();
    const target = left ? '.keanu-ic-wide-only button' : offset < 0 ? '.keanu-ic-calendar:last-child button' : '.keanu-ic-calendar:last-child .keanu-ic-nav-button:last-child';
    const nav = months.querySelector<HTMLButtonElement>(target);
    if (nav && !nav.disabled) nav.focus();
    else focusDay();
  }

  function focusDay() {
    months.querySelector<HTMLButtonElement>('.keanu-ic-day[tabindex="0"]')?.focus();
  }

  function reset(value: Range) {
    draft = value;
    const date = valid(value[1]) ? value[1] : valid(value[0]) ? value[0] : today;
    cursor = date < min ? min : date > max ? max : date;
    visibleMonth = month(cursor);
    draw();
  }

  if (range) {
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', it ? 'Periodi' : 'Presets');
    for (const [label, period] of presets) {
      const item = button('keanu-ic-item', label);
      item.value = label;
      item.disabled = !!period[0] && !period.every(allowed);
      item.setAttribute('role', 'option');
      item.onclick = () => {
        reset(period);
        if (!period[0]) focusDay();
      };
      item.onkeydown = event => {
        const available = [...list.querySelectorAll<HTMLButtonElement>('button:enabled')];
        const index = available.indexOf(item);
        const targets: Record<string, number> = {
          ArrowDown: index + 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowLeft: index - 1,
          Home: 0, End: available.length - 1,
        };
        const target = targets[event.key];
        if (target === undefined) return;
        event.preventDefault();
        available[target]?.focus();
      };
      list.append(item);
    }
    months.onmouseleave = () => { if (choosingEnd()) paint(); };
    layer.append(list);
    summary.setAttribute('role', 'status');
    const actions = el('span', 'keanu-ic-actions');
    const cancel = button('keanu-ic-button keanu-ic-ghost', it ? 'Annulla' : 'Cancel');
    cancel.onclick = () => { overlay.close(); trigger.focus(); };
    apply.onclick = () => commit(draft);
    actions.append(cancel, apply);
    foot.append(summary, actions);
  } else {
    const current = button('keanu-ic-button keanu-ic-ghost keanu-ic-small', it ? 'Oggi' : 'Today');
    current.disabled = !allowed(today);
    current.onclick = () => commit([today, '']);
    const clear = button('keanu-ic-button keanu-ic-ghost keanu-ic-small', it ? 'Cancella' : 'Clear');
    clear.onclick = () => commit(['', '']);
    foot.append(current, clear);
  }
  layer.append(months, foot);
  if (trigger.disabled) {
    for (const action of layer.querySelectorAll('button')) action.disabled = true;
  }
  showValue();
  const overlay = popup(field, trigger, layer, open => { if (open) reset(committed); });
  if (!range && options.open && options.activeIndex !== undefined) {
    const active = months.querySelectorAll('.keanu-ic-day:not(.keanu-ic-outside)')[options.activeIndex];
    active?.classList.add('keanu-ic-is-hover');
    const clear = () => active?.classList.remove('keanu-ic-is-hover');
    layer.addEventListener('pointermove', clear, { once: true });
    layer.addEventListener('keydown', clear, { once: true });
  }
  trigger.onclick = () => {
    overlay.toggle();
    if (overlay.isOpen()) focusDay();
  };
  trigger.onkeydown = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    overlay.open();
    focusDay();
  };
  return {
    setValue(value) {
      committed = value;
      showValue();
      if (overlay.isOpen()) reset(value);
    },
  };
}

function minutes(time: unknown, fallback: number) {
  return typeof time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
    ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : fallback;
}

export function timePicker(field: Field<string>): Control<string> {
  const { it, options, uid } = field;
  const trigger = pickerButton(field, 'time');
  const layer = el('div', 'keanu-ic-time-layer');
  const scroll = el('div', 'keanu-ic-time-scroll');
  scroll.id = uid + '-times';
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'listbox');
  scroll.setAttribute('aria-labelledby', uid + '-label');
  trigger.setAttribute('aria-controls', scroll.id);
  layer.append(scroll);
  const min = minutes(options.min, 0);
  const max = minutes(options.max, 1439);
  const step = options.step && Number.isInteger(options.step) && options.step > 0 ? options.step : 15;
  const items: HTMLElement[] = [];
  let active = 0;
  let value = field.value;

  function highlight(index: number, center = true) {
    items[active]?.classList.remove('keanu-ic-active');
    active = Math.max(0, Math.min(index, items.length - 1));
    const item = items[active];
    if (!item) return;
    item.classList.add('keanu-ic-active');
    trigger.setAttribute('aria-activedescendant', item.id);
    scroll.setAttribute('aria-activedescendant', item.id);
    if (center) scroll.scrollTop = item.offsetTop - (scroll.clientHeight - item.offsetHeight) / 2;
  }

  function show(open: boolean) {
    const text = value || options.placeholder || (it ? 'Scegli un orario' : 'Choose a time');
    trigger.replaceChildren(icon('time'), el('span', value ? 'keanu-ic-value' : 'keanu-ic-placeholder', text), icon(open ? 'chevron-up' : 'chevron-down'));
    if (open) highlight(items.findIndex(item => item.textContent === value));
    else trigger.removeAttribute('aria-activedescendant');
  }

  function setValue(next: string) {
    value = next;
    for (const item of items) {
      const selected = item.textContent === value;
      item.setAttribute('aria-selected', String(selected));
      item.querySelector('.keanu-ic-tick')?.remove();
      if (selected) item.append(tick());
    }
    show(overlay.isOpen());
  }

  function choose(time: string) {
    if (trigger.disabled) return;
    overlay.close();
    setValue(time);
    trigger.focus();
    field.change(time);
  }

  for (let i = min; i <= max; i += step) {
    const time = String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(i % 60).padStart(2, '0');
    const item = el('div', 'keanu-ic-item', time);
    item.id = uid + '-time-' + i;
    item.setAttribute('role', 'option');
    const index = items.length;
    item.onpointermove = () => { if (active !== index) highlight(index, false); };
    item.onmousedown = event => event.preventDefault();
    item.onclick = () => choose(time);
    items.push(item);
    scroll.append(item);
  }
  const overlay = popup(field, trigger, layer, show);
  setValue(value);
  if (overlay.isOpen() && options.activeIndex !== undefined) highlight(options.activeIndex, false);
  trigger.onclick = () => overlay.toggle();
  function onKey(event: KeyboardEvent) {
    const targets: Record<string, number> = {
      ArrowUp: active - 1, ArrowDown: active + 1, Home: 0, End: items.length - 1,
      PageUp: active - 7, PageDown: active + 7,
    };
    const next = targets[event.key];
    if (next !== undefined) {
      event.preventDefault();
      if (overlay.isOpen()) highlight(next);
      else overlay.open();
    } else if (overlay.isOpen() && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const time = items[active]?.textContent;
      if (time) choose(time);
    }
  }
  trigger.onkeydown = onKey;
  scroll.onkeydown = onKey;
  return { setValue };
}
