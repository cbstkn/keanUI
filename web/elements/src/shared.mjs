import { MANIFEST } from '../../core/ui-core/dist/src/manifest.js';
import { catalogueLanguage, message } from '../../core/ui-core/dist/src/catalogue.js';

const manifest = new Map(MANIFEST.map(item => [item.name, item]));

export function option(host, component, name) {
  const { values, default: fallback } = manifest.get(component).options[name];
  const value = host.getAttribute(name);
  return values.includes(value) ? value : fallback;
}

export function locale(element) {
  return catalogueLanguage(element.closest('[lang]')?.lang || 'en');
}

export function text(element, key, values) {
  return message('keanu.' + key, values, locale(element));
}

export function node(tag, classes, ...content) {
  const result = document.createElement(tag);
  if (classes) result.className = classes;
  result.append(...content);
  return result;
}

export function button(classes, label) {
  const control = node('button', classes, label);
  control.type = 'button';
  return control;
}

export function natural(value, fallback = 0) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= fallback ? number : fallback;
}

export class ElementView extends window.HTMLElement {
  connectedCallback() {
    if (!this.initialized) {
      this.init();
      this.initialized = true;
    }
    this.render();
  }

  attributeChangedCallback(name, previous, next) {
    if (this.initialized && previous !== next) this.render(name);
  }

  emit(name, detail) {
    this.dispatchEvent(new window.CustomEvent(name, { bubbles: true, composed: true, detail }));
  }
}
