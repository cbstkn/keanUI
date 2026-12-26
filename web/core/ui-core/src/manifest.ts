/**
 * The component manifest: what every adapter of the set must offer, as data both are checked against. Each entry
 * names a component, its parts (the classes its stylesheet and the guards find it by), its options with their values
 * and default, the gallery states the guards open for it, the component tokens it declares, the texts it shows, the
 * APG pattern it follows, and how far each framework has come. A component enters here before either adapter builds
 * it; a contract test fails an adapter that misses an option, a value, a default, a part, a text or a token.
 *
 * Conventions: a part's class is `keanu-<name>` for `root` and `keanu-<name>-<part>` otherwise, unless `partClasses`
 * names another (a name kept from before the manifest). An option's default `''` means none of its own: the region's
 * around it, the application's, then the brand's (density) or the component's (icons). Boolean options have the
 * values `false` and `true`; shown as an attribute, `true` is the attribute present and empty, `false` absent. A
 * required input has the default `''` too, and says so in `required`.
 *
 * What stays in each adapter, outside the manifest and this package: the formats (`keanuDate`, `keanuReference`, pipes
 * over `Intl` and the framework's locale), the live regions that say a message once (`voice.ts`: which region speaks,
 * read from the page), the wiring of the framework's overlay and dialog, focus and click-through handling, the
 * clipboard, and the scroll row's measuring. Their texts are in the catalogues here.
 */
import { AREA_SHAPES } from './area-chart.ts';
import { ASSISTANT_LAYOUTS } from './assistant.ts';
import { CAROUSEL_LAYOUTS } from './carousel.ts';
import type { MessageId } from './catalogue.ts';
import { CARD_PADDINGS, CARD_SURFACES, DENSITIES, HEADLINE_ALIGNS, HEADLINE_LEVELS, HEADLINE_SIZES, ICONS, SCENE_LAYOUTS, WIDTHS } from './variants.ts';

/** How far an adapter has come with a component: released only when both are `stable` and parity passes. */
export type AdapterStatus = 'stable' | 'preview' | 'missing';

export interface ManifestOption {
  readonly values: readonly string[];
  readonly default: string;
  /** The option must be given; its `default` is then `''`. */
  readonly required?: boolean;
  /** The attribute of the root that shows the value in use, where the stylesheet reads it (`data-tone`). */
  readonly attribute?: string;
}

export interface ComponentManifest {
  readonly name: string;
  /** `root` is the element of the component; the others are inside it (or in its overlay). */
  readonly parts: readonly string[];
  readonly options: Readonly<Record<string, ManifestOption>>;
  /** The gallery states the guards open for it: `<screen>` or `<screen>-<state>`, as the guards name them. */
  readonly states: readonly string[];
  /** The component tokens it declares, which a brand may set. */
  readonly tokens: readonly string[];
  readonly messages: readonly MessageId[];
  /** The pattern of the WAI-ARIA Authoring Practices it follows, where one applies. */
  readonly apg?: string;
  readonly status: { readonly angular: AdapterStatus; readonly react: AdapterStatus };
  /** The class of a part that does not follow `keanu-<name>-<part>`. */
  readonly partClasses?: Readonly<Record<string, string>>;
  /** The parts no rule of the stylesheet styles: hooks for the guards, the tests and an application. */
  readonly unstyled?: readonly string[];
  /** The classes a part takes in a state, with what the state is; the adapter sets them, the stylesheet reads them. */
  readonly stateClasses?: Readonly<Record<string, string>>;
  /** The attributes a part takes in a state beyond its options', with what each says. */
  readonly stateAttributes?: Readonly<Record<string, string>>;
  /** The looks an application gives the root with a class of its own, by name (`primary`: `keanu-button-primary`). */
  readonly modifiers?: Readonly<Record<string, string>>;
  /** The components it holds, whose roots its own rules may style (the floating messages place their notices). */
  readonly holds?: readonly string[];
  /** Who writes the classes: the adapter's components (the default), or the application's own markup (the fields). */
  readonly markup?: 'adapter' | 'application';
}

