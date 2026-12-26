import { ICON_NAMES, iconPath } from '@keanui/design';

export interface InputOption {
  value: string;
  label: string;
  meta?: string;
  group?: string;
  disabled?: boolean;
  invalid?: boolean;
  avatar?: string;
  tone?: 'success' | 'warning' | 'muted';
  icon?: string;
  count?: number;
}

export interface InputOptions {
  label: string;
  hint?: string;
  detail?: string;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
  name?: string;
  locale?: string;
  options?: readonly InputOption[];
  min?: number | string;
  max?: number | string;
  step?: number;
  unit?: string;
  length?: number;
  allowCreate?: boolean;
  multiple?: boolean;
  open?: boolean;
  query?: string;
  today?: string;
  marks?: readonly number[];
  loading?: boolean;
  icon?: string;
  count?: number;
  activeIndex?: number;
  optionName?: string;
  total?: number;
}

export interface Field<T> {
  root: HTMLElement;
  options: InputOptions;
  value: T;
  change: (value: T) => void;
  it: boolean;
  uid: string;
  signal: AbortSignal;
}

export interface Control<T> {
  setValue(value: T): void;
  destroy?(): void;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function icon(name: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 -960 960 960');
  svg.setAttribute('class', 'keanu-ic-icon keanu-ic-small');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  const known = ICON_NAMES.find(key => key === name);
  if (known) path.setAttribute('d', iconPath(known));
  svg.append(path);
  return svg;
}

export function button(className: string, label: string, iconName?: string): HTMLButtonElement {
  const node = el('button', className);
  node.type = 'button';
  if (iconName) {
    node.setAttribute('aria-label', label);
    node.append(icon(iconName));
  } else node.textContent = label;
  return node;
}

export function popup<T>({root, options, signal, uid}: Field<T>, trigger: HTMLElement, layer: HTMLElement, onOpen?: (open: boolean) => void) {
  layer.classList.add('keanu-ic-layer');
  layer.id ||= uid + '-popup';
  layer.hidden = true;
  root.append(layer);
  trigger.setAttribute('aria-expanded', 'false');
  if (!trigger.hasAttribute('aria-controls')) trigger.setAttribute('aria-controls', layer.id);

  function show(visible: boolean): void {
    if (visible === !layer.hidden || (visible && options.disabled)) return;
    layer.hidden = !visible;
    trigger.setAttribute('aria-expanded', String(visible));
    root.classList.toggle('keanu-ic-expanded', visible);
    onOpen?.(visible);
  }
  function close(): void { show(false); }
  function open(): void { show(true); }
  function toggle(): void { show(!!layer.hidden); }
  function outside(event: Event): void {
    if (!layer.hidden && !event.composedPath().includes(root)) close();
  }
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !layer.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
      trigger.focus();
    }
  }, {signal});
  document.addEventListener('pointerdown', outside, {signal, capture: true});
  document.addEventListener('focusin', outside, {signal, capture: true});
  if (options.open) open();
  return {open, close, toggle, isOpen: () => !layer.hidden};
}
