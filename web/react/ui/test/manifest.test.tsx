/**
 * The contract of the React adapter with the component manifest of @keanui/ui-core, in the style of the Angular
 * adapter's src/manifest.spec.ts and test/manifest.test.ts: every option of a component is a prop with the manifest's
 * default, every value it lists is taken and shown on the element as the stylesheet reads it, every part is a class
 * on the rendered element (with its overlay open where a part lives in one), every text is a message its source
 * names, and every token is declared by @keanui/ui-css for its root class.
 *
 * IMPLEMENTED holds the components built so far and PENDING the others: each later task moves names from one to the
 * other, and together they are always the whole manifest.
 */
import { act } from '@testing-library/react';
import { DENSITIES } from '@keanui/design';
import { type ComponentManifest, MANIFEST, partClass } from '@keanui/ui-core/manifest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Density as DensityValue, DIALOG_WIDTHS, SIDE_SHEET_WIDTHS } from '@keanui/ui-core';
import { type ReactElement, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  Select, Combobox, Multiselect, TagInput, NumberInput, OtpInput, DatePicker, DateRangePicker, TimePicker, Slider, RangeSlider, Toggle, ToggleGroup,
  PasswordField,
  Assistant,
  Button,
  AreaChart,
  Carousel,
  Consent,
  createConsent,
  CourtesyPage,
  LoginPage,
  Card,
  CopyFeedback,
  Countdown,
  type EmptyStateKind,
  EmptyState,
  FieldError,
  Flag,
  Kpi,
  type FlagCode,
  Headline,
  Icon,
  Density,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  LanguageMenu,
  Messages,
  Notice,
  PageHeader,
  type PageHeaderLayout,
  Pager,
  PhoneFold,
  Progress,
  Scene,
  ScrollRow,
  Skeleton,
  StatusChip,
  Steps,
  SupportCode,
  type StatusTone,
  Table,
  Question,
  SegmentedControl,
  Sidebar,
  type SheetConfig,
  useCommands,
  Tooltip,
  useFeedback,
  useSheets,
} from '../src/index.ts';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';

type Props = Record<string, unknown>;

/** The sources of the adapter. */
const SOURCE = join(dirname(fileURLToPath(import.meta.url)), '../src');

interface Contract {
  /** The component with the props it requires and the options it is given. */
  readonly render: (props: Props) => ReactElement;
  /** The props that show every part (a context, a percentage, an icon). */
  readonly full?: Props;
  readonly additionalParts?: Props;
  readonly optionsInOverlay?: readonly string[];
  /** Opens what a part lives in (a tooltip). */
  readonly open?: (root: Element) => void | Promise<void>;
  /** An option the element shows other than by a data attribute: what the reader sees of its value. */
  readonly seen?: Readonly<Record<string, (root: Element) => string>>;
  /** What `seen` reads for a value, where the element shows two values alike (an empty state draws its icon for `only` too). */
  readonly shows?: Readonly<Record<string, (value: string) => string>>;
  /** The source files of the component, for the texts it names. */
  readonly sources: readonly string[];
  /** Its root floats in the overlay (a dialog, a sheet): the element the test renders only opens it. */
  readonly floats?: boolean;
  /** Its element takes no box (`display: contents`), as the Angular host does: the root is the element inside it. */
  readonly inner?: boolean;
}

/** A dialog of the set with every part: a header with its title and close button, the body, the actions. */
function Sample() {
  return (
    <section>
      <DialogHeader>
        <DialogTitle>Rename the project</DialogTitle>
      </DialogHeader>
      <DialogContent>Its name changes everywhere.</DialogContent>
      <DialogActions>
        <DialogClose result={true}>Save</DialogClose>
      </DialogActions>
    </section>
  );
}

