import { glyph } from './icons.mjs';

export function icon(name) {
  return `<svg class="symbol" aria-hidden="true"><use href="sprite.svg#keanu-icon-${name}"></use></svg>`;
}

const symbols = {
  'login-page': 'lock', 'courtesy-page': 'error', carousel: 'image', consent: 'tune',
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

const traffic = `<span class="traffic"><i></i><i></i><i></i>${glyph('panel')}</span>`;

export function miniature(id, t, style) {
  const print = name => `<img src="examples/angular/en/landscape/${name}.svg" alt="" loading="lazy">`;
  const block = '<i class="line"></i>';
  const chart = `<svg class="chart" viewBox="0 0 118 48"><path d="M1 43 Q9 34 15 36 T31 25 T46 31 T66 20 T87 18 T117 3 V48H1Z" opacity=".13" fill="currentColor"/><path d="M1 43 Q9 34 15 36 T31 25 T46 31 T66 20 T87 18 T117 3" stroke="currentColor" stroke-width="2.5" fill="none"/></svg>`;
  switch (id) {
    case 'login-page': return `<div class="tiny small-login">
      <div>${block}<span>••••••</span><em>${t('signIn')}</em></div>${print('ridge')}</div>`;
    case 'courtesy-page': return `<div class="tiny small-error">
      <div>${block}<strong>404</strong></div>${block}<em>${icon('arrow-back')}</em>${print('arcade')}</div>`;
    case 'carousel': return `<div class="small-slider">${icon('chevron-left')}
      <div class="tiny">${print('lagoon')}
      <div><i></i><i></i><i></i></div></div>${icon('chevron-right')}</div>`;
    case 'consent': return `<div class="tiny small-consent"><span>${icon('tune')}${t('privacy')}</span>
      <div>${icon('check')}${block}</div><div><i></i>${block}</div><footer><i></i><i></i></footer></div>`;
    case 'button': return `<b class="primary">${icon('add')} ${t('add')}</b><b>${t('cancel')}</b>`;
    case 'kpi': return `<div class="tiny metric"><small>${t('sales')}</small><strong>€ 24.860</strong>${chart}</div>`;
    case 'switch': return `<i class="switch on"></i><i class="switch"></i>`;
    case 'segmented-control': return `<div class="tiny segments"><b>${icon('calendar')}</b>${icon('menu')}${icon('stock')}</div>`;
    case 'table': return `<div class="tiny rows">${['Stella','Marina','Aurora'].map((name,i)=>`<span>${name} <em>${[12,34,61][i]}%</em>${block}</span>`).join('')}</div>`;
    case 'notice': case 'messages': return `<b>${icon('check-circle')} ${t('notice')}</b>`;
    case 'password-field': return `<div class="tiny form small-password">••••••••${icon('visibility')}</div>`;
    case 'field': case 'field-error': return `<div class="tiny form">${icon('edit')}${t('name')}</div>`;
    case 'pager': return `${icon('chevron-left')}<b class="primary">1</b> 2&emsp;3 ${icon('chevron-right')}`;
    case 'command-palette': return '<kbd>⌘</kbd><kbd>K</kbd>';
    case 'status-chip': return `<b>● ${t('statusReady')}</b><b>● ${t('draft')}</b>`;
    case 'progress': case 'skeleton': return `<div class="tiny bars">${block.repeat(3)}</div>`;
    case 'choice': case 'choices': return `<b class="primary">${icon('check')}</b>${block}`;
    case 'countdown': return `${icon('time')} <strong>00:32</strong>`;
    case 'icon': return ['attachment','assistant','notifications'].map(name=>`<b>${icon(name)}</b>`).join('');
    case 'language-menu': case 'flag': return `<b>${icon('language')} IT ${icon('chevron-down')}</b>`;
    case 'sidebar': return `<div class="tiny small-app"><div>${style === 'mac' ? traffic : ''}${['grid','star','list'].map(name=>'<span>'+glyph(name)+block+'</span>').join('')}</div>
      <section>${block}<i></i>${block}</section></div>`;
    case 'page-header': return `<div class="tiny small-header"><div>${block}<strong>${t('projects')}</strong></div><b class="primary">${icon('add')}</b></div>`;
    case 'card': case 'phone-fold': case 'scroll-row':
      return `<div class="tiny pane">${componentIcon(id)}<div>${block.repeat(3)}</div></div>`;
    default: return `<div class="tiny window">${componentIcon(id)}${block}<i></i></div>`;
  }
}

export function styleArt(style,t) {
  if (style === 'mac') return miniature('sidebar',t,style);
  if (style === 'ai-native') {
    return `<div class="small-copilot" aria-hidden="true">
      <section>${icon('document')}<strong>North</strong><i></i><i></i><i></i></section>
      <div>${glyph('spark')}<span>${t('assistant')}</span><i></i><i></i><footer>${icon('attachment')}${glyph('send')}</footer></div>
    </div>`;
  }
  if (!['tide','studio','expressive','fluent','linear','spatial','editorial'].includes(style)) {
    return `${miniature('kpi',t)}<b class="primary">${icon('add')}${t('add')}</b>`;
  }
  return `<div class="project-list" aria-hidden="true">
    <strong>${t('projects')}${icon('add')}</strong>
    <div>${[['grid','all',24],['star','saved',8],['list','drafts',3]].map(([symbol,label,count])=>
      `<span>${glyph(symbol)}${t(label)}<small>${count}</small></span>`).join('')}</div>
  </div>`;
}

export function desktopArt(t) {
  return `<span class="landscape" aria-hidden="true">
    <span class="app-window">
      ${traffic}
      <span class="question">${t('question')}</span>
      <span class="answer">${glyph('spark')}${t('answer')}</span>
      <span class="bubble-tools">${icon('copy')}${icon('refresh')}${glyph('fork')}</span>
      <span class="composer">${icon('add')} ${t('ask')} ${glyph('send')}</span>
    </span>
  </span>`;
}
