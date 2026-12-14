/**
 * The measures the parity guard takes inside the page, installed in every page of a pair before it loads
 * (`context.addInitScript`) as `window.parityChecks`, beside the guards' own (`window.galleryChecks`). A plain
 * script: it is read as text and run in the browser, never imported.
 *
 * It also listens, from before the page draws, to what the live regions say: the log a key script is compared on.
 */
(() => {
  /** The elements that hold parts without being one: the landmarks of the page, what floats, and the gallery's hooks. */
  const SCOPES = 'header, nav, main, aside, footer, [role=dialog], [role=alertdialog], [role=menu], [data-gallery]';

  /** The names of an element as a part: its host tag, then its part classes in the order of the manifest. */
  function namesOf(element, { classes, hosts }) {
    const host = element.localName.startsWith('keanu-') ? element.localName
      : element.getAttributeNames().map(name => hosts[name]).find(Boolean);
    const names = host ? [`<${host}>`] : [];
    for (const name of classes) if (element.classList.contains(name)) names.push(`.${name}`);
    return names;
  }

  /** How a scope that is no part is called: its hook in the gallery, its role when it floats, or its tag. */
  function scopeOf(element) {
    if (!element.matches(SCOPES)) return null;
    if (element.hasAttribute('data-gallery')) return `[${element.getAttribute('data-gallery')}]`;
    return element.getAttribute('role') ?? element.localName;
  }

  /**
   * Walks the page in its order and names every part: `main > .keanu-pager#1 > .keanu-pager-nav#0`, the parts and
   * scopes that hold it and its place among those of its name inside the nearest. A part missing on one side then
   * moves the names inside what holds it, and no others. `visit(element, keys)` is called for every part, with every
   * name it has; `holder(element, key)` for every part and scope.
   */
  function walk(parts, visit, holder = () => undefined) {
    const within = (parent, path, counts) => {
      for (const element of parent.children) {
        const names = namesOf(element, parts);
        const scope = names.length ? null : scopeOf(element);
        const place = (name) => {
          const index = counts.get(name) ?? 0;
          counts.set(name, index + 1);
          return index;
        };
        if (names.length) {
          const keys = names.map((name) => `${path}${name}#${place(name)}`);
          visit(element, keys);
          holder(element, keys[0]);
          within(element, `${keys[0]} > `, new Map());
        } else if (scope) {
          const index = place(scope);
          const key = `${path}${scope}${index ? `#${index}` : ''}`;
          holder(element, key);
          within(element, `${key} > `, new Map());
        } else {
          within(element, path, counts);
        }
      }
    };
    within(document.body, '', new Map());
  }

  /** Every part of the page: its names, its box in the window and the computed styles of the list. */
  function parts({ classes, hosts, overlay, styles, inset }) {
    const found = [];
    walk({ classes, hosts }, (element, keys) => {
      const box = element.getBoundingClientRect();
      const computed = getComputedStyle(element);
      const floats = overlay.some((name) => element.classList.contains(name));
      const values = {};
      for (const property of floats ? [...styles, ...inset] : styles) values[property] = computed.getPropertyValue(property);
      found.push({ keys, box: { x: box.x, y: box.y, width: box.width, height: box.height }, styles: values });
    });
    return found;
  }

  /** Where the focus is: the part that has it, or the part or scope that holds it and its tag; `body` when nothing has it. */
  function focus(names) {
    const active = document.activeElement;
    if (!active || active === document.body || active === document.documentElement) return { body: true, part: 'body' };
    const keys = new Map();
    walk(names, () => undefined, (element, key) => keys.set(element, key));
    if (keys.has(active)) return { body: false, part: keys.get(active) };
    for (let node = active.parentElement; node; node = node.parentElement) {
      if (keys.has(node)) return { body: false, part: `${keys.get(node)} > ${active.localName}` };
    }
    return { body: false, part: active.localName };
  }

  /** What floats over the page: tooltips, menus, dialogs and sheets, by class or role, in the order of the page. */
  function open() {
    return [...document.querySelectorAll('.keanu-tooltip, .keanu-sheet, [role=menu], [role=dialog], [role=alertdialog]')].map((element) =>
      element.getAttribute('role') ?? (element.classList.contains('keanu-tooltip') ? '.keanu-tooltip' : '.keanu-sheet'),
    );
  }

  const LIVE = '[aria-live], [role=status], [role=alert], [role=log]';
  /** How a live region speaks: `assertive` interrupts, `polite` waits, `off` is silent. */
  function manner(region) {
    return region.getAttribute('aria-live') ?? (region.getAttribute('role') === 'alert' ? 'assertive' : 'polite');
  }

  const log = [];
  const last = new WeakMap();
  /** Logs changed words, with whether the region was exposed at the time. */
  function listen() {
    for (const region of document.querySelectorAll(LIVE)) {
      const words = region.textContent.replace(/\s+/g, ' ').trim();
      if (words === (last.get(region) ?? '')) continue;
      last.set(region, words);
      const mode = manner(region);
      if (words && mode !== 'off') log.push({ manner: mode, words, exposed: !region.closest('[inert], [aria-hidden="true"]') });
    }
  }
  let changed = 0;
  new window.MutationObserver(() => {
    changed = window.performance.now();
    listen();
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });

  /** What the live regions said since the last call. */
  function said() {
    listen();
    return log.splice(0);
  }

  /**
   * Waits until the page has drawn what a key changed: two frames, then no change to the document for `still`
   * milliseconds (a countdown changes every second, so this ends), `most` at the latest.
   */
  async function quiet(still = 100, most = 3000) {
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    await frame();
    await frame();
    const start = window.performance.now();
    while (window.performance.now() - Math.max(changed, start) < still && window.performance.now() - start < most) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, 20));
    }
  }

  window.parityChecks = { parts, focus, open, said, quiet };
})();