/** The classes of the set that are no component's: what the components share, offered to an application too. */
export const SHARED_CLASSES: Readonly<Record<string, string>> = {
  'keanu-icon': 'an icon of @keanui/design, inside a component or a button',
  'keanu-visually-hidden-phone': 'for screen readers only on a phone: a title that repeats the selected tab',
  'keanu-label-value': 'a label and its value on one line, as the term-list() mixin sets them',
  'keanu-tile-grid': 'a grid of tiles (KPI tiles): one column on a phone, as many as fit on a wider screen',
  'keanu-story': 'a page told in sections: it sets their width and the space between them; scenes and charts go from edge to edge',
  'keanu-story-row': 'a section of a story in two columns, words and picture, one under the other on a phone',
  'keanu-workspace': 'a responsive frame for a sidebar and its page, stacked on a phone',
  'keanu-workspace-menu': 'a phone disclosure around a sidebar, open on wider screens',
  'keanu-records': 'a list panel with references, optional covers and statuses',
  'keanu-record-cover': 'a decorative cover image for a record',
  'keanu-workspace-body': 'the content pane of a workspace, starting with an optional page header',
  'keanu-shell-header': 'the top bar of an application: frosted over the canvas in a modern style',
  'keanu-list-panel': 'a list of rows on a card: raised, its rows inset and tinted under the pointer in a modern style',
  'keanu-chip': 'a filter or a choice, with keanu-button for its box: the selected one (aria-current, aria-pressed, aria-checked, aria-selected) tinted, ringed and checked',
  'keanu-chip-remove': 'the remove button of an input chip, inside a keanu-chip',
  'keanu-chip-count': 'how many a filter chip holds, after its words; in the tone of the chip (data-tone) where it has one',
  'keanu-segmented': 'a group of chips of which one is selected: on a track with a raised thumb in a style that draws one',
  'keanu-input-field': 'shared input frame with label, control and feedback',
  'keanu-control': 'anchor for the input and its popup',
  'keanu-ic-label': 'visible input label and optional detail',
  'keanu-ic-hint': 'guidance below a control',
  'keanu-ic-error-text': 'validation feedback below a control',
  'keanu-ic-muted': 'subdued field detail',
  'keanu-ic-secondary': 'secondary text in a period summary',
  'keanu-ic-input': 'surface around the editable value or picker trigger',
  'keanu-ic-value': 'formatted selection in the trigger',
  'keanu-ic-placeholder': 'prompt in an empty trigger',
  'keanu-ic-invalid': 'input with a validation error',
  'keanu-ic-disabled': 'unavailable input',
  'keanu-ic-expanded': 'control with an open popup',
  'keanu-ic-layer': 'popup surface for a picker or list',
  'keanu-ic-layer-foot': 'popup footer',
  'keanu-ic-split-foot': 'popup footer with a count and action',
  'keanu-ic-icon': 'decorative input icon',
  'keanu-ic-small': 'small button or icon',
  'keanu-ic-button': 'button in an input or its popup',
  'keanu-ic-ghost': 'secondary picker action',
  'keanu-ic-primary': 'main picker action',
  'keanu-ic-link-button': 'text action inside a control',
  'keanu-ic-spinner': 'pending input indicator',
  'keanu-ic-key': 'keyboard shortcut hint',
  'keanu-ic-choice-editor': 'native editor in a choice or tag field',
  'keanu-ic-choice-layer': 'scrollable option list',
  'keanu-ic-group-label': 'option group heading',
  'keanu-ic-item': 'selectable option or preset',
  'keanu-ic-active': 'option targeted by keyboard or pointer',
  'keanu-ic-check': 'multiple selection indicator',
  'keanu-ic-tick': 'single selection indicator',
  'keanu-ic-grow': 'option text that takes the remaining width',
  'keanu-ic-meta': 'supplementary option text',
  'keanu-ic-dot': 'status indicator beside an option',
  'keanu-ic-success': 'positive status indicator',
  'keanu-ic-warning': 'warning status indicator',
  'keanu-ic-avatar': 'initials beside a person',
  'keanu-ic-tiny': 'compact avatar inside an option or token',
  'keanu-ic-empty-row': 'no matching options',
  'keanu-ic-add-glyph': 'icon for a new option',
  'keanu-ic-clear': 'clear the current choice',
  'keanu-ic-multi': 'input that accepts multiple tokens',
  'keanu-ic-tokens': 'selected options before the editor',
  'keanu-ic-token': 'selected item or tag',
  'keanu-ic-token-text': 'token label',
  'keanu-ic-token-remove': 'remove a single token',
  'keanu-ic-plain': 'token without a leading icon or initials',
  'keanu-ic-date-input': 'date picker trigger',
  'keanu-ic-time-input': 'time picker trigger',
  'keanu-ic-range-input': 'date range picker trigger',
  'keanu-ic-to': 'separator between start and end dates',
  'keanu-ic-grow-text': 'dates beside a named preset',
  'keanu-ic-cal-layer': 'single month popup',
  'keanu-ic-calendar': 'one calendar month',
  'keanu-ic-cal-head': 'month heading with navigation',
  'keanu-ic-nav-button': 'previous or next month',
  'keanu-ic-nav-spacer': 'space reserved for month navigation',
  'keanu-ic-phone-nav': 'previous month in the narrow range picker',
  'keanu-ic-cal-grid': 'month laid out in weeks',
  'keanu-ic-dow': 'weekday heading',
  'keanu-ic-day': 'calendar day button',
  'keanu-ic-outside': 'day in an adjacent month',
  'keanu-ic-is-hover': 'preview of a hovered day',
  'keanu-ic-selected': 'selected day or selected code digit',
  'keanu-ic-cal-foot': 'today and clear actions',
  'keanu-ic-in-range': 'day between the chosen dates',
  'keanu-ic-range-start': 'start of the chosen period',
  'keanu-ic-range-end': 'end of the chosen period',
  'keanu-ic-cap-start': 'start of a range band at a month boundary',
  'keanu-ic-cap-end': 'end of a range band at a month boundary',
  'keanu-ic-range-layer': 'period selection popup',
  'keanu-ic-presets': 'predefined periods',
  'keanu-ic-months': 'months in the period selector',
  'keanu-ic-wide-only': 'extra month on a wide screen',
  'keanu-ic-range-foot': 'period summary and confirmation',
  'keanu-ic-actions': 'range picker actions',
  'keanu-ic-time-layer': 'time selection popup',
  'keanu-ic-time-scroll': 'scrollable list of times',
  'keanu-ic-stepper': 'numeric input with step buttons',
  'keanu-ic-affix': 'unit beside a number',
  'keanu-ic-step': 'decrease or increase a number',
  'keanu-ic-otp': 'one-time code input',
  'keanu-ic-cell': 'digit in a one-time code',
  'keanu-ic-sep': 'separator between groups of digits',
  'keanu-ic-focus': 'active code digit',
  'keanu-ic-read': 'formatted slider value beside the label',
  'keanu-ic-track-wrap': 'slider track and pointer targets',
  'keanu-ic-single': 'single-thumb slider',
  'keanu-ic-track': 'slider axis',
  'keanu-ic-filled': 'selected part of the track',
  'keanu-ic-stop': 'mark on the track',
  'keanu-ic-thumb': 'slider handle',
  'keanu-ic-bubble': 'value above a focused thumb',
  'keanu-ic-scale': 'labels below slider marks',
  'keanu-ic-toggle': 'independent toggle button',
  'keanu-ic-count': 'count inside a toggle button',
  'keanu-ic-segmented': 'group of related toggles',
  'keanu-ic-icon-only': 'toggle segment with a labelled icon',
};

