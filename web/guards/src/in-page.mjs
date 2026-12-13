/**
 * The measures the guards take inside the page, installed in every page before it
 * loads (`context.addInitScript`) as `window.galleryChecks`. A plain script: it is
 * read as text and run in the browser, never imported.
 *
 * Colours are read as the browser paints them: any CSS colour (`light-dark()`,
 * `color-mix()`, `oklab()`) is drawn on a one-pixel canvas and read back as sRGB.
 */
(() => {
  let context = null;
  /** A CSS colour as [r, g, b, alpha], each channel 0 to 255 and alpha 0 to 1. */
  function rgba(css) {
    if (!context) {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      context = canvas.getContext('2d', { willReadFrequently: true });
    }
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = 'rgba(0, 0, 0, 0)';
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  }
  /** `top` painted over an opaque `bottom`. */
  function over(top, bottom) {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  }
  function luminance([r, g, b]) {
    const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }
  function ratio(a, b) {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  }
  const hex = (colour) => '#' + colour.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  /**
   * The opaque colour behind an element: the background colours of it and its
   * ancestors, painted from the root down. `null` where an image or a gradient is
   * behind, which no single colour stands for.
   */
  function background(element) {
    const layers = [];
    for (let node = element; node instanceof window.Element; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== 'none') return null;
      const colour = rgba(style.backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) break;
    }
    return layers.reverse().reduce((below, layer) => over(layer, below), [255, 255, 255, 1]);
  }

  /** The opacity an element is painted with: its own and every ancestor's. */
  function opacity(element) {
    let value = 1;
    for (let node = element; node instanceof window.Element; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
    return value;
  }

  /** Whether an element is drawn and bigger than the one pixel of a visually hidden text. */
  function shown(element) {
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const box = element.getBoundingClientRect();
    return box.width > 1 && box.height > 1;
  }

  const describe = (element) => {
    const label = (element.getAttribute('aria-label') || element.textContent || '').replace(/\s+/g, ' ').trim();
    return `${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? '.' + element.className.trim().split(/\s+/).join('.') : ''} "${label.slice(0, 40)}"`;
  };

  /** Where the reader is: the open dialog, which hides the page behind it, or the page. */
  function scope() {
    const dialogs = [...document.querySelectorAll('[role=dialog], [role=alertdialog]')];
    return dialogs.at(-1) ?? document.body;
  }

  /** Every control a pointer must hit that is smaller than 44 by 44 px, its label included. */
  function smallTargets() {
    const faults = [];
    const root = document.querySelector('[role=menu]') ?? scope();
    for (const element of root.querySelectorAll('a[href],button,input:not([type="hidden"]),select,textarea,summary,[role=menuitemradio]')) {
      if (!shown(element) || element.closest('[inert],[aria-hidden="true"]') || element.tabIndex < 0 || element.disabled) continue;
      const regions = [element, ...(element.labels || [])].map((item) => item.getBoundingClientRect());
      if (regions.some((r) => r.width >= 43.95 && r.height >= 43.95)) continue;
      faults.push({ element: describe(element), width: Math.round(regions[0].width), height: Math.round(regions[0].height) });
    }
    return faults;
  }

  /**
   * Every text whose colour misses 4.5:1 (3:1 for large text) against what is behind
   * it, in both themes: what axe measures, also where it gives up (a colour mixed
   * from two tokens, a translucent layer). Disabled controls are exempt, as in WCAG.
   */
  function textContrast() {
    const failures = [];
    const seen = new Set();
    const root = scope();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!element || seen.has(element) || node.textContent.trim() === '') continue;
      seen.add(element);
      if (element.closest('script, style, option, :disabled, [aria-disabled="true"], [aria-hidden="true"]') || !shown(element)) continue;
      const behind = background(element);
      if (!behind) continue;
      const style = getComputedStyle(element);
      const colour = rgba(style.color);
      colour[3] *= opacity(element);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const needed = large ? 3 : 4.5;
      const found = ratio(over(colour, behind), behind);
      if (found < needed - 0.005)
        failures.push({ text: node.textContent.trim().slice(0, 40), in: describe(element), colour: hex(over(colour, behind)), background: hex(behind), ratio: Number(found.toFixed(2)), needed });
    }
    return failures;
  }

  /**
   * Every field, and every button that draws an edge, whose edge (or fill) misses 3:1
   * against what is around it (WCAG 1.4.11): the reader must see where a control is.
   * A checkbox, a radio or a switch is a field when the stylesheet draws it
   * (`appearance: none`); the browser's own is left to the browser.
   */
  function controlEdges() {
    const failures = [];
    const fields = 'input:not([type=hidden]), select, textarea';
    for (const element of scope().querySelectorAll(`${fields}, .keanu-button, .keanu-icon-button`)) {
      // The tint under the pointer (or left by a tap) is feedback, not what tells the control apart.
      if (!shown(element) || element.disabled || element.matches(':hover')) continue;
      const style = getComputedStyle(element);
      if (element.matches('[type=checkbox], [type=radio]') && style.appearance !== 'none') continue;
      const around = background(element.parentElement);
      if (!around) continue;
      const fill = over(rgba(style.backgroundColor), around);
      const edge = rgba(style.borderTopColor);
      const width = parseFloat(style.borderTopWidth);
      const drawn = width > 0 && edge[3] > 0;
      const isField = element.matches(fields);
      const filled = ratio(fill, around) >= 1.05;
      // A button without an edge or a fill of its own is a word or an icon on the page: nothing to measure.
      if (!isField && !drawn && !filled) continue;
      // A list that keeps its arrow (a pager on a phone) is told by the arrow, drawn in its text colour.
      if (element.tagName === 'SELECT' && style.appearance !== 'none' && !drawn && !filled) continue;
      const best = Math.max(drawn ? ratio(over(edge, around), around) : 1, ratio(fill, around));
      if (best < 3 - 0.005)
        failures.push({ control: describe(element), edge: drawn ? hex(over(edge, around)) : null, fill: hex(fill), around: hex(around), ratio: Number(best.toFixed(2)) });
    }
    return failures;
  }

  /**
   * The focus ring of the element that has the focus: drawn, at least 2 px, 3:1
   * against what it is drawn on, and whole (no ancestor that clips its content cuts it).
   */
  function focusRing() {
    const focused = document.activeElement;
    if (!focused || focused === document.body) return { element: null };
    // A control left unseen under its label (a radio under the segment of a segmented control) shows its ring on
    // the label that draws it.
    const element = opacity(focused) === 0 && focused.labels?.length ? focused.labels[0] : focused;
    const style = getComputedStyle(element);
    const width = parseFloat(style.outlineWidth) || 0;
    const offset = parseFloat(style.outlineOffset) || 0;
    const drawn = style.outlineStyle !== 'none' && width >= 2;
    // A ring drawn outside lies on what is around the element; one drawn inside, on the element.
    const behind = background(offset + width > 0 ? element.parentElement ?? element : element);
    const colour = rgba(style.outlineColor);
    const contrast = behind ? ratio(over(colour, behind), behind) : null;
    const box = element.getBoundingClientRect();
    const reach = Math.max(0, offset + width);
    const ring = { top: box.top - reach, bottom: box.bottom + reach, left: box.left - reach, right: box.right + reach };
    let clippedBy = null;
    for (let node = element.parentElement; node && node !== document.documentElement; node = node.parentElement) {
      const clip = getComputedStyle(node);
      if (clip.overflowX === 'visible' && clip.overflowY === 'visible') continue;
      const edge = node.getBoundingClientRect();
      const inner = {
        top: edge.top + node.clientTop,
        left: edge.left + node.clientLeft,
        bottom: edge.top + node.clientTop + node.clientHeight,
        right: edge.left + node.clientLeft + node.clientWidth,
      };
      if (ring.top < inner.top - 0.5 || ring.left < inner.left - 0.5 || ring.bottom > inner.bottom + 0.5 || ring.right > inner.right + 0.5) {
        clippedBy = describe(node);
        break;
      }
    }
    return {
      element: describe(focused),
      ...(element === focused ? {} : { drawnBy: describe(element) }),
      focusVisible: focused.matches(':focus-visible'),
      drawn,
      width,
      colour: hex(colour),
      background: behind ? hex(behind) : null,
      contrast: contrast === null ? null : Number(contrast.toFixed(2)),
      clippedBy,
    };
  }

  /** Every control the keyboard should reach on the screen: shown, enabled, not taken out of the tab order. */
  function tabbable() {
    const selector = 'a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]';
    return [...scope().querySelectorAll(selector)]
      .filter((element) => element.tabIndex >= 0 && !element.disabled && !element.closest('[inert], [aria-hidden="true"]'))
      .filter((element) => element.checkVisibility({ visibilityProperty: true }) && element.getClientRects().length > 0)
      .map(describe);
  }

  /** How far the document scrolls sideways. */
  function sideways() {
    const root = document.documentElement;
    // What reaches past the right edge, leaving out what a region that scrolls sideways holds (a row of tabs).
    const scrolled = (element) => {
      for (let node = element.parentElement; node && node !== document.body; node = node.parentElement)
        if (getComputedStyle(node).overflowX !== 'visible') return true;
      return false;
    };
    const crossing =
      root.scrollWidth > root.clientWidth + 1
        ? [...document.querySelectorAll('body *')]
            .filter((element) => element.getBoundingClientRect().right > root.clientWidth + 1 && !scrolled(element))
            .slice(-8)
            .map(describe)
        : [];
    return { overflow: root.scrollWidth - root.clientWidth, crossing };
  }

  /**
   * The title of every page header shown: whether it keeps at least 8em of its own size, or the whole line of its
   * header where that is narrower. Less, and a title breaks into syllables beside its actions.
   */
  function headings() {
    return [...document.querySelectorAll('.keanu-page-header h1')]
      .filter((heading) => heading.getClientRects().length > 0)
      .map((heading) => {
        const width = heading.getBoundingClientRect().width;
        const line = heading.closest('header').getBoundingClientRect().width;
        const size = parseFloat(getComputedStyle(heading).fontSize);
        return { title: heading.textContent.trim().slice(0, 40), width: Math.round(width), ems: Number((width / size).toFixed(1)), line: Math.round(line), narrow: width < Math.min(8 * size, line) - 1 };
      });
  }

  /** What the reflow passes measure: how far the page scrolls sideways, and the page headers' titles too narrow. */
  function reflowed(factor, root) {
    return { factor, root, ...sideways(), narrowHeadings: headings().filter((heading) => heading.narrow) };
  }

  const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  /**
   * The root text size at `factor` times its own, as a browser's or a phone's text-size setting sets it: everything
   * sized in `rem` grows too. Then what `reflowed` measures, then the page as it was.
   */
  async function rootReflow(factor) {
    const root = document.documentElement;
    const saved = root.style.getPropertyValue('font-size');
    root.style.setProperty('font-size', `${factor * 100}%`);
    await frames();
    const result = reflowed(factor, true);
    if (saved) root.style.setProperty('font-size', saved);
    else root.style.removeProperty('font-size');
    await frames();
    return result;
  }

  /**
   * Text magnified by `factor`: every font size and line height
   * scaled, then how far the document scrolls sideways, then the page as it was.
   */
  async function reflow(factor) {
    const saved = [];
    for (const element of document.querySelectorAll('body, body *')) {
      if (!(element instanceof HTMLElement) || !element.checkVisibility() || ['SCRIPT', 'STYLE'].includes(element.tagName)) continue;
      const style = getComputedStyle(element);
      saved.push([element, element.getAttribute('style'), parseFloat(style.fontSize), parseFloat(style.lineHeight)]);
    }
    for (const [element, , size, leading] of saved) {
      element.style.setProperty('font-size', size * factor + 'px', 'important');
      if (Number.isFinite(leading)) element.style.setProperty('line-height', leading * factor + 'px', 'important');
    }
    await new Promise(requestAnimationFrame);
    const result = reflowed(factor, false);
    // Put back through the CSSOM: a strict Content Security Policy blocks a style attribute written as markup.
    for (const [element, style] of saved) {
      if (style === null) element.removeAttribute('style');
      else element.style.cssText = style;
    }
    return result;
  }

  /**
   * Every element marked for the first viewport (`data-first-view`), whether it is
   * whole and uncovered under the frame of the gallery on a phone, without scrolling.
   */
  function firstView() {
    const top = document.querySelector('.gallery-screens')?.getBoundingClientRect().bottom ?? 0;
    return [...document.querySelectorAll('[data-first-view]')]
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const box = element.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + Math.min(box.height / 2, 20));
        const inView = box.width > 0 && box.height > 0 && box.top >= top - 1 && box.bottom <= innerHeight + 1;
        return {
          kind: element.getAttribute('data-first-view'),
          element: describe(element),
          top: Math.round(box.top),
          bottom: Math.round(box.bottom),
          inView: inView && !!hit && (element.contains(hit) || hit.contains(element)),
        };
      });
  }

  /** Whether a text node is drawn: in a box bigger than the one pixel of a visually hidden text. */
  function drawnText(node) {
    return node.textContent.trim() !== '' && node.parentElement && shown(node.parentElement);
  }

  /**
   * The control that has the focus, if it shows an icon and no words: its name (what assistive technology reads),
   * and the tooltip that shows its name, whether it is drawn whole inside the window.
   */
  function iconOnly() {
    const element = document.activeElement;
    if (!element || element === document.body || !element.querySelector('svg')) return null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (drawnText(node)) return null;
    const labelled = element.getAttribute('aria-labelledby');
    const name = (
      element.getAttribute('aria-label') ||
      (labelled ? labelled.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ') : '') ||
      element.textContent ||
      element.querySelector('[role=img][aria-label]')?.getAttribute('aria-label') ||
      ''
    )
      .replace(/\s+/g, ' ')
      .trim();
    const tip = [...document.querySelectorAll('.keanu-tooltip')].find(shown);
    const box = tip?.getBoundingClientRect();
    return {
      element: describe(element),
      name,
      tooltip: tip ? tip.textContent.replace(/\s+/g, ' ').trim() : null,
      inside: box ? box.left >= 0 && box.top >= 0 && box.right <= document.documentElement.clientWidth && box.bottom <= innerHeight : false,
    };
  }

  window.galleryChecks = { iconOnly, smallTargets, textContrast, controlEdges, focusRing, tabbable, sideways, reflow, rootReflow, headings, firstView, ratio, rgba };
})();
