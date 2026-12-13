'use client';
/**
 * A button that copies a value and says whether it worked. Where nothing can copy it (no clipboard, no permission)
 * it shows the whole value in a field, selected and focused, so the reader can copy it by hand. `compact` makes it
 * an icon button, named by its label in a tooltip on hover and focus, its result said to assistive technology only.
 * A copy that worked is shown for `resetAfter` milliseconds (2000), then the button is as before, ready for the next;
 * the value offered to copy by hand stays.
 */
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';
import { useTooltip } from '../variants/tooltip.tsx';
import { legacyCopy } from './clipboard.ts';

export interface CopyFeedbackProps extends DataAttributes {
  readonly value: string;
  /** The words of the button; the name of the icon button when compact. */
  readonly label: string;
  readonly copiedMessage: string;
  readonly manualMessage: string;
  /** The name of the field that offers the value to copy by hand; "Full text" without it. */
  readonly fieldLabel?: string | undefined;
  readonly compact?: boolean | undefined;
  /** How long a copy that worked is shown, in milliseconds; 0 keeps it until the next copy or a new value. */
  readonly resetAfter?: number | undefined;
}

type Result = 'copied' | 'manual';

export function CopyFeedback({ value, label, copiedMessage, manualMessage, fieldLabel = '', compact = false, resetAfter = 2000, ...data }: CopyFeedbackProps): ReactNode {
  const t = useText();
  const { clock } = useUi();
  // The result of the last copy; a new value forgets it.
  const [last, setLast] = useState<{ readonly value: string; readonly result: Result | null }>({ value, result: null });
  if (last.value !== value) setLast({ value, result: null });
  const result = last.value === value ? last.result : null;
  const { ref: tooltipRef, pane: tooltipPane } = useTooltip('', compact);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<() => void>(() => undefined);
  /** The value on screen now, for a copy that finishes after it changed. */
  const current = useRef(value);

  useEffect(() => {
    current.current = value;
  }, [value]);
  useEffect(() => () => timer.current(), []);
  // The field that offers the value takes the focus as it appears.
  const manual = result === 'manual';
  useEffect(() => {
    if (manual) field.current?.focus();
  }, [manual]);

  const copy = async (): Promise<void> => {
    timer.current();
    const copying = value;
    let copied: boolean;
    try {
      await navigator.clipboard.writeText(copying);
      copied = true;
    } catch {
      if (current.current !== copying) return;
      copied = legacyCopy(copying);
    }
    if (current.current !== copying) return;
    setLast({ value: copying, result: copied ? 'copied' : 'manual' });
    // The check and the words go; emptied, the status says nothing more.
    if (copied && resetAfter > 0) timer.current = clock.setTimeout(() => setLast({ value: copying, result: null }), resetAfter);
  };

  return (
    <>
      {host(
        'keanu-copy-feedback',
        { ...data, className: classes('keanu-copy-feedback', compact && 'keanu-compact') },
        compact ? (
          <button type="button" ref={tooltipRef} className="keanu-icon-button" aria-label={label} onClick={() => void copy()}>
            <Icon name={result === 'copied' ? 'check' : 'copy'} />
          </button>
        ) : (
          <button type="button" className="keanu-link-button" onClick={() => void copy()}>
            {label}
          </button>
        ),
        <span role="status" aria-live="polite" className={classes('keanu-copy-result', compact && 'keanu-visually-hidden')}>
          {result === 'copied' ? copiedMessage : null}
          {result === 'manual' ? manualMessage : null}
        </span>,
        result === 'manual' ? (
          <label className="keanu-copy-feedback-field">
            {compact ? manualMessage : fieldLabel ? fieldLabel : <span>{t('keanu.copy.field')}</span>}
            <input ref={field} className="keanu-copy-feedback-input" readOnly dir="ltr" value={value} onFocus={(event) => event.currentTarget.select()} />
          </label>
        ) : null,
      )}
      {tooltipPane}
    </>
  );
}
