/**
 * Writes the mockup pages of docs/research/2026-12/ui-2026.md from their sources in src/: it inlines the icons of
 * @keanui/design, the app shell, sparklines and charts drawn from synthetic data. A research aid, not library code.
 * Run it from the repository root:
 *
 *   node docs/research/2026-12/ui-2026/mockups/render.ts
 *
 * Placeholders in a source page: {{icon:name}}, {{icon:name:small}}, {{shell:current:Crumb}}, {{spark:name}},
 * {{chart:revenue}}, {{chart:energy}}, {{chart:hours}}, {{money:184220.18}}, {{mark}}, {{site:current}} (the catalogue
 * site's header and its top navigation, one link per component page).
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { iconPath, type IconName } from '../../../../../design/src/icons.ts';

const here = new URL('.', import.meta.url).pathname;

const icon = (name: string, size = ''): string =>
  `<svg class="icon${size ? ` ${size}` : ''}" viewBox="0 -960 960 960" aria-hidden="true"><path d="${iconPath(name as IconName)}"/></svg>`;

/** The product mark: a flat glyph in one colour (unslop "Do not": no gradient tile, no sparkle). */
const mark = (): string =>
  '<span class="mark" aria-hidden="true"><svg viewBox="0 0 16 16"><path fill="currentColor" d="M3 13V3h2.2l5.6 6.6V3H13v10h-2.2L5.2 6.4V13z"/></svg></span>';

const links: readonly (readonly [string, string, string, string?])[] = [
  ['overview', 'home', 'Overview'],
  ['projects', 'document', 'Projects', '23'],
  ['budgets', 'receipt', 'Budgets'],
  ['people', 'people', 'People', '41'],
  ['assistant', 'assistant', 'Assistant'],
  ['home', 'light-mode', 'Home'],
];

function shell(current: string, crumb: string): string {
  const item = ([id, glyph, label, count]: readonly [string, string, string, string?]) =>
    `<a href="#"${id === current ? ' aria-current="page"' : ''}>${icon(glyph)}${label}${count ? `<span class="count">${count}</span>` : ''}</a>`;
  return `<div class="shell">
  <nav class="side" aria-label="Sections">
    <div class="brand-row"><span class="product">${mark()}Northwind</span><button class="button ghost small square" type="button" aria-label="Notifications">${icon('notifications', 'small')}</button></div>
    <div class="command">${icon('search', 'small')}<span>Search or jump to</span><span class="keys"><span class="key">⌘</span><span class="key">K</span></span></div>
    <div class="nav"><span class="nav-label">Workspace</span>
      ${links.slice(0, 4).map(item).join('\n      ')}
    </div>
    <div class="nav"><span class="nav-label">Personal</span>
      ${links.slice(4).map(item).join('\n      ')}
      <a href="#">${icon('inbox')}Inbox<span class="count">4</span></a>
    </div>
    <div class="side-foot"><span class="avatar">AR</span><span class="who"><span>Ada Rossi</span><span>Site manager</span></span></div>
  </nav>
  <div class="main">
    <header class="topbar"><span class="product">${mark()}Northwind</span><button class="button ghost square" type="button" aria-label="Search">${icon('search')}</button><button class="button ghost square" type="button" aria-label="Menu">${icon('menu')}</button></header>
    <div class="bar"><span class="crumbs">${icon(links.find(([id]) => id === current)?.[1] ?? 'home', 'small')}<strong>${crumb}</strong></span><span class="spacer"></span><button class="button ghost small" type="button">${icon('help', 'small')}Help</button><span class="avatars"><span class="avatar small">AR</span><span class="avatar small">TL</span><span class="avatar small">LB</span></span></div>`;
}

/** A smooth path through points (Catmull-Rom to cubic Bezier): lines drawn with care (unslop "7. Details"). */
function smooth(points: readonly (readonly [number, number])[]): string {
  const at = (i: number): readonly [number, number] => points[Math.min(Math.max(i, 0), points.length - 1)] ?? [0, 0];
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6] as const;
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6] as const;
    d += ` C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

const series: Readonly<Record<string, readonly number[]>> = {
  revenue: [31, 34, 33, 38, 41, 39, 44, 47, 46, 52, 55, 58],
  hours: [62, 58, 66, 71, 69, 74, 72, 78, 81, 77, 83, 86],
  margin: [18, 17, 19, 18, 20, 21, 20, 19, 22, 21, 23, 22],
  overdue: [9, 9, 8, 10, 9, 8, 8, 7, 7, 8, 6, 5],
  power: [3.1, 2.9, 3.4, 4.8, 5.2, 4.1, 3.6, 3.9, 5.6, 6.2, 5.1, 4.4],
};

/** A sparkline: no axes, no grid, no second colour (Hallmark data-viz.md); the last point marked. */
function spark(name: string): string {
  const values = series[name] ?? [];
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((v, i) => [(i / (values.length - 1)) * 116 + 2, 32 - ((v - min) / (max - min || 1)) * 26] as const);
  const last = points.at(-1) ?? [0, 0];
  const line = smooth(points);
  return `<svg viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">
  <path d="${line} L118 36 L2 36 Z" fill="var(--keanu-color-accent)" fill-opacity="0.07"/>
  <path d="${line}" fill="none" stroke="var(--keanu-color-accent)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
  <circle cx="${last[0]}" cy="${last[1]}" r="2.5" fill="var(--keanu-color-accent)"/>
