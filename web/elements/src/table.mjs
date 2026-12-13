import { pagerModel } from '../../core/ui-core/dist/src/pager.js';
import { createDataTable } from '../../core/ui-core/dist/src/data.js';
import { formatCell } from '../../core/ui-core/dist/src/table.js';
import { button, ElementView, locale, natural, node, text } from './shared.mjs';

export class Pager extends ElementView {
  static observedAttributes = ['label', 'page', 'size', 'total', 'lang'];

  init() {
    this.classList.add('keanu-pager');
    this.dataset.layout = 'minimal';
    this.dataset.icons = 'none';
    this.range = node('p', 'keanu-pager-range');
    this.range.setAttribute('aria-live', 'polite');
    this.previous = button('keanu-button keanu-pager-previous', '');
    this.next = button('keanu-button keanu-pager-next', '');
    this.previous.onclick = () => this.turn(-1);
    this.next.onclick = () => this.turn(1);
    const turn = node('div', 'keanu-pager-turn', this.previous, this.next);
    this.nav = node('nav', 'keanu-pager-nav', this.range, turn);
    this.replaceChildren(this.nav);
  }

  turn(direction) {
    this.setAttribute('page', this.page + direction);
    if (this.previous.disabled || this.next.disabled) (this.previous.disabled ? this.next : this.previous).focus();
    this.emit('pagechange', { page: this.page });
  }

  render() {
    const total = natural(this.getAttribute('total'));
    const pageSize = natural(this.getAttribute('size') ?? 10, 1);
    this.page = Math.min(natural(this.getAttribute('page')), Math.max(0, Math.ceil(total / pageSize) - 1));
    const { range, shown, hasPrevious, hasNext } = pagerModel({ page: this.page, total, pageSize });
    this.nav.setAttribute('aria-label', this.getAttribute('label') || text(this,'pager.page'));
    this.nav.hidden = !shown;
    this.previous.disabled = !hasPrevious;
    this.next.disabled = !hasNext;
    this.range.textContent = text(this, 'pager.' + range.kind, range);
    for (const direction of ['previous','next']) {
      this[direction].textContent = text(this, 'pager.' + direction + 'Word');
      this[direction].setAttribute('aria-label', text(this, 'pager.' + direction));
    }
  }
}

export class DataTable extends ElementView {
  set options(options) {
    this.columns = options.columns;
    this.language = options.locale ?? locale(this);
    this.store = createDataTable({ key: row => String(row.id), ...options, locale: this.language });
    if (this.isConnected && this.initialized) this.connect();
  }

  init() {
    this.classList.add('keanu-table');
    // A module may load after the host has already assigned data.
    if (Object.hasOwn(this, 'options')) {
      const options = this.options;
      delete this.options;
      this.options = options;
    }
  }

  connectedCallback() {
    if (!this.initialized) {
      this.init();
      this.initialized = true;
    }
    if (this.store) this.connect();
  }

  disconnectedCallback() { this.stop?.(); }

  connect() {
    this.stop?.();
    const label = this.getAttribute('label') || text(this,'pager.page');
    const searchLabel = this.getAttribute('search');
    this.search = node('input', 'keanu-input');
    this.search.type = 'search';
    this.search.placeholder = searchLabel || '';
    this.search.setAttribute('aria-label', searchLabel || label);
    this.search.oninput = () => this.store.setQuery(this.search.value);
    const header = node('tr');
    const sorting = node('div', 'keanu-table-sorting');
    this.headers = [];
    for (const column of this.columns) {
      const heading = node('th', 'keanu-table-header', column.header);
      heading.scope = 'col';
      heading.dataset.align = column.align || 'start';
      if (column.sortable) {
        const sort = button('keanu-table-sort', column.header);
        const narrow = button('keanu-button keanu-chip', column.header);
        const indicators = [sort, narrow].map(control => {
          const indicator = node('span');
          indicator.setAttribute('aria-hidden', 'true');
          control.append(indicator);
          control.onclick = () => this.store.sortBy(column.key);
          return indicator;
        });
        heading.replaceChildren(sort);
        sorting.append(narrow);
        this.headers.push({column, heading, narrow, indicators});
      }
      header.append(heading);
    }
    this.body = node('tbody');
    this.cards = node('ul', 'keanu-table-cards');
    this.cards.setAttribute('aria-label', label);
    const caption = node('caption', 'keanu-table-caption keanu-visually-hidden', label);
    const table = node('table', 'keanu-table-grid', caption, node('thead', '', header), this.body);
    const scroll = node('div', 'keanu-table-scroll', table);
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', label);
    this.empty = node('keanu-web-empty');
    this.empty.setAttribute('role', 'status');
    this.pager = node('keanu-web-pager');
    this.pager.setAttribute('label', label);
    this.pager.addEventListener('pagechange', event => this.store.setPage(event.detail.page));
    this.scroll = scroll;
    this.sorting = sorting;
    this.replaceChildren(scroll, sorting, this.cards, this.empty, this.pager);
    if (searchLabel) this.prepend(this.search);
    this.stop = this.store.subscribe(() => {
      this.render();
      this.emit('tablechange', this.store.get());
    });
    this.render();
  }

  render() {
    const { sort, shown, page, total, size, query } = this.store.get();
    if (this.search.value !== query) this.search.value = query;
    for (const {column, heading, narrow, indicators} of this.headers) {
      const active = sort?.key === column.key;
      if (active) heading.setAttribute('aria-sort', sort.direction);
      else heading.removeAttribute('aria-sort');
      narrow.setAttribute('aria-pressed', String(active));
      narrow.setAttribute('aria-label', active
        ? text(this,'table.sorted',{column:column.header, direction:text(this,'table.' + sort.direction)})
        : text(this,'table.sortBy') + ' ' + column.header);
      for (const indicator of indicators) indicator.textContent = active ? (sort.direction === 'ascending' ? ' ↑' : ' ↓') : ' ↕';
    }
    this.empty.hidden = total > 0;
    this.empty.setAttribute('kind', query.trim() ? 'filtered-empty' : 'no-data');
    this.cards.hidden = this.scroll.hidden = this.sorting.hidden = !total;
    this.body.replaceChildren();
    this.cards.replaceChildren();
    const primary = this.columns.find(c => c.phone === 'title') || this.columns.find(c => c.phone !== 'hidden');
    for (const row of shown) {
      const tr = node('tr', 'keanu-table-row');
      const title = node('strong', 'keanu-table-card-title');
      const details = node('dl', 'keanu-table-card-details');
      for (const column of this.columns) {
        const value = formatCell(column, row[column.key], this.language);
        const cell = node('td', 'keanu-table-cell', value);
        cell.dataset.align = column.align || 'start';
        cell.dataset.format = column.format || 'text';
        tr.append(cell);
        if (column === primary) title.textContent = value;
        else if (column.phone !== 'hidden') details.append(node('div', '', node('dt', '', column.header), node('dd', '', value)));
      }
      this.body.append(tr);
      this.cards.append(node('li', 'keanu-table-card', title, details));
    }
    this.pager.setAttribute('total', total);
    this.pager.setAttribute('size', size);
    this.pager.setAttribute('page', page);
  }
}
