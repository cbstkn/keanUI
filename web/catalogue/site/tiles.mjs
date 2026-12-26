export function icon(name) {
  return `<svg class="symbol" aria-hidden="true"><use href="sprite.svg#keanu-icon-${name}"></use></svg>`;
}

const symbols = {
  'select': 'chevron-down',
  'combobox': 'search',
  'multiselect': 'person',
  'tag-input': 'add',
  'number-input': 'add',
  'otp-input': 'lock',
  'date-picker': 'calendar',
  'date-range-picker': 'calendar',
  'time-picker': 'time',
  'slider': 'tune',
  'range-slider': 'tune',
  'toggle': 'filter',
  'toggle-group': 'settings',

  'login-page': 'lock', 'courtesy-page': 'error', carousel: 'image', scene: 'image', headline: 'edit', steps: 'sort', 'area-chart': 'stock', consent: 'tune',
  button: 'add', tooltip: 'help', icon: 'image', confirmation: 'check-circle', 'copy-feedback': 'copy',
  'command-palette': 'keyboard', 'page-header': 'document', 'scroll-row': 'more-horizontal', sidebar: 'menu',
  dialog: 'inbox', 'bottom-sheet': 'drag-handle', 'side-sheet': 'last-page', sheet: 'first-page',
  messages: 'notifications', question: 'help', notice: 'info', countdown: 'time', 'support-code': 'receipt',
  'empty-state': 'search-off', skeleton: 'sort', progress: 'play', 'field-error': 'error', pager: 'chevron-right',
  'status-chip': 'check', 'language-menu': 'language', flag: 'location', 'segmented-control': 'tune',
  card: 'document', kpi: 'stock', table: 'filter', field: 'edit', 'password-field': 'visibility', choice: 'check-circle', switch: 'settings',
  choices: 'sort', 'phone-fold': 'chevron-down', density: 'drag-handle', assistant: 'assistant',
};

export const componentIcon = id => icon(symbols[id]);

// Mount only the samples around the viewport. The full example remains the sole interaction target.
const samples = new window.IntersectionObserver(entries=>{
  for (const {target, isIntersecting} of entries) {
    if (!target.isConnected) continue;
    if (!isIntersecting) {
      target.replaceChildren();
    } else if (!target.firstChild) {
      const frame = document.createElement('iframe');
      frame.tabIndex = -1;
      frame.title = target.dataset.sample;
      frame.src = target.dataset.src;
      target.append(frame);
    }
  }
}, {rootMargin:'100px 0px'});

export function observeSamples() {
  samples.disconnect();
  for (const target of document.querySelectorAll('[data-sample]')) samples.observe(target);
}

export function specimen(id, src) {
  return `<div class="specimen" inert aria-hidden="true" data-sample="${id}" data-src="${src}"></div>`;
}