</svg>`;
}

/** The main chart: this year in the accent over last year in a neutral, a faded fill, 4 grid lines, one label. */
function revenue(width: number, height: number, className: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = [142, 151, 148, 166, 171, 163, 182, 176, 194, 208, 214, 231];
  const before = [128, 133, 139, 141, 150, 147, 152, 158, 161, 170, 168, 176];
  const left = 44;
  const right = 12;
  const top = 16;
  const bottom = 28;
  const x = (i: number) => left + (i / 11) * (width - left - right);
  const y = (v: number) => top + (1 - (v - 100) / 150) * (height - top - bottom);
  const gridValues = [100, 150, 200, 250];
  const grid = gridValues.map((v) => `<line x1="${left}" x2="${width - right}" y1="${y(v)}" y2="${y(v)}" stroke="var(--keanu-color-border)"/><text x="${left - 10}" y="${y(v) + 4}" text-anchor="end">€${v}k</text>`).join('');
  const labels = months.map((m, i) => (i % (width < 500 ? 3 : 1) === 0 || i === 11 ? `<text x="${x(i)}" y="${height - 8}" text-anchor="middle">${m}</text>` : '')).join('');
  const line = smooth(now.map((v, i) => [x(i), y(v)] as const));
  const ref = smooth(before.map((v, i) => [x(i), y(v)] as const));
  const id = `fade-${className}`;
  const lastX = x(11);
  const lastY = y(231);
  return `<svg class="${className}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Revenue by month: €231k in December, up from €176k a year ago">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--keanu-color-accent)" stop-opacity="0.16"/><stop offset="1" stop-color="var(--keanu-color-accent)" stop-opacity="0"/></linearGradient></defs>
  ${grid}${labels}
  <path d="${ref}" fill="none" stroke="var(--keanu-chart-2)" stroke-width="1.5" stroke-dasharray="0" opacity="0.9"/>
  <path d="${line} L${lastX} ${y(100)} L${x(0)} ${y(100)} Z" fill="url(#${id})"/>
  <path d="${line}" fill="none" stroke="var(--keanu-color-accent)" stroke-width="2.5" stroke-linecap="round"/>
  ${width > 500 ? tip(x(9), y(208), y(100)) : ''}
  <line x1="${lastX}" x2="${lastX}" y1="${lastY}" y2="${y(100)}" stroke="var(--keanu-color-accent)" stroke-opacity="0.35"/>
  <circle cx="${lastX}" cy="${lastY}" r="4.5" fill="var(--keanu-color-surface)" stroke="var(--keanu-color-accent)" stroke-width="2"/>
