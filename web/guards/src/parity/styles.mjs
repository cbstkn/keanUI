/**
 * The computed styles the parity guard compares on every paired part: a fixed list, so that the two frameworks are
 * held to the same look by what the browser resolved and not by a picture. Longhands only, since a computed
 * shorthand is spelled differently from one engine to the next.
 */
const SIDES = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];

export const PARITY_STYLES = [
  ...['display', 'position', 'box-sizing', 'color', 'background-color', 'background-image'],
  ...SIDES.flatMap((side) => ['width', 'style', 'color'].map((what) => `border-${side}-${what}`)),
  ...CORNERS.map((corner) => `border-${corner}-radius`),
  'box-shadow',
  ...['width', 'style', 'color', 'offset'].map((what) => `outline-${what}`),
  ...['opacity', 'visibility'],
  ...['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing'],
  ...['text-align', 'text-transform', 'text-decoration-line', 'white-space'],
  ...SIDES.map((side) => `padding-${side}`),
  ...SIDES.map((side) => `margin-${side}`),
  ...['gap', 'row-gap', 'column-gap', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'grid-template-columns'],
  ...['overflow-x', 'overflow-y', 'z-index', 'cursor'],
];

/** Where a floating part is placed: compared on the parts of an overlay only, since elsewhere the layout decides. */
export const INSET_STYLES = SIDES;

/**
 * The classes of an overlay's frame, which no component of the manifest owns: the pane of a dialog or a sheet, the
 * element inside it that is the dialog, the scrim behind it, and the pane of a tooltip.
 */
export const OVERLAY_PARTS = ['keanu-sheet', 'keanu-sheet-container', 'keanu-backdrop', 'keanu-tooltip-pane'];
