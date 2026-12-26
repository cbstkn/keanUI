import { bindInput, initialValue, inputKinds } from '../../core/ui-inputs/dist/index.js';
import { ElementView, locale } from './shared.mjs';

const strings = ['name', 'hint', 'error', 'detail', 'placeholder', 'unit', 'icon', 'query', 'today', 'locale'];
const numbers = ['step', 'length', 'count', 'total'];
const flags = ['disabled', 'open', 'multiple', 'loading'];

function json(text) {
  try { return JSON.parse(text); }
  catch { return undefined; }
}

function settings(host, kind) {
  const config = json(host.getAttribute('config')) ?? {};
  const options = { label: host.getAttribute('label') ?? '', locale: locale(host) };
  for (const key of [...strings, 'optionName']) {
    const value = host.getAttribute(key) ?? config[key];
    if (typeof value === 'string') options[key] = value;
  }
  for (const key of [...numbers, 'activeIndex', 'min', 'max']) {
    const value = host.getAttribute(key) ?? config[key];
    if ((key === 'min' || key === 'max') && kind.endsWith('-picker') && typeof value === 'string') options[key] = value;
    else if (Number.isFinite(value) || (typeof value === 'string' && Number.isFinite(Number(value)))) options[key] = Number(value);
  }
  for (const key of flags) options[key] = host.hasAttribute(key) || config[key] === true;
  options.allowCreate = host.hasAttribute('allow-create') || config.allowCreate === true;
  if (Array.isArray(config.marks)) options.marks = config.marks.filter(Number.isFinite);
  if (Array.isArray(config.options)) {
    options.options = config.options.filter(item => typeof item?.value === 'string' && typeof item.label === 'string');
  }
  return options;
}

function validValue(kind, value, fallback) {
  if (kind === 'number-input' || kind === 'slider') return Number.isFinite(value) ? value : fallback;
  if (!Array.isArray(fallback)) return typeof value === typeof fallback ? value : fallback;
  if (!Array.isArray(value) || (fallback.length && value.length !== fallback.length)) return fallback;
  const valid = kind === 'range-slider' ? Number.isFinite : item => typeof item === 'string';
  return value.every(valid) ? [...value] : fallback;
}

function stopNativeChange(event) {
  event.stopPropagation();
}

function inputElement(kind) {
  return class extends ElementView {
    static observedAttributes = ['label', 'lang', 'config', 'value', 'min', 'max', 'allow-create', ...strings, ...numbers, ...flags];

    init() {
      this.classList.add('keanu-input-' + kind);
      for (const prop of ['value', 'disabled']) {
        if (!Object.hasOwn(this, prop)) continue;
        const value = this[prop];
        Reflect.deleteProperty(this, prop);
        this[prop] = value;
      }
    }

    connectedCallback() {
      this.ownerForm = this.closest('form');
      this.ownerForm?.addEventListener('reset', this.reset);
      super.connectedCallback();
    }

    disconnectedCallback() {
      this.ownerForm?.removeEventListener('reset', this.reset);
      this.ownerForm = undefined;
      this.binding?.destroy();
      this.binding = undefined;
    }

    reset = event => {
      window.queueMicrotask(() => {
        if (event.defaultPrevented || event.target !== this.ownerForm) return;
        // The browser has also reset draft text in native editors whose committed value did not change.
        this.binding.destroy();
        this.binding = undefined;
        this.render('value');
      });
    };

    render(attribute) {
      if (attribute === 'value') this.current = undefined;
      if (!this.isConnected) return;
      this.binding ??= bindInput(this, kind, value => {
        this.current = value;
        this.emit('change', this.value);
      });
      const options = settings(this, kind);
      const fallback = initialValue(kind, options);
      let value = this.current;
      if (value === undefined && this.hasAttribute('value')) {
        const raw = this.getAttribute('value');
        value = typeof fallback === 'string' ? raw : json(raw);
      }
      this.current = validValue(kind, value, fallback);
      this.binding.update(options, this.current);
      // The public change already carries the typed value. Keep the editor's later blur event local.
      this.firstElementChild.addEventListener('change', stopNativeChange);
    }

    get value() { return Array.isArray(this.current) ? [...this.current] : this.current; }
    set value(next) {
      this.current = next;
      if (this.initialized) this.render();
    }
    get disabled() { return this.hasAttribute('disabled'); }
    set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }
  };
}

export const inputs = Object.fromEntries(inputKinds.map(kind => [kind, inputElement(kind)]));
