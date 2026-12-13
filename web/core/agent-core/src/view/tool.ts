// What a tool card shows: the arguments a call sent and the result it got, as text (they are the model's and the
// tool's, untrusted: never markup, never markdown), cut at a length a page can hold; and the tone of the chip that
// says the state of the call in words. Framework-free, so that the other adapter can share it.
import type { ToolState } from '../thread.ts';
import type { ContentPart, Json } from '../wire.ts';

/** How many characters of arguments or of a result a card shows before "Show all". */
export const TOOL_TEXT_LIMIT = 4000;

/**
 * A value as indented JSON, or `fallback` when there is none (arguments that did not parse are shown as they came),
 * cut at `maxChars` without splitting a character in two.
 */
export function prettyJson(value: Json | undefined, fallback: string, maxChars: number = TOOL_TEXT_LIMIT): { readonly text: string; readonly truncated: boolean } {
  const text = value === undefined ? fallback : JSON.stringify(value, null, 2);
  if (text.length <= maxChars) return { text, truncated: false };
  const high = text.charCodeAt(maxChars - 1);
  const cut = high >= 0xd800 && high <= 0xdbff ? maxChars - 1 : maxChars;
  return { text: text.slice(0, cut), truncated: true };
}

/** A result as text: JSON (an object or a list) indented, other words as they are, the parts of a list one per line. */
export function resultText(result: string | readonly ContentPart[] | undefined): string | undefined {
  if (result === undefined) return undefined;
  if (typeof result !== 'string') return result.map((part) => (part.type === 'text' ? part.text : `[${part.type}]`)).join('\n');
  const trimmed = result.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return result;
  try {
    return JSON.stringify(JSON.parse(trimmed) as Json, null, 2);
  } catch {
    return result;
  }
}

export type ToolTone = 'neutral' | 'info' | 'positive' | 'attention' | 'critical';

const TONES: Readonly<Record<ToolState, ToolTone>> = {
  preparing: 'neutral',
  'awaiting-approval': 'attention',
  running: 'info',
  done: 'positive',
  failed: 'critical',
  // Refused by the person or by the guard: not a fault of the tool.
  denied: 'attention',
  cancelled: 'neutral',
};

/** The tone of the chip of a call: a state this version does not know is neutral. */
export function toolTone(state: ToolState): ToolTone {
  return Object.hasOwn(TONES, state) ? TONES[state] : 'neutral';
}
