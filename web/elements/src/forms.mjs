import { ElementView, node } from './shared.mjs';

let sequence = 0;
const unique = () => 'keanu-web-' + ++sequence;
const attributes = ['name', 'disabled', 'required', 'value', 'checked', 'placeholder', 'autocomplete', 'readonly', 'min', 'max', 'step', 'minlength', 'maxlength', 'pattern'];

// Keep a single real input in the light DOM. Validation, form ownership, autofill,
// fieldset disabling and FormData all use the same node, even after reparenting.
class Control extends ElementView {
  static observedAttributes = [...attributes, 'hint', 'label', 'error'];

  pending = {};

  attach(control) {
    this.control = control;
    // Include properties assigned by a host while waiting for custom element upgrade.
    for (const prop of ['value', 'checked', 'disabled']) {
      if (Object.hasOwn(this, prop)) {
        const value = this[prop];
        Reflect.deleteProperty(this, prop);
        this.pending[prop] = value;
      }
    }
    for (const name of attributes) if (this.hasAttribute(name)) this.forward(name);
    Object.assign(control, this.pending);
    this.pending = {};
    this.label = node('label');
    this.label.htmlFor = control.id ||= unique();
    this.error = node('p', 'keanu-field-error', node('span', 'keanu-field-explanation'));
    this.error.id = unique() + '-error';
    this.error.setAttribute('aria-live', 'polite');
    this.describedBy = control.getAttribute('aria-describedby') || '';
    control.addEventListener('invalid', () => this.validate(true));
    control.addEventListener('blur', () => this.validate(true));
    control.addEventListener('input', () => this.validate());
    control.addEventListener('change', () => this.validateSelection());
  }

  connectedCallback() {
    super.connectedCallback();
    this.control.form?.addEventListener('reset', this.reset);
    this.ownerForm = this.control.form;
  }

  disconnectedCallback() {
    this.ownerForm?.removeEventListener('reset', this.reset);
    this.ownerForm = undefined;
  }

  reset = event => {
    window.queueMicrotask(() => {
      if (!event.defaultPrevented && event.target === this.ownerForm) this.validate(false);
    });
  };

  forward(name) {
    const value = this.getAttribute(name);
    if (value === null) this.control.removeAttribute(name);
    else this.control.setAttribute(name, value);
  }

  render(name) {
    if (attributes.includes(name)) this.forward(name);
    this.label.textContent = this.getAttribute('label') || '';
    if (this.hint) this.hint.textContent = this.getAttribute('hint') || '';
    this.validate();
  }

  validate(touched = this.touched) {
    this.touched = touched;
    const invalid = touched && this.control.willValidate && !this.control.validity.valid;
    const explanation = invalid ? this.getAttribute('error') || this.control.validationMessage : '';
    if (this.error.textContent !== explanation) this.error.firstChild.textContent = explanation;
    if (invalid) this.control.setAttribute('aria-invalid', 'true');
    else this.control.removeAttribute('aria-invalid');
    const ids = [this.describedBy, this.hint?.textContent && this.hint.id, invalid && this.error.id].filter(Boolean);
    if (ids.length) this.control.setAttribute('aria-describedby', ids.join(' '));
    else this.control.removeAttribute('aria-describedby');
  }

  validateSelection() {
    this.validate();
    const { type, name, form } = this.control;
    if (type !== 'radio' || !name) return;
    // Only the selected radio fires change, but the whole group's validity can change.
    for (const choice of this.getRootNode().querySelectorAll('keanu-web-choice')) {
      const peer = choice.control;
      if (choice !== this && choice.touched && peer.type === 'radio' && peer.name === name && peer.form === form) {
        choice.validate();
      }
    }
  }

  setCustomValidity(message) { this.control.setCustomValidity(message); this.validate(); }
  focus(options) { this.control.focus(options); }
  get value() { return this.control?.value ?? this.pending.value; }
  set value(value) {
    if (!this.control) this.pending.value = value;
    else { this.control.value = value; this.validate(); }
  }
  get disabled() { return this.control?.disabled ?? this.hasAttribute('disabled'); }
  set disabled(value) {
    this.toggleAttribute('disabled', Boolean(value));
    if (this.control) { this.control.disabled = Boolean(value); this.validate(); }
    else this.pending.disabled = Boolean(value);
  }
}

export class Field extends Control {
  init() {
    const supplied = this.querySelector(':scope > :is(input,textarea,select)');
    const control = supplied || node('input');
    if (!supplied) control.type = this.getAttribute('type') || 'text';
    this.attach(control);
    this.classList.add('keanu-field');
    this.label.className = 'keanu-field-label';
    this.hint = node('p', 'keanu-field-hint');
    this.hint.id = unique() + '-hint';
    control.classList.add('keanu-' + control.localName);
    this.replaceChildren(this.label, control, this.hint, this.error);
  }
}

export class Choice extends Control {
  init() {
    const control = this.querySelector(':scope > input') || node('input');
    const toggle = this instanceof Toggle;
    control.type = !toggle && (this.getAttribute('type') || control.type) === 'radio' ? 'radio' : 'checkbox';
    if (toggle) control.setAttribute('role', 'switch');
    this.attach(control);
    control.classList.add(toggle ? 'keanu-switch' : 'keanu-' + control.type);
    this.label = node('span');
    this.replaceChildren(node('label', 'keanu-choice', control, this.label), this.error);
  }

  get checked() { return this.control?.checked ?? this.pending.checked; }
  set checked(value) {
    if (!this.control) this.pending.checked = value;
    else { this.control.checked = value; this.validateSelection(); }
  }
}

export class Toggle extends Choice {}

export class Segments extends ElementView {
  static observedAttributes = ['label', 'disabled', 'fill', 'show-label'];

  init() {
    this.legend = node('legend', 'keanu-segmented-control-legend');
    this.group = node('fieldset', 'keanu-segmented-control', this.legend);
    this.group.setAttribute('role', 'radiogroup');
    const name = this.getAttribute('name') || unique();
    for (const label of this.querySelectorAll(':scope > label')) {
      const radio = label.querySelector('input[type=radio]');
      if (!radio) continue;
      radio.name = name;
      radio.classList.add('keanu-segmented-control-input');
      label.classList.add('keanu-segmented-control-option');
      this.group.append(label);
    }
    this.replaceChildren(this.group);
  }

  render() {
    this.legend.textContent = this.getAttribute('label') || '';
    this.group.disabled = this.hasAttribute('disabled');
    this.group.toggleAttribute('data-fill', this.hasAttribute('fill'));
    this.group.toggleAttribute('data-show-label', this.hasAttribute('show-label'));
    this.legend.classList.toggle('keanu-visually-hidden', !this.hasAttribute('show-label'));
  }

  get value() { return this.group.querySelector('input:checked')?.value ?? ''; }
  set value(value) {
    for (const radio of this.group.querySelectorAll('input')) radio.checked = radio.value === value;
  }
}