/** The screens of the gallery no component owns: the frame around the others, the formats, the playground. */
export const FRAME_SCREENS: readonly string[] = ['overview', 'formats', 'playground'];

const density: ManifestOption = { values: DENSITIES, default: '', attribute: 'data-keanu-density' };
const width: ManifestOption = { values: WIDTHS, default: 'regular' };
const icons = (fallback: string, attribute?: string): ManifestOption => ({ values: ICONS, default: fallback, ...(attribute ? { attribute } : {}) });
const flag = (fallback: boolean, attribute?: string): ManifestOption => ({ values: ['false', 'true'], default: String(fallback), ...(attribute ? { attribute } : {}) });
/** Both adapters build every entry; the React one since B7, held to the Angular one by the parity guard. */
const both = { angular: 'stable', react: 'stable' } as const;
/** The states of the playground of a component, as the guards name them. */
const playground = (...names: string[]): string[] => names.map((name) => `playground-${name}`);

/** The browser controls share one renderer in Angular, React and the plain HTML adapter. */
function inputControl(name: string, apg?: string): ComponentManifest {
  return {
    name, parts: ['root'], partClasses: { root: 'keanu-input-' + name },
    options: {}, states: ['catalogue'], tokens: [], messages: [],
    ...(apg ? { apg } : {}), status: { angular: 'stable', react: 'stable' },
  };
}