/** Opens a sheet as an application does, once drawn; renders an element of its own that opens nothing. */
const opened = new WeakSet<Element>();
function Opens({ kind, ...config }: { readonly kind: 'dialog' | 'side-sheet' | 'confirmation' } & SheetConfig) {
  const sheets = useSheets();
  const open = (element: Element | null): void => {
    if (!element || opened.has(element)) return;
    opened.add(element);
    if (kind === 'confirmation') void sheets.confirm({ title: 'Archive?', message: 'It stays readable.', confirmLabel: 'Archive' });
    else if (kind === 'dialog') sheets.openDialog(Sample, null, config);
    else sheets.openSideSheet(Sample, null, config);
  };
  return <span ref={open} />;
}

/** The pane of the sheet opened last. */
const lastPane = (): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('.keanu-sheet')].at(-1);
/** The width of the set a pane has. */
const widthOf = (widths: Readonly<Record<string, string>>, regular: string) => (): string =>
  Object.entries(widths).find(([, pixels]) => pixels === (lastPane()?.style.width || regular))?.[0] ?? 'none';
const paneDensity = (): string => lastPane()?.getAttribute('data-keanu-density') ?? 'none';

/** What the messages show: an outcome, and with `many` on a phone enough for some to fold. */
function Feeds({ many }: { readonly many: boolean }) {
  const feedback = useFeedback();
  useEffect(() => {
    feedback.success('Draft saved.');
    if (!many) return;
    feedback.report('GET /items', { kind: 'unavailable', code: 'S-1', message: 'The service does not answer.', deadline: null });
    feedback.report('PUT /draft', { kind: 'retryable', tone: 'warning', code: 'S-2', message: 'Try again shortly.', deadline: null });
  }, [feedback, many]);
  return null;
}

/** Opens the command palette with these commands, once drawn; renders an element of its own that opens nothing. */
function OpensCommands({ commands }: { readonly commands: readonly { id: string; label: string; group?: string; hint?: string }[] }) {
  const palette = useCommands();
  const open = (element: Element | null): void => {
    if (!element || opened.has(element)) return;
    opened.add(element);
    void palette.open({ commands });
  };
  return <span ref={open} />;
}