</svg>`;
}

/** The hover state of the chart: a hairline to the axis, the point, and a label that says what it compares with. */
function tip(px: number, py: number, base: number): string {
  return `<g class="tip"><line x1="${px}" x2="${px}" y1="${py}" y2="${base}" stroke="var(--keanu-color-border-strong)"/>
  <circle cx="${px}" cy="${py}" r="4" fill="var(--keanu-color-accent)"/>
  <rect x="${px - 172}" y="${py - 62}" width="160" height="52" rx="8"/>
  <text x="${px - 160}" y="${py - 41}" class="strong">October, €208k</text>
  <text x="${px - 160}" y="${py - 22}">+22.4% vs October 2025</text></g>`;
}

/** Bars from zero, thin, rounded only at the data end, the current hour in the accent (Hallmark data-viz.md). */
function energy(width: number, height: number, className: string): string {
  const kwh = [0.21, 0.19, 0.18, 0.18, 0.19, 0.24, 0.42, 0.61, 0.48, 0.33, 0.29, 0.31, 0.38, 0.34, 0.3, 0.31, 0.37, 0.52, 0.66, 0.41];
  const left = 32;
  const bottom = 24;
  const slot = (width - left - 8) / 24;
  const bar = Math.min(14, slot * 0.62);
  const y = (v: number) => 8 + (1 - v / 0.8) * (height - 8 - bottom);
  const grid = [0, 0.4, 0.8].map((v) => `<line x1="${left}" x2="${width - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--keanu-color-border)"/><text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${v.toFixed(1)}</text>`).join('');
  const bars = kwh.map((v, h) => {
    const x = left + h * slot + (slot - bar) / 2;
    const fill = h === kwh.length - 1 ? 'var(--keanu-color-accent)' : 'var(--keanu-chart-3)';
    return `<path d="M${x.toFixed(1)} ${y(0)} V${(y(v) + 2).toFixed(1)} q0 -2 2 -2 h${(bar - 4).toFixed(1)} q2 0 2 2 V${y(0)} Z" fill="${fill}"/>`;
  }).join('');
  const ticks = [0, 6, 12, 18].map((h) => `<text x="${left + h * slot + slot / 2}" y="${height - 6}" text-anchor="middle">${String(h).padStart(2, '0')}:00</text>`).join('');
  return `<svg class="${className}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Energy by hour today, 0.41 kWh this hour">${grid}${bars}${ticks}</svg>`;
}

/** Hours on site per person this week: a ranked list with thin bars, smaller and different in kind. */
function money(value: string): string {
  const [whole, cents] = Number(value).toFixed(2).split('.');
  return `€${Number(whole).toLocaleString('en-GB')}<span class="fraction">.${cents}</span>`;
}

/** Synthetic pictures for attachment chips: a site at dusk and a plan in blue ink, drawn, not photographed. */
function picture(kind: string): string {
  if (kind === 'plan') {
    return `<svg class="picture" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" fill="#eef1f6"/>
  <g fill="none" stroke="#2457d6" stroke-width="1.2"><rect x="8" y="10" width="40" height="36"/><path d="M8 26h18v20M26 26V10M34 10v14h14M34 32h14"/></g>
  <g fill="#2457d6"><circle cx="17" cy="18" r="1.5"/><circle cx="41" cy="40" r="1.5"/></g></svg>`;
  }
  return `<svg class="picture" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" fill="#c9d3e1"/><rect y="34" width="56" height="22" fill="#8c96a3"/>
  <path d="M6 34V20h14v14M24 34V12h12v22M40 34V24h10v10" fill="#5d6675"/><path d="M38 6v28M30 8h18" stroke="#3a3f48" stroke-width="1.2" fill="none"/>
  <rect x="9" y="23" width="3" height="3" fill="#e9c46a"/><rect x="27" y="16" width="3" height="3" fill="#e9c46a"/></svg>`;
}

/** The catalogue site's top navigation, kept from today's gallery: one page per component, grouped. */
const aisle: readonly (readonly (readonly [string, string])[])[] = [
  [['overview', 'Overview']],
  [['button', 'Button'], ['icon-button', 'Icon button'], ['field', 'Field'], ['choices', 'Choices'], ['segmented', 'Segmented'], ['menu', 'Menu']],
  [['tabs', 'Tabs'], ['pager', 'Pager'], ['page-header', 'Page header'], ['shell', 'App shell']],
  [['notice', 'Notice'], ['toast', 'Toast'], ['dialog', 'Dialog'], ['sheet', 'Sheet'], ['empty', 'Empty state'], ['skeleton', 'Skeleton']],
  [['table', 'Table'], ['status', 'Status chip'], ['avatar', 'Avatar'], ['chart', 'Chart'], ['kpi', 'Figure']],
  [['composer', 'Composer'], ['thread', 'Thread'], ['tool-call', 'Tool call']],
];

function site(current: string): string {
  const groups = aisle.map((group) =>
    group.map(([id, label]) => `<a href="#${id}"${id === current ? ' aria-current="page"' : ''}>${label}</a>`).join(''));
  return `<header class="site-head"><span class="product">${mark()}Components</span><span class="version">Preview</span><span class="spacer"></span>
    <div class="command">${icon('search', 'small')}<span>Find a component</span><span class="key">/</span></div>
    <button class="button ghost square" type="button" aria-label="Dark theme">${icon('dark-mode')}</button>
    <button class="button ghost square" type="button" aria-label="Source repository">${icon('open-in-new')}</button></header>
  <nav class="aisle" aria-label="Components"><div class="aisle-track">${groups.join('<span class="divider" aria-hidden="true"></span>')}</div><a class="more" href="#all">All 116 ${icon('chevron-down', 'small')}</a></nav>`;
}

const check = icon('check');
const source = join(here, 'src');
for (const file of readdirSync(source).filter((name) => name.endsWith('.html'))) {
  const page = readFileSync(join(source, file), 'utf8')
    .replace(/\{\{icon:([a-z-]+)(?::([a-z]+))?\}\}/g, (_, name: string, size?: string) => icon(name, size))
    .replace(/\{\{shell:([a-z]+):([^}]+)\}\}/g, (_, current: string, crumb: string) => shell(current, crumb))
    .replace(/\{\{spark:([a-z]+)\}\}/g, (_, name: string) => spark(name))
    .replace(/\{\{money:([0-9.]+)\}\}/g, (_, value: string) => money(value))
    .replace(/\{\{chart:revenue\}\}/g, () => revenue(760, 280, 'wide-only') + revenue(360, 220, 'phone-only'))
    .replace(/\{\{chart:energy\}\}/g, () => energy(1120, 240, 'wide-only') + energy(360, 180, 'phone-only'))
    .replace(/\{\{picture:([a-z]+)\}\}/g, (_, kind: string) => picture(kind))
    .replace(/\{\{site:([a-z-]+)\}\}/g, (_, current: string) => site(current))
    .replace(/\{\{mark\}\}/g, mark)
    .replace(/\{\{tick\}\}/g, check)
    // Every page can show the second style: lucid.css applies only under data-style="lucid" on the root.
    .replace('</head>', '<link rel="stylesheet" href="lucid.css">\n</head>');
  writeFileSync(join(here, file), page.replace(/[ \t]+$/gm, ''));
  console.log(`wrote ${file}`);
}