export const MANIFEST: readonly ComponentManifest[] = [
  inputControl('select', 'combobox'),
  inputControl('combobox', 'combobox'),
  inputControl('multiselect', 'listbox'),
  inputControl('tag-input'),
  inputControl('number-input', 'spinbutton'),
  inputControl('otp-input'),
  inputControl('date-picker', 'dialog-modal'),
  inputControl('date-range-picker', 'dialog-modal'),
  inputControl('time-picker', 'combobox'),
  inputControl('slider', 'slider'),
  inputControl('range-slider', 'slider-multithumb'),
  inputControl('toggle', 'button'),
  inputControl('toggle-group', 'toolbar'),
  {
    name: 'assistant',
    parts: [
      'root', 'log', 'turn', 'author', 'body', 'tools', 'tool', 'sources', 'source', 'approval', 'actions',
      'composer', 'field', 'help', 'activity', 'commands', 'branch', 'editor', 'suggestions', 'steps', 'source-detail', 'toggle', 'summary',
    ],
    options: { layout: { values: ASSISTANT_LAYOUTS, default: 'chat', attribute: 'data-layout' } },
    stateAttributes: { 'data-role': 'The author of a turn', 'data-progress': 'The outcome of a tool', 'data-action': 'The message command', 'data-reference': 'The position of a source' },
    holds: ['button', 'card', 'copy-feedback', 'field', 'icon', 'status-chip', 'progress'],
    states: ['catalogue'],
    tokens: [],
    messages: [
      'keanu.assistant.cancel',
      'keanu.assistant.commands',
      'keanu.assistant.copied',
      'keanu.assistant.copy',
      'keanu.assistant.copyManual',
      'keanu.assistant.down',
      'keanu.assistant.edit',
      'keanu.assistant.editor',
      'keanu.assistant.fork',
      'keanu.assistant.hide',
      'keanu.assistant.next',
      'keanu.assistant.open',
      'keanu.assistant.previous',
      'keanu.assistant.retry',
      'keanu.assistant.save',
      'keanu.assistant.suggestions',
      'keanu.assistant.up',
      'keanu.assistant.approve',
      'keanu.assistant.assistant',
      'keanu.assistant.busy',
      'keanu.assistant.conversation',
      'keanu.assistant.done',
      'keanu.assistant.failed',
      'keanu.assistant.help',
      'keanu.assistant.message',
      'keanu.assistant.placeholder',
      'keanu.assistant.reject',
      'keanu.assistant.running',
      'keanu.assistant.send',
      'keanu.assistant.sources',
      'keanu.assistant.steps',
      'keanu.assistant.stop',
      'keanu.assistant.user',
    ],
    status: both,
  },
  {
    name: 'password-field',
    parts: ['root'],
    options: {},
    holds: ['button', 'field'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    name: 'login-page',
    parts: ['root', 'panel', 'art', 'content', 'brand', 'actions', 'secret'],
    options: {},
    stateAttributes: { 'data-busy': 'An authentication request is pending' },
    holds: ['button', 'card', 'field', 'field-error', 'notice', 'page-header', 'password-field'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    name: 'courtesy-page',
    parts: ['root', 'panel', 'art', 'content', 'brand', 'actions'],
    options: { status: { values: ['403', '404', '500', '503', 'offline'], default: '', required: true, attribute: 'data-status' } },
    holds: ['button', 'card', 'page-header', 'status-chip'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    name: 'carousel',
    parts: ['root', 'slide', 'image', 'content', 'title', 'description', 'controls', 'position', 'progress'],
    options: { layout: { values: CAROUSEL_LAYOUTS, default: 'feature', attribute: 'data-layout' } },
    holds: ['button', 'card', 'icon'],
    apg: 'carousel',
    states: ['catalogue'], tokens: [],
    messages: ['keanu.carousel.previous', 'keanu.carousel.next', 'keanu.carousel.role', 'keanu.carousel.slide', 'keanu.pager.position'],
    status: both,
  },
  {
    name: 'consent',
    parts: ['root', 'panel', 'title', 'description', 'choices', 'actions', 'manage'],
    options: {},
    holds: ['button', 'card', 'choice'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    // A field of light behind what matters. The light is a canvas hidden from readers; its colour is one token.
    name: 'scene',
    parts: ['root', 'light', 'content'],
    options: {
      layout: { values: SCENE_LAYOUTS, default: 'well', attribute: 'data-layout' },
      live: flag(false, 'data-live'),
    },
    stateAttributes: { 'data-drawn': 'the light is drawn; without it the background of the stylesheet shows' },
    holds: ['button', 'card', 'headline', 'segmented-control', 'sidebar', 'page-header'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    // One thought in one heading: a sentence in full ink and, where it helps, a second one that stands back.
    name: 'headline',
    parts: ['root', 'title', 'quiet', 'lead', 'actions'],
    options: {
      size: { values: HEADLINE_SIZES, default: 'section', attribute: 'data-size' },
      align: { values: HEADLINE_ALIGNS, default: 'start', attribute: 'data-align' },
      level: { values: HEADLINE_LEVELS.map(String), default: '2' },
    },
    holds: ['button'],
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    // Vertical tabs that tell a story: the chosen step names the panel beside it.
    name: 'steps',
    parts: ['root', 'list', 'step', 'title', 'description', 'panel'],
    options: {},
    holds: ['scene'],
    apg: 'tabs',
    states: ['catalogue'], tokens: [], messages: [], status: both,
  },
  {
    // The shape of a total over time, as wide as its page; what it shows is said in words for readers.
    name: 'area-chart',
    parts: ['root', 'plot', 'area', 'axis', 'summary'],
    options: { shape: { values: AREA_SHAPES, default: 'step' } },
    unstyled: ['summary'],
    states: ['catalogue'], tokens: [], messages: ['keanu.kpi.trend'], status: both,
  },
  {
    name: 'card',
    parts: ['root'],
    options: {
      surface: { values: CARD_SURFACES, default: 'panel', attribute: 'data-surface' },
      padding: { values: CARD_PADDINGS, default: 'standard', attribute: 'data-padding' },
    },
    states: ['catalogue'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    name: 'button',
    // The root and the host are the same element: keanu-button is the look every button shares, keanu-button-host
    // marks a button of the set.
    parts: ['root', 'host', 'label'],
    options: { icons: icons('leading'), density },
    // The label is a hook: the button's own rules lay it out.
    unstyled: ['label'],
    modifiers: {
      primary: 'keanu-button-primary',
      plain: 'keanu-button-plain',
      danger: 'keanu-button-danger',
      iconOnly: 'keanu-button-icon-only',
      icon: 'keanu-icon-button',
      link: 'keanu-link-button',
    },
    states: playground('button-none-compact', 'button-leading-standard', 'button-only-comfortable', 'button-only-tooltip'),
    tokens: [],
    messages: [],
    apg: 'button',
    status: both,
  },
  {
    name: 'tooltip',
    // The pane is the framework overlay's, marked with our class.
    parts: ['root', 'pane'],
    options: {},
    states: playground('button-only-tooltip'),
    tokens: [],
    messages: [],
    apg: 'tooltip',
    status: both,
  },
  {
    name: 'icon',
    parts: ['root'],
    options: {},
    states: ['icons'],
    tokens: [],
    messages: [],
    status: both,
    partClasses: { root: 'keanu-icon-host' },
  },
  {
    name: 'page-header',
    parts: ['root', 'row', 'heading', 'context', 'title', 'actions', 'description'],
    options: {
      layout: { values: ['inline', 'stacked'], default: 'inline', attribute: 'data-layout' },
      icons: icons(''),
      density,
      phoneDetails: flag(false, 'data-phone-details'),
    },
    states: ['layout', ...playground('header-stacked-only-compact', 'header-inline-none-comfortable-details', 'header-stacked-leading-standard')],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    name: 'scroll-row',
    parts: ['button'],
    options: {},
    states: ['layout'],
    stateAttributes: {
      'data-keanu-scroll-row': 'the row the directive scrolls',
      'data-more-start': 'there is more to scroll to at the start',
      'data-more-end': 'there is more to scroll to at the end',
      'data-direction': 'which way a scroll button scrolls: start or end',
      hidden: 'a scroll button with nothing more its way',
    },
    tokens: [],
    messages: [],
    status: both,
  },
  {
    // What every dialog and sheet is drawn in: the pane of the framework's overlay, the box inside it, the backdrop.
    name: 'sheet',
    parts: ['root', 'container', 'backdrop'],
    options: {},
    states: ['sheets', 'sheets-dialog', 'sheets-side-sheet', 'sheets-confirmation', 'sheets-destructive'],
    tokens: [],
    messages: [],
    status: both,
    partClasses: { backdrop: 'keanu-backdrop' },
    stateClasses: {
      'keanu-sheet-closing': 'the pane leaves with its exit animation; it takes no pointer',
      'keanu-sheet-dragging': 'a finger drags a bottom sheet down',
      'keanu-backdrop-closing': 'the backdrop fades as the pane leaves',
    },
  },
  {
    name: 'dialog',
    parts: ['root', 'header', 'title', 'close', 'content', 'actions'],
    options: { width, density },
    states: ['sheets-dialog', ...playground('dialog-narrow-compact', 'dialog-regular-standard', 'dialog-wide-comfortable')],
    tokens: [],
    messages: ['keanu.dialog.close'],
    apg: 'dialog-modal',
    status: both,
  },
  {
    name: 'side-sheet',
    parts: ['root'],
    options: { width, density },
    states: ['sheets-side-sheet', ...playground('side-sheet-narrow-comfortable', 'side-sheet-regular-standard', 'side-sheet-wide-compact')],
    tokens: [],
    messages: [],
    apg: 'dialog-modal',
    status: both,
  },
  {
    name: 'bottom-sheet',
    parts: ['root', 'handle'],
    options: { density },
    states: ['sheets-dialog', 'sheets-side-sheet', 'sheets-confirmation', 'sheets-destructive', ...playground('controls')],
    tokens: [],
    messages: [],
    apg: 'dialog-modal',
    status: both,
    partClasses: { handle: 'keanu-sheet-handle' },
  },
  {
    name: 'confirmation',
    parts: [],
    options: {},
    states: ['sheets-confirmation', 'sheets-destructive'],
    tokens: [],
    messages: ['keanu.confirmation.cancel'],
    apg: 'alertdialog',
    status: both,
  },
  {
    name: 'messages',
    parts: ['root', 'region', 'list', 'more'],
    options: { width: { ...width, attribute: 'data-width' }, density, paused: flag(false), connection: flag(true) },
    states: [
      'messages',
      'messages-success',
      'messages-undo',
      'messages-warning',
      'messages-error',
      'messages-question',
      'messages-all',
      'messages-all-open',
      'messages-offline',
      ...playground('messages-narrow-compact', 'messages-regular-standard', 'messages-wide-comfortable'),
    ],
    tokens: ['--keanu-messages-top'],
    messages: ['keanu.messages.region', 'keanu.messages.undo', 'keanu.messages.more', 'keanu.messages.offline'],
    status: both,
    partClasses: { root: 'keanu-messages-host', region: 'keanu-messages' },
    stateClasses: { 'keanu-messages-leaving': 'the region leaves with its exit animation' },
    holds: ['notice', 'question'],
  },
  {
    name: 'question',
    parts: ['root'],
    options: { announce: flag(true) },
    states: ['messages-question'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    name: 'notice',
    parts: ['root', 'icon', 'body', 'message', 'heading', 'actions', 'close'],
    options: {
      tone: { values: ['info', 'success', 'warning', 'error', 'neutral'], default: 'info', attribute: 'data-tone' },
      surface: { values: ['inline', 'banner', 'toast'], default: 'inline', attribute: 'data-surface' },
      icons: icons('leading'),
      density,
      dismissible: flag(false),
      announce: flag(true),
    },
    states: ['notices', ...playground('notice-banner-heading-none-compact', 'notice-toast-comfortable', 'notice-inline-heading-standard')],
    tokens: ['--keanu-notice-ink', '--keanu-notice-surface'],
    messages: ['keanu.notice.close'],
    status: both,
    stateClasses: { 'keanu-notice-leaving': 'the notice leaves the floating messages with its exit animation' },
  },
  {
    name: 'countdown',
    parts: [],
    options: {},
    states: ['copy', 'messages-warning'],
    tokens: [],
    messages: ['keanu.countdown.wait', 'keanu.countdown.now'],
    status: both,
  },
  {
    name: 'support-code',
    parts: ['root', 'reference', 'label', 'value'],
    options: {},
    states: ['copy', 'messages-error'],
    unstyled: ['label'],
    stateClasses: { 'keanu-support-code-short': 'the code is shown short, its whole value copied' },
    tokens: [],
    messages: ['keanu.supportCode.label', 'keanu.supportCode.copy', 'keanu.supportCode.copied', 'keanu.supportCode.manual', 'keanu.supportCode.field'],
    status: both,
  },
  {
    name: 'copy-feedback',
    parts: ['root', 'result', 'field', 'input'],
    options: { compact: flag(false) },
    states: ['copy-copied', 'copy-manual'],
    tokens: [],
    messages: ['keanu.copy.field'],
    status: both,
    partClasses: { result: 'keanu-copy-result' },
  },
  {
    name: 'empty-state',
    parts: ['root', 'body', 'icon', 'heading', 'help'],
    options: {
      kind: { values: ['first-use', 'filtered-empty', 'no-permission', 'no-data'], default: 'first-use' },
      headingLevel: { values: ['2', '3', '4'], default: '2' },
      icons: icons('leading'),
      density,
    },
    states: ['lists', ...playground('empty-none-without-action-compact', 'empty-leading-without-action-standard', 'empty-leading-comfortable')],
    tokens: [],
    messages: [
      'keanu.empty.firstUse.title',
      'keanu.empty.firstUse.help',
      'keanu.empty.filtered.title',
      'keanu.empty.filtered.help',
      'keanu.empty.permission.title',
      'keanu.empty.permission.help',
      'keanu.empty.noData.title',
      'keanu.empty.noData.help',
    ],
    status: both,
  },
  {
    name: 'skeleton',
    parts: ['root', 'row'],
    options: {},
    states: ['lists'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    name: 'progress',
    parts: ['root', 'field', 'label', 'value', 'bar'],
    options: { percentage: flag(false) },
    states: ['lists'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    name: 'field-error',
    parts: ['root', 'icon', 'explanation'],
    options: {},
    states: ['lists'],
    tokens: [],
    messages: [],
    status: both,
    partClasses: { explanation: 'keanu-field-explanation' },
  },
  {
    name: 'pager',
    parts: ['root', 'nav', 'range', 'label', 'name', 'field', 'turn', 'previous', 'next', 'word', 'jump', 'of'],
    options: { layout: { values: ['full', 'minimal'], default: 'full', attribute: 'data-layout' }, icons: icons('only', 'data-icons'), density },
    // Hooks: the turn's own rules lay out both buttons and their words, the jump's its words.
    unstyled: ['previous', 'next', 'word', 'of'],
    states: ['pager', ...playground('pager-minimal-none-compact', 'pager-full-leading-comfortable', 'pager-minimal-only-standard')],
    tokens: [],
    messages: [
      'keanu.pager.perPage',
      'keanu.pager.previous',
      'keanu.pager.previousWord',
      'keanu.pager.page',
      'keanu.pager.of',
      'keanu.pager.next',
      'keanu.pager.nextWord',
      'keanu.pager.position',
      'keanu.pager.range',
    ],
    status: both,
  },
  {
    name: 'status-chip',
    parts: ['root', 'icon', 'label'],
    options: {
      tone: { values: ['neutral', 'positive', 'attention', 'critical', 'info'], default: '', required: true, attribute: 'data-tone' },
      icons: icons('none', 'data-icons'),
      density,
    },
    states: ['status', ...playground('status-leading-compact', 'status-only-comfortable', 'status-none-standard')],
    tokens: ['--keanu-status-ink', '--keanu-status-surface'],
    messages: [],
    status: both,
    partClasses: { icon: 'keanu-status-icon', label: 'keanu-status-label' },
    unstyled: ['label'],
  },
  {
    name: 'language-menu',
    parts: ['root', 'trigger', 'value', 'code', 'panel', 'option', 'name', 'check'],
    options: { icons: icons('leading'), flags: flag(true), labelled: flag(false) },
    states: ['language', 'language-menu', 'language-menu-labelled', ...playground('language-none-name', 'language-only', 'language-leading-open', 'language-no-flags-open')],
    tokens: [],
    messages: ['keanu.language.label'],
    apg: 'menu-button',
    status: both,
    partClasses: {
      trigger: 'keanu-language-trigger',
      value: 'keanu-language-value',
      code: 'keanu-language-code',
      panel: 'keanu-language-menu-panel',
      option: 'keanu-language-option',
      name: 'keanu-language-name',
      check: 'keanu-language-check',
    },
    unstyled: ['value', 'code'],
  },
  {
    name: 'flag',
    parts: ['root', 'image'],
    options: { code: { values: ['it', 'gb'], default: '', required: true, attribute: 'data-flag' } },
    states: ['language-menu'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    // One choice of a few, drawn as segments of one track: a radio group (APG radio) of native radios, so the
    // browser gives the keys (Tab to the chosen one, arrows move and choose). The legend names the group; it is
    // visually hidden unless showLabel. A count beside a label is written in the language of the page.
    name: 'segmented-control',
    parts: ['root', 'legend', 'option', 'input', 'label', 'count'],
    options: {
      icons: { values: ['none', 'leading'], default: 'none', attribute: 'data-icons' },
      density,
      fill: flag(false, 'data-fill'),
      showLabel: flag(false, 'data-show-label'),
    },
    // The label is a hook; the segment reads the radio's own state (`:checked`, `:disabled`), so no attribute mirrors it.
    unstyled: ['label'],
    states: ['lists'],
    tokens: [],
    messages: [],
    apg: 'radio',
    status: both,
  },
  {
    // A figure with its change and its trend: a group named by its label. The change's sign and the words beside it
    // say how it went; its tone (the status chip's words, chosen by the application, because up is not always good)
    // and the icon of its direction only help. The sparkline is hidden from assistive technology, which hears the
    // trend in words (the summary). Loading holds the place with a skeleton; empty says there is no data yet.
    name: 'kpi',
    parts: ['root', 'label', 'value', 'delta', 'change', 'period', 'sparkline', 'summary', 'empty'],
    options: {
      format: { values: ['number', 'percent', 'compact'], default: 'number' },
      state: { values: ['ready', 'loading', 'empty'], default: 'ready', attribute: 'data-keanu-state' },
    },
    unstyled: ['summary'],
    stateAttributes: { 'data-tone': 'the tone of the change, on the delta: positive, critical or neutral' },
    holds: ['skeleton'],
    states: ['status'],
    tokens: [],
    messages: ['keanu.kpi.empty', 'keanu.kpi.loading', 'keanu.kpi.trend'],
    status: both,
  },
  {
    // Rows of records: a real table with a sort button in each sortable header (APG sortable table) and a checkbox
    // column on a wide column, a list of cards on a narrow one (both drawn; a container query on the table's own
    // width shows one), a bar with the count of the chosen rows and their actions, the pager of the set, and the
    // loading, empty and failed states of a list. What changes is said once, by the live regions of the messages.
    name: 'table',
    parts: [
      'root', 'selection', 'count', 'clear', 'scroll', 'grid', 'caption', 'header', 'sort', 'select', 'row', 'cell',
      'sorting', 'cards', 'card', 'card-title', 'card-details', 'retry',
    ],
    options: { density },
    stateAttributes: { 'data-align': 'a header or cell aligned to the end (figures)', 'data-format': 'how a cell is written: number, date, text' },
    // Hooks: the caption is visually hidden by @keanui/design, the clear button is a link button of the set, a card's
    // title is the words of its choice, the retry button a button of the set.
    unstyled: ['caption', 'clear', 'card-title', 'retry'],
    states: ['lists'],
    tokens: [],
    messages: [
      'keanu.table.selectPage', 'keanu.table.selectRow', 'keanu.table.selected', 'keanu.table.clear', 'keanu.table.sorted',
      'keanu.table.ascending', 'keanu.table.descending', 'keanu.table.sortBy', 'keanu.table.direction', 'keanu.table.loading',
      'keanu.table.failed', 'keanu.table.retry',
    ],
    apg: 'table',
    status: both,
  },
  {
    // A command chosen by typing: a combobox (APG) over a listbox of commands in their groups, in a dialog of the set
    // (a bottom sheet on a phone). The active command is aria-selected and named by aria-activedescendant; how many
    // match is said once the typing rests.
    name: 'command-palette',
    parts: ['root', 'input', 'list', 'group', 'heading', 'option', 'label', 'hint', 'empty'],
    options: {},
    // The group is a hook for its heading; the label is the words of its option.
    unstyled: ['group', 'label'],
    states: ['sheets'],
    tokens: [],
    messages: ['keanu.commands.label', 'keanu.commands.placeholder', 'keanu.commands.empty', 'keanu.commands.results'],
    apg: 'combobox',
    status: both,
  },
  {
    // The navigation of an application: links in sections, the current one aria-current=page by its id, a count in
    // the link's name. Folded (from 600 px up) a rail of icons whose words stay for readers and show in a tooltip; on
    // a phone the whole width with its words and no toggle. The toggle has one name and is pressed while the labels
    // show. Where it sits in a page is the shell's (W-5), not this component's.
    name: 'sidebar',
    parts: ['root', 'toggle', 'sections', 'section', 'heading', 'list', 'item', 'label', 'count'],
    options: { collapsed: flag(false, 'data-collapsed') },
    states: ['layout'],
    tokens: [],
    messages: ['keanu.sidebar.labels'],
    status: both,
  },
  {
    // The fields of a form, drawn by the stylesheet on the application's own markup: a label, a hint, a control.
    name: 'field',
    parts: ['root', 'label', 'hint', 'input', 'select', 'textarea'],
    options: {},
    states: ['lists', 'sheets-dialog', ...playground('controls')],
    tokens: [],
    messages: [],
    status: both,
    markup: 'application',
    partClasses: { input: 'keanu-input', select: 'keanu-select', textarea: 'keanu-textarea' },
  },
  {
    // A choice of a form on the application's own markup: a `<label>` that is the 44 px target, holding a checkbox or
    // a radio drawn by the stylesheet and its words.
    name: 'choice',
    parts: ['root', 'checkbox', 'radio'],
    options: {},
    states: ['lists'],
    tokens: [],
    messages: [],
    apg: 'checkbox',
    status: both,
    markup: 'application',
    partClasses: { checkbox: 'keanu-checkbox', radio: 'keanu-radio' },
  },
  {
    // A setting that applies at once, on or off: `<input type="checkbox" role="switch">` inside a choice's label.
    name: 'switch',
    parts: ['root'],
    options: {},
    states: ['lists'],
    tokens: [],
    messages: [],
    apg: 'switch',
    status: both,
    markup: 'application',
  },
  {
    // The choices that answer one question: a `<fieldset>` whose `<legend>` is the question, without the browser's frame.
    name: 'choices',
    parts: ['root', 'legend'],
    options: {},
    states: ['lists'],
    tokens: [],
    messages: [],
    apg: 'radio',
    status: both,
    markup: 'application',
  },
  {
    // A disclosure only a phone folds (`details`), drawn by the `phone-fold()` mixin on the application's selector.
    name: 'phone-fold',
    parts: [],
    options: {},
    states: ['layout', 'layout-fold-open'],
    tokens: [],
    messages: [],
    status: both,
  },
  {
    // A density for a region and what is inside it: the buttons and fields follow it.
    name: 'density',
    parts: [],
    options: { density },
    states: playground('button-none-compact', 'button-only-comfortable'),
    tokens: [],
    messages: [],
    status: both,
  },
];

/** The class of a part of a component. */
export function partClass(entry: ComponentManifest, part: string): string {
  return entry.partClasses?.[part] ?? (part === 'root' ? `keanu-${entry.name}` : `keanu-${entry.name}-${part}`);
}

/** The entry of a component, by name. */
export function manifestOf(name: string): ComponentManifest | undefined {
  return MANIFEST.find((entry) => entry.name === name);
}
