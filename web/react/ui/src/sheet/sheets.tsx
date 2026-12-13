'use client';
/**
 * Dialogs and sheets (`KeanuSheets` of `@keanui/ui`): `useSheets()` opens a component as a centred dialog, a sheet at the
 * right edge or a confirmation from 600 px up, and as a bottom sheet on a phone (anchored at the bottom, the full width,
 * as tall as its content up to 90 % of the screen), with the same data and result. Each one holds the focus (Tab
 * cycles inside it), closes with Escape and the backdrop, gives the focus back to where it was, and leaves with its
 * exit animation (at once with reduced motion). A bottom sheet takes the first focus itself, and closes with a swipe
 * down its handle too.
 *
 * The sheets render inside the provider's tree (its locale, its options, its feedback), in an overlay at the end of
 * the body laid out as the CDK's (`frame.ts`). The element names and attributes are those of the Angular panes: the
 * pane `keanu-sheet` with its kind (`keanu-dialog`, `keanu-side-sheet`, `keanu-bottom-sheet`), the box inside it
 * `keanu-sheet-container` with the role, the backdrop `keanu-backdrop`.
 */
import { createStore, DIALOG_WIDTHS, type Density, SIDE_SHEET_WIDTHS, sheetWidth, type Store, type Width, type WritableStore } from '@keanui/ui-core';
import { type ComponentType, createContext, type ReactNode, use, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { isPhone } from '../bindings/media.ts';
import { watchOutsideTaps } from '../bindings/outside-taps.ts';
import { useStore } from '../bindings/store.ts';
import { applyDensity } from '../variants/sizes.ts';
import { adoptOverlayRules, blockScroll, closeBackdrop, hidePage, layBackdrop, layPane, layWrapper, overlayContainer, type PaneSize, type Placement, showContainer } from './frame.ts';
import { playExit, reducedMotion } from './motion.ts';
import { swipeToClose } from './swipe.ts';

/** What a component opened as a sheet receives: its data, the way to close it, and the id its title takes. */
export interface SheetProps<D = unknown, R = unknown> {
  readonly data: D;
  close(result?: R): void;
  /** The id of the dialog; its title is `<id>-title`. */
  readonly id: string;
}

/** Where the first focus goes: the first control (past the header), the sheet itself, or the element a selector finds. */
export type AutoFocus = 'first-tabbable' | 'dialog' | (string & {});

/**
 * The configuration of a sheet. `width` takes a width of the set (`narrow`, `regular`, `wide`) as well as a CSS
 * length; `density` sets the spacing of the pane and its buttons.
 */
export interface SheetConfig {
  readonly id?: string | undefined;
  readonly width?: Width | (string & {}) | undefined;
  readonly maxWidth?: string | undefined;
  readonly height?: string | undefined;
  readonly maxHeight?: string | undefined;
  readonly density?: Density | undefined;
  /** Names the dialog when it has no title. */
  readonly ariaLabel?: string | undefined;
  readonly ariaDescribedBy?: string | undefined;
  readonly role?: 'dialog' | 'alertdialog' | undefined;
  readonly autoFocus?: AutoFocus | undefined;
  /** Only its own actions close it: no Escape, no backdrop, no close button in its header. */
  readonly disableClose?: boolean | undefined;
}

/** An open sheet, for its caller: its id, the way to close it, and its result once it is closed. */
export interface SheetRef<R = unknown> {
  readonly id: string;
  close(result?: R): void;
  /** The result it closed with; nothing for Escape, the backdrop or a swipe. */
  readonly closed: Promise<R | undefined>;
}

type Kind = 'dialog' | 'side-sheet' | 'bottom-sheet' | null;

/** A sheet the outlet renders. */
export interface OpenSheet {
  readonly id: string;
  readonly kind: Kind;
  readonly component: ComponentType<SheetProps<never, never>>;
  readonly data: unknown;
  readonly role: 'dialog' | 'alertdialog';
  readonly labelledBy: string | null;
  readonly describedBy: string | undefined;
  readonly ariaLabel: string | undefined;
  readonly autoFocus: AutoFocus;
  readonly disableClose: boolean;
  readonly density: Density | undefined;
  readonly size: PaneSize;
  readonly placement: Placement;
  /** Where the focus was when it opened: it goes back there. */
  readonly opener: Element | null;
  readonly control: SheetControl;
}

/** The link between a sheet's ref and the sheet on screen. */
interface SheetControl {
  /** The sheet on screen gives the way to close it with its exit; returns the way to take it back. */
  attach(request: (result: unknown) => void): () => void;
  /** Closes it: with its exit once it is on screen, at once before. */
  close(result: unknown): void;
  /** Takes it away and settles its result. */
  finish(result: unknown): void;
  /** Takes it away at once, settling the result its first close asked for, or none: when its provider unmounts. */
  dismiss(): void;
}

/** What a provider holds for its sheets. */
export interface SheetsState {
  readonly open: WritableStore<readonly OpenSheet[]>;
  /** A new id under `prefix`: `keanu-dialog-3`. */
  nextId(prefix: string): string;
  /** The overlay of the document, made when the first sheet opens: a store, so the outlet draws once it is there. */
  readonly overlay: Store<HTMLElement | null>;
  /** Makes the overlay, if there is none yet. */
  prepare(): void;
}

let opened = 0;

/** The sheets of a provider's tree. */
export function createSheetsState(): SheetsState {
  const open = createStore<readonly OpenSheet[]>([]);
  const overlay = createStore<HTMLElement | null>(null);
  return {
    open,
    nextId: (prefix) => `${prefix}-${++opened}`,
    overlay,
    prepare() {
      if (typeof document === 'undefined') return;
      adoptOverlayRules(document);
      if (!overlay.get()?.isConnected) overlay.set(overlayContainer(document));
    },
  };
}

/** What a component inside a sheet knows of it (`DialogRef`). */
export interface SheetContextValue {
  readonly id: string;
  readonly disableClose: boolean;
  close(result?: unknown): void;
}

export const SheetContext = createContext<SheetContextValue | null>(null);

/** The sheet around the component; `null` outside one. */
export function useSheet(): SheetContextValue | null {
  return use(SheetContext);
}

/** The opener of sheets of the provider's tree. */
export interface Sheets {
  /** Opens a component as `config` says from 600 px up, and as a bottom sheet on a phone. */
  open<D, R>(component: ComponentType<SheetProps<D, R>>, data: D, config?: SheetConfig): SheetRef<R>;
  /** A centred dialog 520 px wide from 600 px up (400 px `narrow`, 720 px `wide`); a bottom sheet on a phone. */
  openDialog<D, R>(component: ComponentType<SheetProps<D, R>>, data: D, config?: SheetConfig): SheetRef<R>;
  /** An editor at the right edge, the full height (480 px wide from 600 px up, 360 px `narrow`, 720 px `wide`). */
  openSideSheet<D, R>(component: ComponentType<SheetProps<D, R>>, data: D, config?: SheetConfig): SheetRef<R>;
}

const CENTRED: Placement = { justify: 'center', align: 'center', margins: {} };
const RIGHT_EDGE: Placement = { justify: 'flex-end', align: 'flex-start', margins: { 'margin-top': '0', 'margin-right': '0' } };
const BOTTOM: Placement = { justify: 'flex-start', align: 'flex-end', margins: { 'margin-left': '0', 'margin-bottom': '0', 'margin-right': '0' } };

/** Opens sheets in a provider's tree: what `useSheets()` returns. */
export function sheetsOf(state: SheetsState, defaults: { readonly width?: Width | undefined; readonly density?: Density | undefined }): Sheets {
  function open<D, R>(component: ComponentType<SheetProps<D, R>>, data: D, config: SheetConfig, kind: Kind): SheetRef<R> {
    const id = config.id ?? state.nextId('keanu-dialog');
    const phone = isPhone();
    let size: PaneSize = { width: config.width, maxWidth: config.maxWidth, height: config.height, maxHeight: config.maxHeight };
    let placement = kind === 'side-sheet' ? RIGHT_EDGE : CENTRED;
    let shown = kind;
    if (phone) {
      // On a phone every one is a bottom sheet, in place of every size and position the configuration gives.
      size = { width: '100%', maxWidth: '100vw' };
      placement = BOTTOM;
      shown = 'bottom-sheet';
    }
    let settle!: (result: R | undefined) => void;
    const closed = new Promise<R | undefined>((resolve) => (settle = resolve));
    let request: ((result: unknown) => void) | null = null;
    /** The result of the first close, which a sheet keeps through its exit. */
    let chosen: { readonly result: unknown } | null = null;
    const control: SheetControl = {
      attach(given) {
        request = given;
        return () => {
          if (request === given) request = null;
        };
      },
      close(result) {
        chosen ??= { result };
        if (request) request(result);
        else control.finish(result);
      },
      finish(result) {
        if (!state.open.get().some((sheet) => sheet.id === id)) return;
        state.open.set((all) => all.filter((sheet) => sheet.id !== id));
        settle(result as R | undefined);
      },
      dismiss() {
        control.finish(chosen?.result);
      },
    };
    const sheet: OpenSheet = {
      id,
      kind: shown,
      component: component as ComponentType<SheetProps<never, never>>,
      data,
      role: config.role ?? 'dialog',
      labelledBy: config.ariaLabel ? null : `${id}-title`,
      describedBy: config.ariaDescribedBy,
      ariaLabel: config.ariaLabel,
      // Unless the caller chooses: the first control from 600 px up, and on a phone the sheet itself, since a field
      // would open the keyboard, which covers the sheet before anyone reads it.
      autoFocus: config.autoFocus ?? (phone ? 'dialog' : 'first-tabbable'),
      disableClose: config.disableClose ?? false,
      density: config.density ?? defaults.density,
      size,
      placement,
      opener: typeof document === 'undefined' ? null : document.activeElement,
      control,
    };
    state.prepare();
    state.open.set((all) => [...all, sheet]);
    return { id, closed, close: (result) => control.close(result) };
  }

  return {
    open: (component, data, config = {}) => open(component, data, config, null),
    openDialog(component, data, config = {}) {
      // A width the caller leaves out is the application's, or regular; one it sets to nothing stays nothing.
      const width = sheetWidth('width' in config ? config.width : (defaults.width ?? 'regular'), DIALOG_WIDTHS);
      return open(component, data, { maxWidth: 'calc(100vw - 32px)', ...config, width }, 'dialog');
    },
    openSideSheet(component, data, config = {}) {
      // The regular width is the styles' (the full width below 600 px, 480 px from there): only another goes inline.
      const width = sheetWidth(config.width ?? defaults.width, SIDE_SHEET_WIDTHS);
      return open(
        component,
        data,
        { maxWidth: '100vw', height: '100%', maxHeight: '100%', ...config, width: width === SIDE_SHEET_WIDTHS.regular ? undefined : width },
        'side-sheet',
      );
    },
  };
}

/** The controls a reader reaches with Tab, as the CDK's focus trap finds them. */
const TABBABLE =
  'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

function tabbable(element: HTMLElement): boolean {
  if (element.tabIndex < 0 || element.matches(':disabled, [disabled]') || element.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  if (element instanceof HTMLInputElement && element.type === 'hidden') return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  return style?.visibility !== 'hidden' && style?.display !== 'none';
}

function controls(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(tabbable);
}

/** The sheets of a tree, in the overlay: rendered by `UiProvider` after its children. */
export function SheetsOutlet({ state }: { readonly state: SheetsState }): ReactNode {
  const open = useStore(state.open);
  const container = useStore(state.overlay);
  const mounted = useRef<SheetsState | null>(null);
  useEffect(() => {
    mounted.current = state;
    return () => {
      mounted.current = null;
      // Strict Mode reattaches effects on the same tree before the microtask runs.
      queueMicrotask(() => {
        if (mounted.current === state) return;
        for (const sheet of state.open.get()) sheet.control.dismiss();
      });
    };
  }, [state]);
  useLayoutEffect(() => {
    if (container) showContainer(container);
  });
  if (!container) return null;
  return createPortal(
    open.map((sheet) => <Sheet key={sheet.id} sheet={sheet} state={state} container={container} />),
    container,
  );
}

function Sheet({ sheet, state, container: overlay }: { readonly sheet: OpenSheet; readonly state: SheetsState; readonly container: HTMLElement }): ReactNode {
  const wrapper = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const { control, kind, disableClose } = sheet;
  const Component = sheet.component as ComponentType<SheetProps>;

  // Placed before it is painted: the frame, the pane's size and density, the page behind hidden and held.
  useLayoutEffect(() => {
    const wrap = wrapper.current;
    const paneElement = pane.current;
    const back = backdrop.current;
    if (!wrap || !paneElement || !back) return;
    layWrapper(wrap, sheet.placement);
    layPane(paneElement, sheet.size, sheet.placement);
    applyDensity(paneElement, sheet.density);
    const stopFade = layBackdrop(back, reducedMotion());
    const showPage = hidePage(overlay);
    const release = blockScroll(document);
    const taps = watchOutsideTaps();
    return () => {
      stopFade();
      showPage();
      release();
      taps();
    };
  }, [sheet, overlay]);

  // Closes with the exit animation, keeping the first result; the focus goes back where it was.
  useEffect(
    () =>
      control.attach((result) => {
        if (leaving.current) return;
        leaving.current = true;
        const done = (): void => {
          // Taken away meanwhile (the provider unmounted, or the overlay was removed): the result settles all the
          // same, and the focus stays where the page has put it.
          if (box.current?.isConnected) giveFocusBack(sheet.opener);
          control.finish(result);
        };
        if (backdrop.current) closeBackdrop(backdrop.current);
        if (!playExit(pane.current, box.current, done)) done();
      }),
    [control, sheet],
  );

  // The first focus, once the component inside is drawn.
  useEffect(() => {
    const element = box.current;
    if (element) firstFocus(element, sheet.autoFocus).focus();
  }, [sheet]);

  // Escape closes the topmost sheet with no result; it takes the key, so the floating messages leave it alone.
  useEffect(() => {
    const body = document.body;
    const keydown = (event: KeyboardEvent): void => {
      if (state.open.get().at(-1) !== sheet) return;
      if (event.key !== 'Escape' || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (!disableClose) control.close(undefined);
    };
    body.addEventListener('keydown', keydown);
    return () => body.removeEventListener('keydown', keydown);
  }, [state, sheet, control, disableClose]);

  // On a phone the handle follows a finger down.
  useEffect(() => {
    if (kind !== 'bottom-sheet' || !pane.current || !box.current) return;
    return swipeToClose(pane.current, box.current, () => control.close(undefined));
  }, [kind, control]);

  /** Tab past the last control comes back to the first, and Shift+Tab past the first to the last. */
  const trapTo = (to: 'first' | 'last'): void => {
    const element = box.current;
    if (!element) return;
    const found = controls(element);
    const target = to === 'first' ? found[0] : found.at(-1);
    if (target) target.focus();
    else element.focus();
  };
  const close = (result?: unknown): void => control.close(result);

  const kindClass = kind ? `keanu-${kind} ` : '';
  return (
    <div ref={wrapper}>
      <div ref={backdrop} className="keanu-backdrop" onClick={() => !disableClose && close(undefined)} />
      <div ref={pane} id={`${sheet.id}-pane`} className={`${kindClass}keanu-sheet`}>
        <div tabIndex={0} aria-hidden="true" onFocus={() => trapTo('last')} />
        <div
          ref={box}
          tabIndex={-1}
          className="keanu-sheet-container"
          id={sheet.id}
          role={sheet.role}
          aria-modal="false"
          aria-labelledby={sheet.labelledBy ?? undefined}
          aria-label={sheet.ariaLabel}
          aria-describedby={sheet.describedBy}
        >
          {kind === 'bottom-sheet' ? <div className="keanu-sheet-handle" aria-hidden="true" /> : null}
          <SheetContext value={{ id: sheet.id, disableClose, close }}>
            <Component data={sheet.data} id={sheet.id} close={close} />
          </SheetContext>
        </div>
        <div tabIndex={0} aria-hidden="true" onFocus={() => trapTo('first')} />
      </div>
    </div>
  );
}

/** The element that takes the first focus. */
function firstFocus(container: HTMLElement, autoFocus: AutoFocus): HTMLElement {
  if (autoFocus === 'dialog') return container;
  if (autoFocus !== 'first-tabbable') return container.querySelector<HTMLElement>(autoFocus) ?? container;
  // The header never takes it: the first control after it, and the close button only when there is no other.
  const found = controls(container);
  return found.find((element) => !element.closest('.keanu-dialog-header')) ?? found[0] ?? container;
}

/** The focus goes back where it was before the sheet opened, if that is still in the page. */
function giveFocusBack(opener: Element | null): void {
  if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
}
