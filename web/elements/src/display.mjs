import { formatKpi } from '../../core/ui-core/dist/src/kpi.js';
import { button, ElementView, locale, natural, node, option, text } from './shared.mjs';

export class Action extends ElementView {
  static observedAttributes = ['type', 'variant', 'disabled', 'name', 'value'];

  init() {
    this.control = button('keanu-button', '');
    this.control.replaceChildren(...this.childNodes);
    this.replaceChildren(this.control);
  }

  render() {
    const variant = this.getAttribute('variant');
    for (const kind of ['primary', 'danger']) this.control.classList.toggle('keanu-button-' + kind, kind === variant);
    const type = this.getAttribute('type');
    this.control.type = ['submit', 'reset'].includes(type) ? type : 'button';
    this.control.disabled = this.hasAttribute('disabled');
    this.control.name = this.getAttribute('name') || '';
    this.control.value = this.getAttribute('value') || '';
  }

  focus(options) { this.control.focus(options); }
  click() { this.control.click(); }
  get disabled() { return this.control.disabled; }
  set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }
}

export class Header extends ElementView {
  static observedAttributes = ['heading', 'context', 'layout', 'description'];

  init() {
    this.classList.add('keanu-page-header');
    this.context = node('p', 'keanu-page-header-context');
    this.heading = node('h1', 'keanu-page-header-title');
    this.description = node('p', 'keanu-page-header-description');
    const heading = node('div', 'keanu-page-header-heading', this.context, this.heading);
    const actions = node('div', 'keanu-page-header-actions', ...this.childNodes);
    this.replaceChildren(node('header', 'keanu-page-header-row', heading, actions, this.description));
  }

  render() {
    this.dataset.layout = option(this, 'page-header', 'layout');
    for (const key of ['heading', 'context', 'description']) {
      this[key].textContent = this.getAttribute(key) || '';
      this[key].hidden = !this[key].textContent;
    }
  }
}

export class Kpi extends ElementView {
  static observedAttributes = ['label', 'value', 'format', 'lang'];

  init() {
    this.classList.add('keanu-kpi');
    this.label = node('p', 'keanu-kpi-label');
    this.amount = node('p', 'keanu-kpi-value');
    this.replaceChildren(this.label, this.amount);
  }

  render() {
    const value = this.getAttribute('value');
    const ready = Boolean(value?.trim()) && Number.isFinite(Number(value));
    this.dataset.keanuState = ready ? 'ready' : 'empty';
    this.label.textContent = this.getAttribute('label') || '';
    this.amount.textContent = ready ? formatKpi(locale(this), Number(value), option(this, 'kpi', 'format')) : text(this, 'kpi.empty');
  }
}

export class Notice extends ElementView {
  static observedAttributes = ['tone', 'surface', 'message'];

  init() {
    this.classList.add('keanu-notice');
    this.initial = this.textContent;
    this.content = node('span', 'keanu-notice-message');
    this.content.setAttribute('aria-atomic', 'true');
    this.replaceChildren(node('div', 'keanu-notice-body', this.content));
  }

  render() {
    this.dataset.tone = option(this, 'notice', 'tone');
    this.dataset.surface = option(this, 'notice', 'surface');
    this.content.setAttribute('role', this.dataset.tone === 'error' ? 'alert' : 'status');
    this.content.textContent = this.getAttribute('message') ?? this.initial;
  }
}

export class Status extends ElementView {
  static observedAttributes = ['tone'];

  init() {
    this.classList.add('keanu-status-chip');
    this.replaceChildren(node('span', 'keanu-status-label', ...this.childNodes));
  }

  render() {
    this.dataset.tone = option(this, 'status-chip', 'tone') || 'neutral';
  }
}

export class Progress extends ElementView {
  static observedAttributes = ['value', 'percentage', 'label', 'lang'];

  init() {
    this.classList.add('keanu-progress');
    this.label = node('span');
    this.percent = node('span', 'keanu-progress-value');
    this.percent.setAttribute('aria-hidden', 'true');
    this.bar = node('progress', 'keanu-progress-bar');
    this.bar.max = 100;
    const label = node('span', 'keanu-progress-label', this.label, this.percent);
    this.replaceChildren(node('label', 'keanu-progress-field', label, this.bar));
  }

  render() {
    const value = this.getAttribute('value');
    this.label.textContent = this.getAttribute('label') || '';
    if (value?.trim() && Number.isFinite(Number(value))) this.bar.value = Number(value);
    else this.bar.removeAttribute('value');
    this.percent.textContent = this.bar.position >= 0 && this.hasAttribute('percentage')
      ? new Intl.NumberFormat(locale(this), { style: 'percent' }).format(this.bar.position) : '';
  }
}

export class Empty extends ElementView {
  static observedAttributes = ['kind', 'heading', 'help', 'lang'];

  init() {
    this.classList.add('keanu-empty-state');
    this.heading = node('h2', 'keanu-empty-state-heading');
    this.help = node('p', 'keanu-empty-state-help');
    this.replaceChildren(node('div', 'keanu-empty-state-body', this.heading, this.help, ...this.childNodes));
  }

  render() {
    const kinds = { 'first-use':'firstUse', 'filtered-empty':'filtered', 'no-permission':'permission', 'no-data':'noData' };
    const key = 'empty.' + kinds[option(this, 'empty-state', 'kind')];
    this.heading.textContent = this.getAttribute('heading') || text(this, key + '.title');
    this.help.textContent = this.getAttribute('help') || text(this, key + '.help');
  }
}

export class Skeleton extends ElementView {
  static observedAttributes = ['rows'];

  init() {
    this.classList.add('keanu-skeleton');
    this.setAttribute('aria-hidden', 'true');
  }

  render() {
    const length = Math.min(20, natural(this.getAttribute('rows'), 1));
    this.replaceChildren(...Array.from({ length }, () => node('div', 'keanu-skeleton-row')));
  }
}
