'use client';
/**
 * A story in steps, one shown at a time: `<Steps label="How it works" items={items} value={step} onValueChange={setStep}>
 * <Scene>…</Scene></Steps>`. The children are the panel of the chosen step. Vertical tabs (APG): the arrows, Home and
 * End choose and move the focus. Without `value` it keeps its own choice, from the first step.
 */
import { type StepItem, stepIndex, stepKey } from '@keanui/ui-core';
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';

export type { StepItem } from '@keanui/ui-core';

export interface StepsProps extends DataAttributes {
  readonly label: string;
  readonly items: readonly StepItem[];
  readonly value?: string | undefined;
  readonly onValueChange?: ((value: string) => void) | undefined;
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

export function Steps({ label, items, value, onValueChange, className, children, ...data }: StepsProps): ReactNode {
  const id = `keanu-steps-${useId().replace(/[^\w-]/g, '')}`;
  const list = useRef<HTMLDivElement>(null);
  const [internal, setInternal] = useState<string>();
  const current = stepIndex(items, value ?? internal);

  function choose(index: number): void {
    const item = items[index];
    if (!item || index === current) return;
    if (value === undefined) setInternal(item.id);
    onValueChange?.(item.id);
  }
  function keydown(event: KeyboardEvent): void {
    const next = stepKey(event, current, items.length);
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
    (list.current?.children[next] as HTMLElement | undefined)?.focus();
  }

  return host(
    'keanu-steps',
    { ...data, className: classes('keanu-steps', className) },
    <div ref={list} className="keanu-steps-list" role="tablist" aria-label={label} aria-orientation="vertical" onKeyDown={keydown}>
      {items.map((item, index) => (
        <button key={item.id} type="button" role="tab" className="keanu-steps-step" id={`${id}-${index}`} aria-controls={`${id}-panel`}
          aria-labelledby={`${id}-${index}-title`} aria-describedby={item.description ? `${id}-${index}-description` : undefined}
          aria-selected={index === current} tabIndex={index === current ? 0 : -1} onClick={() => choose(index)}>
          <span className="keanu-steps-title" id={`${id}-${index}-title`}>{item.title}</span>
          {item.description ? <span className="keanu-steps-description" id={`${id}-${index}-description`}>{item.description}</span> : null}
        </button>
      ))}
    </div>,
    <div className="keanu-steps-panel" role="tabpanel" id={`${id}-panel`} tabIndex={0} aria-labelledby={current < 0 ? undefined : `${id}-${current}-title`}>
      {children}
    </div>,
  );
}