/** Asks a question, once drawn. */
function Asks() {
  const feedback = useFeedback();
  useEffect(() => void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' }), [feedback]);
  return null;
}

/** What a button of the set draws: its icon alone, its icon and words, or its words. */
const drawn = (button: Element | null): string =>
  button?.classList.contains('keanu-button-icon-only') ? 'only' : button?.querySelector('svg') ? 'leading' : 'none';

const tabTo = (element: Element) => {
  act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
  act(() => (element as HTMLElement).focus());
};

const KINDS: Record<string, EmptyStateKind> = { add: 'first-use', 'search-off': 'filtered-empty', lock: 'no-permission', inbox: 'no-data' };

/** The components built so far, each with how the contract renders and reads it. */
const IMPLEMENTED: Record<string, Contract> = {
  'select': { render: props => <Select label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'combobox': { render: props => <Combobox label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'multiselect': { render: props => <Multiselect label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'tag-input': { render: props => <TagInput label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'number-input': { render: props => <NumberInput label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'otp-input': { render: props => <OtpInput label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'date-picker': { render: props => <DatePicker label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'date-range-picker': { render: props => <DateRangePicker label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'time-picker': { render: props => <TimePicker label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'slider': { render: props => <Slider label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'range-slider': { render: props => <RangeSlider label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'toggle': { render: props => <Toggle label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  'toggle-group': { render: props => <ToggleGroup label="Example" {...props} />, sources: ['forms/inputs.tsx'] },
  scene: { render: (props) => <Scene {...props}><p>Orders</p></Scene>, seen: { live: (root) => String(root.hasAttribute('data-live')) }, sources: ['scene/scene.tsx'] },
  headline: {
    render: (props) => <Headline heading="Every order in one place." {...props} />,
    full: { quiet: 'You always know the next.', lead: 'For small shops.', children: <a href="/start">Start</a> },
    seen: { level: (root) => root.querySelector('.keanu-headline-title')!.localName.slice(1) },
    sources: ['headline/headline.tsx'],
  },
  steps: {
    render: (props) => <Steps label="How it works" items={[{ id: 'gather', title: 'Gather', description: 'From everywhere' }, { id: 'queue', title: 'Queue' }]} {...props} />,
    sources: ['steps/steps.tsx'],
  },
  'area-chart': {
    render: (props) => <AreaChart label="Received" points={[{ label: '1', value: 0 }, { label: '2', value: 4 }]} {...props} />,
    seen: { shape: (root) => (root.querySelector('path')!.getAttribute('d')!.includes('L') ? 'line' : 'step') },
    sources: ['area-chart/area-chart.tsx'],
  },
  carousel: {
    render: (props) => <Carousel label="Projects" slides={[{ title: 'North', description: 'First', image: 'north.svg', alt: 'Mountains' }, { title: 'West' }]} {...props} />,
    sources: ['carousel/carousel.tsx'],
  },
  'password-field': {
    render: (props) => <PasswordField showLabel="Show" hideLabel="Hide" {...props}><input type="password" /></PasswordField>,
    sources: ['forms/password-field.tsx'],
  },
  'login-page': {
    render: (props) => <LoginPage copy={{ brand: 'Studio', heading: 'Sign in', description: 'Your account', password: 'Password', username: 'Account', signIn: 'Sign in', busy: 'Wait', required: 'Required', showPassword: 'Show', hidePassword: 'Hide', reset: 'Reset' }} onSignIn={() => undefined} onResetPassword={() => undefined} {...props} />,
    sources: ['pages/login-page.tsx'],
  },
  'courtesy-page': {
    render: (props) => <CourtesyPage copy={{ brand: 'Studio', heading: 'Missing', description: 'Page not found', action: 'Return' }} onAction={() => undefined} status={404} {...props} />,
    sources: ['pages/courtesy-page.tsx'],
  },
  consent: {
    render: (props) => {
      const controller = createConsent({ version: '1', purposes: ['analytics', 'media'] });
      if (props['decided']) controller.rejectAll();
      return <Consent controller={controller} labels={{ title: 'Choices', description: 'Optional services', necessary: 'Essential', analytics: 'Analytics', media: 'Media', accept: 'Accept', reject: 'Reject', save: 'Save', manage: 'Manage' }} />;
    },
    additionalParts: { decided: true },
    sources: ['consent/consent.tsx'],
  },
  card: {
    render: (props) => <Card {...props}>North</Card>,
    sources: ['card/card.tsx'],
  },
  button: {
    render: (props) => (
      <Button type="button" icon="add" {...props}>
        Save
      </Button>
    ),
    seen: { icons: drawn },
    sources: ['button/button.tsx'],
  },
  tooltip: {
    render: () => (
      <Tooltip text="">
        <button type="button" aria-label="Close" />
      </Tooltip>
    ),
    open: tabTo,
    sources: ['variants/tooltip.tsx'],
  },
  icon: { render: (props) => <Icon name="add" {...props} />, sources: ['icon/icon.tsx'] },
  'page-header': {
    render: (props) => (
      <PageHeader title="Projects" {...props}>
        <Button type="button" icon="add">
          New project
        </Button>
      </PageHeader>
    ),
    full: { context: 'North', description: 'Every project.' },
    seen: {
      phoneDetails: (root) => String(root.hasAttribute('data-phone-details')),
      icons: (root) => drawn(root.querySelector('button')),
    },
    sources: ['layout/page-header.tsx'],
  },
  'scroll-row': {
    render: (props) => (
      <ScrollRow {...props}>
        <a href="#a">First</a>
      </ScrollRow>
    ),
    sources: ['layout/scroll-row.tsx'],
  },
  'empty-state': {
    render: (props) => (
      <EmptyState {...props}>
        <button type="button">Add</button>
      </EmptyState>
    ),
    seen: {
      kind: (root) => KINDS[root.querySelector('svg')?.getAttribute('data-icon') ?? ''] ?? '',
      headingLevel: (root) => root.querySelector('.keanu-empty-state-heading')?.tagName.slice(1) ?? '',
      icons: (root) => (root.querySelector('svg') ? 'drawn' : 'none'),
    },
    shows: { icons: (value) => (value === 'none' ? 'none' : 'drawn') },
    sources: ['states/empty-state.tsx'],
  },
  skeleton: { render: (props) => <Skeleton label="Loading" {...props} />, sources: ['states/skeleton.tsx'] },
  progress: {
    render: (props) => <Progress label="Loading" value={40} {...props} />,
    full: { percentage: true },
    seen: { percentage: (root) => String(root.querySelector('.keanu-progress-value') !== null) },
    sources: ['states/progress.tsx'],
  },
  'field-error': { render: (props) => <FieldError {...props}>Write a name.</FieldError>, sources: ['states/field-error.tsx'] },
  'segmented-control': {
    render: (props) => (
      <SegmentedControl
        label="View"
        options={[
          { value: 'list', label: 'List', count: 3, icon: 'document' },
          { value: 'board', label: 'Board' },
        ]}
        defaultValue="list"
        {...props}
      />
    ),
    inner: true,
    seen: {
      fill: (root) => String(root.hasAttribute('data-fill')),
      showLabel: (root) => String(root.hasAttribute('data-show-label')),
    },
    sources: ['choices/segmented-control.tsx'],
  },
  table: {
    render: (props) => (
      <Table
        label="Projects"
        rows={[
          { id: 'a', name: 'North', amount: 3 },
          { id: 'b', name: 'East gate', amount: 7 },
        ]}
        columns={[
          { key: 'name', header: 'Name', sortable: true, phone: 'title' },
          { key: 'amount', header: 'Amount', align: 'end', format: 'number', phone: 'detail' },
        ]}
        rowKey={(row: { readonly id: string }) => row.id}
        {...props}
      />
    ),
    // The bar shows with a row chosen; the retry button in a failed list.
    full: { selected: ['a'] },
    additionalParts: { state: 'error', code: 'GA-0' },
    inner: true,
    sources: ['table/table.tsx'],
  },
  assistant: {
    render: (props) => (
      <Assistant
        messages={[{ id: 'u', role: 'user', text: 'Orders?' }, {
          id: 'a', role: 'assistant', text: 'Ready', branch: { position: 1, total: 2 },
          tools: [{ label: 'Checked orders', status: 'done' }],
          sources: [{ id: 'order', label: 'Order', detail: 'Details' }],
          approval: { id: 'remind', label: 'Send a reminder?' },
        }]}
        suggestions={['Explain']}
        onAction={vi.fn()}
        onSend={vi.fn()}
        onSource={vi.fn()}
        onDecision={vi.fn()}
        {...props}
      />
    ),
    additionalParts: { layout: 'floating' },
    sources: ['assistant/assistant.tsx'],
  },
  sidebar: {
    render: (props) => (
      <Sidebar
        label="Main"
        sections={[{ label: 'Work', items: [{ id: 'inbox', label: 'Inbox', icon: 'inbox', href: '#inbox', count: 3 }] }]}
        {...props}
      />
    ),
    inner: true,
    seen: { collapsed: (root) => String(root.hasAttribute('data-collapsed')) },
    sources: ['sidebar/sidebar.tsx'],
  },
  kpi: {
    render: (props) => <Kpi label="Revenue" value={12045} delta={{ value: 2, tone: 'positive' }} period="on last week" series={[1, 3, 2]} {...props} />,
    // The empty line shows for a tile with no data yet.
    additionalParts: { state: 'empty' },
    seen: {
      // The figure as it is written: 12,045, 1,204,500% or 12K.
      format: (root) => {
        const shown = root.querySelector('.keanu-kpi-value')?.textContent ?? '';
        return shown.includes('%') ? 'percent' : /\dK$/.test(shown) ? 'compact' : 'number';
      },
      state: (root) => root.getAttribute('data-keanu-state') ?? '',
    },
    sources: ['kpi/kpi.tsx'],
  },
  'status-chip': {
    render: (props) => (
      <StatusChip tone="positive" {...props}>
        Active
      </StatusChip>
    ),
    full: { icons: 'leading' },
    sources: ['status/status-chip.tsx'],
  },
  'language-menu': {
    render: (props) => <LanguageMenu {...props} />,
    additionalParts: { labelled: true },
    open: (trigger) => act(async () => (trigger as HTMLElement).click()),
    optionsInOverlay: ['flags'],
    seen: {
      icons: (root) => !root.querySelector('[data-icon="language"]') ? 'none' : root.querySelector('.keanu-language-code') ? 'leading' : 'only',
      labelled: (root) => String(root.querySelector('.keanu-language-value') !== null),
      flags: (root) => {
        const menu = root.querySelector('button')?.getAttribute('aria-controls');
        return String(Boolean(menu && document.getElementById(menu)?.querySelector('keanu-flag')));
      },
    },
    sources: ['i18n/language-menu.tsx'],
  },
  flag: { render: (props) => <Flag code="it" {...props} />, sources: ['i18n/flag.tsx'] },
  notice: {
    render: (props) => (
      <Notice message="Two rows were not saved." {...props}>
        <button type="button">Try again</button>
      </Notice>
    ),
    full: { heading: 'Import incomplete', dismissible: true },
    seen: {
      icons: (root) => (root.querySelector('.keanu-notice-icon') ? 'leading' : 'none'),
      dismissible: (root) => String(root.querySelector('.keanu-notice-close') !== null),
      announce: (root) => String(root.querySelector('.keanu-notice-message')?.hasAttribute('role') ?? false),
    },
    shows: { icons: (value) => (value === 'none' ? 'none' : 'leading') },
    sources: ['feedback/notice.tsx'],
  },
  countdown: { render: (props) => <Countdown deadline={Date.now() + 60_000} {...props} />, sources: ['feedback/countdown.tsx'] },
  'support-code': { render: (props) => <SupportCode code="GA-7F3A" {...props} />, sources: ['feedback/support-code.tsx', 'feedback/copy-feedback.tsx'] },
  'copy-feedback': {
    render: (props) => <CopyFeedback value="ORD-1" label="Copy" copiedMessage="Copied" manualMessage="By hand" {...props} />,
    // The field lives in the state of a copy that nothing could make: no clipboard, no older way either.
    open: async (root) => {
      vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
      await act(async () => void (root.matches('button') ? (root as HTMLElement) : root.querySelector<HTMLElement>('button'))?.click());
    },
    seen: { compact: (root) => String(root.classList.contains('keanu-compact')) },
    sources: ['feedback/copy-feedback.tsx'],
  },
  pager: {
    render: (props) => <Pager label="Pages of the items" page={1} onPageChange={() => undefined} size={25} total={143} sizes={[10, 25, 50]} {...props} />,
    full: { icons: 'leading' },
    sources: ['pagination/pager.tsx'],
  },
  dialog: {
    render: (props) => <Opens kind="dialog" {...props} />,
    floats: true,
    seen: { width: widthOf(DIALOG_WIDTHS, ''), density: paneDensity },
    sources: ['sheet/dialog-parts.tsx'],
  },
  'side-sheet': {
    render: (props) => <Opens kind="side-sheet" {...props} />,
    floats: true,
    seen: { width: widthOf(SIDE_SHEET_WIDTHS, SIDE_SHEET_WIDTHS.regular), density: paneDensity },
    sources: ['sheet/sheets.tsx'],
  },
  'bottom-sheet': {
    render: (props) => {
      onPhone(true);
      return <Opens kind="dialog" {...props} />;
    },
    floats: true,
    seen: { density: paneDensity },
    sources: ['sheet/sheets.tsx', 'sheet/swipe.ts'],
  },
  'command-palette': {
    render: (props) => <OpensCommands commands={[{ id: 'new', label: 'New project', group: 'Projects', hint: 'Ctrl+N' }]} {...props} />,
    // The empty line shows for a list with no command.
    additionalParts: { commands: [] },
    floats: true,
    sources: ['commands/commands.tsx'],
  },
  confirmation: { render: () => <Opens kind="confirmation" />, floats: true, sources: ['sheet/confirmation.tsx'] },
  sheet: { render: () => <Opens kind="dialog" />, floats: true, sources: ['sheet/sheets.tsx', 'sheet/frame.ts'] },
  density: {
    render: ({ density, ...props }) => (
      <Density value={density as DensityValue | undefined} {...props}>
        <button type="button">Save</button>
      </Density>
    ),
    sources: ['variants/density.tsx'],
  },
  'phone-fold': {
    render: (props) => (
      <PhoneFold {...props}>
        <summary>Details</summary>
        <p>More</p>
      </PhoneFold>
    ),
    sources: ['layout/phone-fold.tsx'],
  },
  // The fields are the application's own markup, which the styles of the set draw.
  field: {
    render: () => (
      <div>
        <label className="keanu-field">
          <span className="keanu-field-label">Name</span>
          <input className="keanu-input" />
          <span className="keanu-field-hint">As it appears on the invoice.</span>
        </label>
        <label className="keanu-field">
          <span className="keanu-field-label">Kind</span>
          <select className="keanu-select" />
        </label>
        <label className="keanu-field">
          <span className="keanu-field-label">Notes</span>
          <textarea className="keanu-textarea" />
        </label>
      </div>
    ),
    floats: true,
    sources: [],
  },
  // The choices are the application's own markup too: a label holding its control, a group under its question.
  choice: {
    render: () => (
      <div>
        <label className="keanu-choice">
          <input type="checkbox" className="keanu-checkbox" /> Email
        </label>
        <label className="keanu-choice">
          <input type="radio" name="privacy" className="keanu-radio" /> Private
        </label>
      </div>
    ),
    floats: true,
    sources: [],
  },
  switch: {
    render: () => (
      <label className="keanu-choice">
        <input type="checkbox" role="switch" className="keanu-switch" /> Read answers aloud
      </label>
    ),
    floats: true,
    sources: [],
  },
  choices: {
    render: () => (
      <fieldset className="keanu-choices">
        <legend className="keanu-choices-legend">Privacy</legend>
      </fieldset>
    ),
    floats: true,
    sources: [],
  },
  messages: {
    render: ({ many, ...props }) => {
      if (many) onPhone(true);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      return (
        <>
          <Messages {...props} />
          <Feeds many={!!many} />
        </>
      );
    },
    full: { many: true },
    seen: {
      // Paused, the outcome outlives its time.
      paused: (root) => {
        act(() => void vi.advanceTimersByTime(60_000));
        return String(root.querySelector('.keanu-messages keanu-notice') !== null);
      },
      // Watching the connection, a lost one shows a warning.
      connection: (root) => {
        act(() => void window.dispatchEvent(new Event('offline')));
        const said = root.querySelector('.keanu-messages keanu-notice[data-tone=warning]') !== null;
        act(() => void window.dispatchEvent(new Event('online')));
        return String(said);
      },
    },
    sources: ['feedback/messages.tsx'],
  },
  question: {
    render: (props) => (
      <>
        <Question {...props} />
        <Asks />
      </>
    ),
    seen: { announce: (root) => String(root.querySelector('.keanu-notice-message')?.hasAttribute('role') ?? false) },
    sources: ['feedback/question.tsx'],
  },
};

/** The components a later task builds: none left. */
const PENDING: readonly string[] = [];

/** The attribute on the element that shows an option's value, for the options the stylesheet reads. */
const SHOWN: Record<string, string> = {
  layout: 'data-layout',
  size: 'data-size',
  align: 'data-align',
  tone: 'data-tone',
  status: 'data-status',
  surface: 'data-surface',
  padding: 'data-padding',
  density: 'data-keanu-density',
  code: 'data-flag',
  width: 'data-width',
};

/** An option's value as the prop takes it: booleans and numbers from their text. */
const typed = (value: string): unknown => (value === 'true' ? true : value === 'false' ? false : /^\d+$/.test(value) ? Number(value) : value);

function render(name: string, props: Props = {}, options: Props = {}) {
  const contract = IMPLEMENTED[name]!;
  const { container } = renderWithUi(contract.render(props), { options });
  const element = container.firstElementChild!;
  return contract.inner ? element.firstElementChild! : element;
}

/** The value of an option as the element shows it, or null where it shows none. */
function read(entry: ComponentManifest, name: string, root: Element): string | null {
  // What floats is read where it floats: the pane, not the element that opened it.
  const seen = IMPLEMENTED[entry.name]?.seen?.[name];
  if (seen && IMPLEMENTED[entry.name]?.floats) return seen(root);
  const attribute = SHOWN[name];
  if (attribute) return root.getAttribute(attribute);
  if (name === 'icons' && root.hasAttribute('data-icons')) return root.getAttribute('data-icons');
  if (!seen) throw new Error(`${entry.name}: the contract cannot see the option ${name}`);
  return seen(root);
}

const shown = (entry: ComponentManifest, name: string, value: string) => IMPLEMENTED[entry.name]?.shows?.[name]?.(value) ?? value;

afterEach(() => {
  clearOverlays();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('the manifest of @keanui/ui-core, against the React adapter', () => {
  it('lists every component once, built or pending', () => {
    const names = MANIFEST.map((entry) => entry.name);
    expect([...Object.keys(IMPLEMENTED), ...PENDING].sort()).toEqual([...names].sort());
    expect(Object.keys(IMPLEMENTED).filter((name) => PENDING.includes(name))).toEqual([]);
  });

  it('calls every component stable for React, now that the adapter has built each and parity holds it', () => {
    expect(MANIFEST.filter((entry) => entry.status.react !== 'stable').map((entry) => entry.name)).toEqual([]);
  });

  it('never calls stable a component the adapter has not built', () => {
    for (const entry of MANIFEST) if (entry.status.react === 'stable') expect(Object.keys(IMPLEMENTED), entry.name).toContain(entry.name);
  });

  it('has the densities of @keanui/design', () => {
    for (const entry of MANIFEST) if (entry.options['density']) expect([...entry.options['density'].values]).toEqual([...DENSITIES]);
  });

  it('has the unions of the adapter, value for value', () => {
    const values = (component: string, option: string) => [...(MANIFEST.find((entry) => entry.name === component)?.options[option]?.values ?? [])].sort();
    const tones = ['neutral', 'positive', 'attention', 'critical', 'info'] as const satisfies readonly StatusTone[];
    const kinds = ['first-use', 'filtered-empty', 'no-permission', 'no-data'] as const satisfies readonly EmptyStateKind[];
    const layouts = ['inline', 'stacked'] as const satisfies readonly PageHeaderLayout[];
    const flags = ['it', 'gb'] as const satisfies readonly FlagCode[];
    // Every member of each union is listed: a member missing here fails the type check.
    const every = <T extends string>(list: readonly T[], all: Record<T, true>) => expect(Object.keys(all).sort()).toEqual([...list].sort());
    every(tones, { neutral: true, positive: true, attention: true, critical: true, info: true } satisfies Record<StatusTone, true>);
    every(kinds, { 'first-use': true, 'filtered-empty': true, 'no-permission': true, 'no-data': true } satisfies Record<EmptyStateKind, true>);
    every(layouts, { inline: true, stacked: true } satisfies Record<PageHeaderLayout, true>);
    every(flags, { it: true, gb: true } satisfies Record<FlagCode, true>);
    expect([...tones].sort()).toEqual(values('status-chip', 'tone'));
    expect([...kinds].sort()).toEqual(values('empty-state', 'kind'));
    expect([...layouts].sort()).toEqual(values('page-header', 'layout'));
    expect([...flags].sort()).toEqual(values('flag', 'code'));
  });

  for (const entry of MANIFEST.filter((item) => item.name in IMPLEMENTED)) {
    const contract = IMPLEMENTED[entry.name]!;

    it(`${entry.name}: every part is a class of what it renders`, async () => {
      const root = render(entry.name, contract.full);
      await contract.open?.(root.matches('button, [tabindex]') ? root : (root.querySelector('button') ?? root));
      if (contract.additionalParts) render(entry.name, contract.additionalParts);
      for (const part of entry.parts) {
        const name = partClass(entry, part);
        const found = part === 'root' ? root.classList.contains(name) || document.querySelector(`.${name}`) !== null : document.querySelector(`.${name}`) !== null;
        expect(found, `${entry.name}: ${part} (${name})`).toBe(true);
      }
      // The root is the element itself, wherever the component has one of its own.
      if (entry.parts.includes('root') && entry.name !== 'tooltip' && !contract.floats) expect(root.classList, entry.name).toContain(partClass(entry, 'root'));
    });

    it(`${entry.name}: every text is a message its source names`, () => {
      const code = contract.sources.map((file) => readFileSync(join(SOURCE, file), 'utf8')).join('\n');
      for (const id of entry.messages) expect(code, `${entry.name}: ${id}`).toContain(`'${id}'`);
    });

    it(`${entry.name}: every token is declared by @keanui/ui-css for the component`, () => {
      if (!entry.tokens.length) return;
      const css = readFileSync(fileURLToPath(import.meta.resolve(`@keanui/ui-css/components/${entry.name}.css`)), 'utf8');
      expect(css).toContain(`.${partClass(entry, 'root')}`);
      // The top of the floating messages is set for the whole page, where every other token of the set is (as the
      // test of @keanui/ui-css reads it): the full stylesheet declares it.
      const declared = entry.name === 'messages' ? readFileSync(fileURLToPath(import.meta.resolve('@keanui/ui-css/all.css')), 'utf8') : css;
      for (const token of entry.tokens) expect(declared, `${entry.name}: ${token}`).toMatch(new RegExp(`${token}\\s*:`));
    });

    for (const [name, option] of Object.entries(entry.options)) {
      it(`${entry.name}: the option ${name} is a prop with the manifest's default, and takes each value`, async () => {
        async function readOption(props?: Props): Promise<string | null> {
          const root = render(entry.name, props);
          if (contract.optionsInOverlay?.includes(name)) {
            await contract.open?.(root.querySelector('button') ?? root);
          }
          return read(entry, name, root);
        }
        if (option.required) {
          expect(option.default).toBe('');
        } else if (option.default === '') {
          // No choice of its own: the region's around it, the application's, then the brand's or the component's.
          if (name === 'density') expect(render(entry.name).hasAttribute('data-keanu-density'), `${entry.name}.${name}`).toBe(false);
          const last = option.values.at(-1)!;
          expect(read(entry, name, render(entry.name, {}, { [name]: last })), `${entry.name}.${name} from the application`).toBe(shown(entry, name, last));
        } else {
          expect(await readOption(), `${entry.name}.${name}`).toBe(shown(entry, name, option.default));
        }
        for (const value of option.values) {
          expect(await readOption({ [name]: typed(value) }), `${entry.name}.${name}=${value}`).toBe(shown(entry, name, value));
        }
      });
    }
  }
});
