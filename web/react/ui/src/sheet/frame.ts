/**
 * The overlay a dialog or a sheet floats in, laid out as the CDK lays out the Angular one (D4), with no stylesheet: the
 * values of `@angular/cdk/overlay-prebuilt.css` and of its global position strategy are written as style properties
 * (`style.setProperty`), which a strict Content Security Policy lets in. Every value names the CDK rule it mirrors.
 *
 * The overlay is one container at the end of the body; in it each dialog has a wrapper in the top layer (a manual
 * popover, as the CDK's), which holds its backdrop and its pane. While one is open the page behind is hidden from
 * assistive technology (`aria-hidden` on the siblings of the container) and, when it scrolls, held where it is.
 */

type Styles = Readonly<Record<string, string>>;

function write(element: HTMLElement, styles: Styles): void {
  for (const [name, value] of Object.entries(styles)) element.style.setProperty(name, value);
}

/** `.cdk-overlay-container`: fixed over the whole window, letting the pointer through, above the page. */
const CONTAINER: Styles = {
  'pointer-events': 'none',
  top: '0',
  left: '0',
  height: '100%',
  width: '100%',
  position: 'fixed',
  'z-index': '1000',
};

/**
 * `.cdk-global-overlay-wrapper.cdk-overlay-popover`: a flex box over the whole window that places the pane, in the
 * top layer; the popover's own look (border, padding, background, margin) taken away.
 */
const WRAPPER: Styles = {
  display: 'flex',
  'z-index': '1000',
  background: 'none',
  border: 'none',
  padding: '0',
  outline: '0',
  overflow: 'visible',
  position: 'fixed',
  'pointer-events': 'none',
  'white-space': 'normal',
  color: 'inherit',
  'text-decoration': 'none',
  width: '100%',
  height: '100%',
  inset: 'auto',
  top: '0',
  left: '0',
};

/** `.cdk-overlay-backdrop` inside a popover: fixed over the window, taking the pointer, faded in. */
const BACKDROP: Styles = {
  position: 'fixed',
  top: '0',
  bottom: '0',
  left: '0',
  right: '0',
  'pointer-events': 'auto',
  '-webkit-tap-highlight-color': 'transparent',
  'touch-action': 'manipulation',
};

/** What the global position strategy writes on the pane itself: in a popover, the pane takes no place of its own. */
const PANE: Styles = { position: 'static' };

/** Where the pane sits in its wrapper: the global position strategy's `justify-content`, `align-items` and margins. */
export interface Placement {
  readonly justify: 'center' | 'flex-start' | 'flex-end';
  readonly align: 'center' | 'flex-start' | 'flex-end';
  readonly margins: Readonly<Record<string, string>>;
}

/** The size of a pane: what the CDK's dialog configuration writes on it. */
export interface PaneSize {
  readonly width?: string | undefined;
  readonly maxWidth?: string | undefined;
  readonly height?: string | undefined;
  readonly maxHeight?: string | undefined;
}

/** The container of the overlays of a document, made the first time a dialog opens and kept, empty, afterwards. */
export function overlayContainer(document: Document): HTMLElement {
  let container = document.querySelector<HTMLElement>(':scope > body > [data-keanu-overlay]');
  if (!container) {
    container = document.createElement('div');
    container.setAttribute('data-keanu-overlay', '');
    write(container, CONTAINER);
    document.body.append(container);
  }
  return container;
}

/** `.cdk-overlay-container:empty { display: none }`. */
export function showContainer(container: HTMLElement): void {
  container.style.setProperty('display', container.childElementCount ? 'block' : 'none');
}

export function layWrapper(wrapper: HTMLElement, placement: Placement): void {
  write(wrapper, WRAPPER);
  wrapper.setAttribute('popover', 'manual');
  wrapper.setAttribute('dir', 'ltr');
  // The global position strategy: `justify-content` and `align-items` on the wrapper.
  write(wrapper, { 'justify-content': placement.justify, 'align-items': placement.align });
  // In the top layer, above every other element of the page, as the CDK's popover.
  if (typeof wrapper.showPopover === 'function' && wrapper.isConnected && !wrapper.matches(':popover-open')) {
    try {
      wrapper.showPopover();
    } catch {
      // A browser without popovers keeps the wrapper in the container, still above the page.
    }
  }
}

export function layPane(pane: HTMLElement, size: PaneSize, placement: Placement): void {
  write(pane, PANE);
  const sizes: [string, string | undefined][] = [
    ['width', size.width],
    ['max-width', size.maxWidth],
    ['height', size.height],
    ['max-height', size.maxHeight],
  ];
  for (const [name, value] of sizes) if (value !== undefined) pane.style.setProperty(name, value);
  write(pane, placement.margins);
}

