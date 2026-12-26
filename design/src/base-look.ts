/**
 * The base look: how the components are drawn before a page chooses a style. Each value is a custom property the shared
 * CSS of @keanui/ui-css reads. A style of `styles.ts` replaces the whole drawing: what it does not set goes back to the
 * fallback written in the component's CSS (`clearBaseLook` in css.ts clears it).
 *
 * The idea: neutral paper, one ink action, and colour only where something asks for the reader. Edges a control needs to
 * be seen keep 3:1; the rest is space and hairlines.
 */
import type { Brand } from './brand.ts';

/** A button is as round as its brand: a pill from a small radius of 10 px, nearly square from 2 px. */
const CONTROL_RADIUS = 2.2;

export function baseLook(brand: Brand): Readonly<Record<string, string>> {
  const onAccent = brand.action === 'accent';
  return {
    'font-size-title': 'clamp(1.625rem, 1.5417rem + 0.4167vw, 1.875rem)',
    'font-weight-strong': '500',
    'tracking-display': '-0.025em',
    // Large type is light and close.
    'headline-weight': '400',
    'headline-tracking': '-0.05em',
    // The main action: the ink of the text, or the accent a brand names.
    action: onAccent ? 'var(--keanu-color-accent)' : 'var(--keanu-color-text)',
    'on-action': onAccent ? 'var(--keanu-color-on-accent)' : 'var(--keanu-color-surface)',
    // Under the pointer the ink fades towards the page; an accent deepens towards the text.
    'action-shade': onAccent ? 'var(--keanu-color-text)' : 'var(--keanu-color-surface)',
    'plain-ink': 'var(--keanu-color-text)',
    'plain-hover': 'color-mix(in srgb, var(--keanu-color-text) 7%, transparent)',
    'danger-fill': 'var(--keanu-color-danger-surface)',
    'danger-ink': 'var(--keanu-color-danger)',
    'danger-hover': 'color-mix(in srgb, var(--keanu-color-danger) 8%, var(--keanu-color-danger-surface))',
    'danger-active': 'color-mix(in srgb, var(--keanu-color-danger) 12%, var(--keanu-color-danger-surface))',
    'radius-control': `${Math.round(brand.radius.small * CONTROL_RADIUS * 10) / 10}px`,
    'radius-field': `${brand.radius.small}px`,
    'press-scale': '0.98',
    'field-label-size': 'var(--keanu-font-size-small)',
    // The enhanced fields (`keanu-input-*`) share the height, the corner and the text of the native ones.
    'field-height': 'var(--keanu-target-size)',
    'field-corner': 'var(--keanu-radius-field)',
    'field-text': 'var(--keanu-font-size-body)',
    'field-button-radius': 'var(--keanu-radius-control)',
    'choice-edge': '1.5px',
    'check-radius': `${Math.min(brand.radius.small, 5)}px`,
    'switch-track': 'var(--keanu-color-border-control)',
    'switch-thumb': 'var(--keanu-color-surface)',
    // Tabs with counts: no track; the chosen one is a quiet pill in the ink of the text.
    'segment-track': 'transparent',
    'segment-frame': '0 solid transparent',
    'segment-inset': '0px',
    'segment-radius': 'var(--keanu-radius-control)',
    'segment-rest-ink': 'var(--keanu-color-text-muted)',
    'segment-shadow': 'none',
    'segment-current-edge': 'transparent',
    'segment-current-fill': 'color-mix(in srgb, var(--keanu-color-text) 8%, transparent)',
    'segment-count-gap': 'var(--keanu-space-2)',
    // A status: a dot of its tone and a plain word. Only what waits for someone is filled.
    'chip-dot': '""',
    'chip-fill': 'transparent',
    'chip-attention-fill': 'var(--keanu-color-warning-surface)',
    'chip-ink': 'var(--keanu-color-text)',
    'chip-inset': '0px',
    'chip-dot-inset': '0px',
    'chip-attention-inset': 'var(--keanu-space-2)',
    'chip-height': '1.625rem',
    'chip-weight': 'var(--keanu-font-weight-regular)',
    'chip-attention-weight': 'var(--keanu-font-weight-strong)',
    // A filter: a pill; the chosen one takes the ink, a quiet fill and its check.
    'radius-chip': 'var(--keanu-radius-control)',
    'chip-selected-edge': 'var(--keanu-color-text)',
    'chip-selected-fill': 'color-mix(in srgb, var(--keanu-color-text) 8%, var(--keanu-color-surface))',
    'command-fill': 'var(--keanu-color-surface-subtle)',
    'command-mark': 'inset 0 0 0 1px var(--keanu-color-border-control)',
    // Rows of space and hairlines.
    'table-head-fill': 'var(--keanu-color-surface)',
    'table-head-ink': 'var(--keanu-color-text-muted)',
    'table-head-size': 'var(--keanu-font-size-small)',
    'table-head-weight': 'var(--keanu-font-weight-regular)',
    'table-corner-rule': '1px solid var(--keanu-color-border)',
    'table-row-height': '3.25rem',
    'table-row-hover': 'color-mix(in srgb, var(--keanu-color-text) 3%, transparent)',
    'table-sort-rest': '0',
    // On a phone the rows stay one list, not a stack of boxes.
    'table-card-gap': '0px',
    'table-card-flow': 'flex',
    'table-card-pair': 'flex',
    'table-card-pair-align': 'center',
    'table-card-pair-gap': '0.375rem',
    'table-cards-frame': '1px solid var(--keanu-color-border)',
    'table-cards-fill': 'var(--keanu-color-surface)',
    'table-card-edge': '0 solid transparent',
    'table-card-radius': '0',
    'table-card-divider': '1px solid var(--keanu-color-border)',
    'pager-edge': 'transparent',
    'pager-fill': 'transparent',
    // The navigation lies on the page: no box, the current item on a quiet fill.
    'sidebar-frame': 'none',
    'workspace-rail-shadow': 'none',
    'sidebar-divider': '1px solid transparent',
    'sidebar-rest-ink': 'var(--keanu-color-text-muted)',
    'sidebar-current-fill': 'color-mix(in srgb, var(--keanu-color-text) 8%, transparent)',
    'sidebar-current-ink': 'var(--keanu-color-text)',
    'sidebar-selection': 'none',
    'sidebar-hover': 'color-mix(in srgb, var(--keanu-color-text) 4%, transparent)',
    'sidebar-count-fill': 'transparent',
    'sidebar-count-ink': 'inherit',
    'sidebar-count-weight': 'var(--keanu-font-weight-regular)',
    // A notice speaks in the ink of the text on a pale ground; its icon carries the tone.
    'banner-stripe': '1px',
    'banner-edge': 'transparent',
    'notice-edge': '0%',
    'notice-text': 'var(--keanu-color-text)',
    'kpi-label-weight': 'var(--keanu-font-weight-regular)',
    'kpi-chart-width': '20rem',
    'kpi-tracking': '-0.035em',
    'context-mark': 'none',
    'record-weight': 'var(--keanu-font-weight-strong)',
  };
}
