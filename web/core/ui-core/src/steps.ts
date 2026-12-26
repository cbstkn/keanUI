/** The steps of a story, of which one is shown at a time: which is chosen, and where a key moves the choice. */
export interface StepItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
}

/** The position of the chosen step: the one named, or the first while the name is missing or gone. */
export function stepIndex(items: readonly { readonly id: string }[], value: string | undefined): number {
  return Math.max(items.length ? 0 : -1, items.findIndex((item) => item.id === value));
}

/** The keys of vertical tabs (APG): the arrows go round, Home and End to the ends. Shortcuts belong to the browser. */
export function stepKey(
  event: { key: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  index: number,
  count: number,
): number | undefined {
  if (!count || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return undefined;
  switch (event.key) {
    case 'ArrowDown': return (index + 1) % count;
    case 'ArrowUp': return (index - 1 + count) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return undefined;
  }
}