/** The backdrop fades in (`.cdk-overlay-backdrop-showing`, a frame after it is placed) over 400 ms, 1 ms with reduced motion. */
export function layBackdrop(backdrop: HTMLElement, reduced: boolean): () => void {
  write(backdrop, BACKDROP);
  write(backdrop, { opacity: '0', transition: `opacity ${reduced ? '1ms' : '400ms'} cubic-bezier(0.25, 0.8, 0.25, 1)` });
  const view = backdrop.ownerDocument.defaultView;
  const frame = view?.requestAnimationFrame?.(() => backdrop.style.setProperty('opacity', '1'));
  if (frame === undefined) backdrop.style.setProperty('opacity', '1');
  return () => {
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
  };
}

/**
 * The backdrop leaves with the dialog: the styles' `keanu-backdrop-closing` fades it, so the values written here give
 * way to theirs.
 */
export function closeBackdrop(backdrop: HTMLElement): void {
  backdrop.style.removeProperty('opacity');
  backdrop.style.removeProperty('transition');
  backdrop.classList.add('keanu-backdrop-closing');
}

/** What `hidePage` changed, to put back. */
type Hidden = Map<Element, string | null>;

let hiddenBy = 0;
let hidden: Hidden = new Map();

/**
 * Hides the page behind the dialogs from assistive technology while one is open, as the CDK's dialog does: every
 * sibling of the overlay container but scripts, styles, live regions and popovers. Returns the way to show it again,
 * once the last dialog closes.
 */
export function hidePage(container: HTMLElement): () => void {
  if (hiddenBy++ === 0) {
    hidden = new Map();
    for (const sibling of [...(container.parentElement?.children ?? [])].reverse()) {
      if (
        sibling === container ||
        sibling.nodeName === 'SCRIPT' ||
        sibling.nodeName === 'STYLE' ||
        sibling.hasAttribute('aria-live') ||
        sibling.hasAttribute('popover')
      )
        continue;
      hidden.set(sibling, sibling.getAttribute('aria-hidden'));
      sibling.setAttribute('aria-hidden', 'true');
    }
  }
  let shown = false;
  return () => {
    if (shown) return;
    shown = true;
    if (--hiddenBy > 0) return;
    for (const [element, before] of hidden) {
      if (before === null) element.removeAttribute('aria-hidden');
      else element.setAttribute('aria-hidden', before);
    }
    hidden = new Map();
  };
}

let blockedBy = 0;
let blocked: { top: string; left: string; x: number; y: number } | null = null;

/**
 * Holds the page where it is while a dialog is open, as the CDK's block scroll strategy (`.cdk-global-scrollblock`):
 * only when the page scrolls at all. The root is fixed at its scroll position, the scroll bar kept, and the position
 * given back afterwards.
 */
export function blockScroll(document: Document): () => void {
  const root = document.documentElement;
  const view = document.defaultView;
  if (blockedBy++ === 0 && view) {
    const scrolls = root.scrollHeight > view.innerHeight || root.scrollWidth > view.innerWidth;
    if (scrolls) {
      const x = view.scrollX;
      const y = view.scrollY;
      blocked = { top: root.style.top, left: root.style.left, x, y };
      write(root, { left: `${-x}px`, top: `${-y}px`, position: 'fixed', width: '100%', 'overflow-y': 'scroll' });
    }
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--blockedBy > 0 || !blocked || !view) return;
    const { top, left, x, y } = blocked;
    blocked = null;
    root.style.left = left;
    root.style.top = top;
    for (const name of ['position', 'width', 'overflow-y']) root.style.removeProperty(name);
    const behaviour = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    view.scroll(x, y);
    root.style.scrollBehavior = behaviour;
  };
}

/**
 * The CDK's own rules for the pane and the box inside it, at their weight (one class), so that the styles of
 * `@keanui/ui-css` win where they say more: the pane a flex box within the window, the box the full size of the pane. A constructed style sheet,
 * which a strict Content Security Policy lets in, adopted once per document.
 */
const CONTAINER_RULE = '.keanu-sheet-container { display: block; width: 100%; height: 100%; min-height: inherit; max-height: inherit; }';
/** `.cdk-overlay-pane`, at its weight too: a bottom sheet's 90 % height limit of the styles wins over it. */
const PANE_RULE = '.keanu-sheet { pointer-events: auto; box-sizing: border-box; display: flex; max-width: 100%; max-height: 100%; z-index: 1000; }';
const adopted = new WeakSet<Document>();

export function adoptOverlayRules(document: Document): void {
  const View = document.defaultView as (Window & { CSSStyleSheet?: typeof CSSStyleSheet }) | null;
  if (adopted.has(document) || !View?.CSSStyleSheet || !('adoptedStyleSheets' in document)) return;
  try {
    const sheet = new View.CSSStyleSheet();
    sheet.replaceSync(`${PANE_RULE}\n${CONTAINER_RULE}`);
    // First among the adopted sheets: the page's own come after it, and win as they would over the CDK's.
    document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets];
    adopted.add(document);
  } catch {
    // A browser without constructed style sheets keeps the box at its content's size.
  }
}

/** For a test: forgets what the overlays of the last one hid and held. */
export function resetFrame(): void {
  hiddenBy = 0;
  hidden = new Map();
  blockedBy = 0;
  blocked = null;
}
