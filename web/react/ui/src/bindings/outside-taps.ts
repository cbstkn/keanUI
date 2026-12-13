/**
 * iOS sends no click for a tap on an element without a pointer cursor, so a tap outside an open overlay (a menu, a
 * sheet) would not reach it: while one is open the body takes a pointer cursor there, as the CDK's outside-click
 * dispatcher does for every overlay it watches. Elsewhere nothing changes.
 */
const IOS = /iPad|iPhone|iPod/;

let open = 0;
let before: string | null = null;

/** An overlay opens; returns the way to say it closed. The cursor goes back once the last one has. */
export function watchOutsideTaps(): () => void {
  if (typeof navigator === 'undefined' || !IOS.test(navigator.userAgent) || 'MSStream' in window) return () => undefined;
  if (open++ === 0) {
    before = document.body.style.cursor;
    document.body.style.cursor = 'pointer';
  }
  let closed = false;
  return () => {
    if (closed) return;
    closed = true;
    if (--open > 0) return;
    document.body.style.cursor = before ?? '';
    before = null;
  };
}
