'use client';
/**
 * A disclosure that only a phone folds (`details[keanuPhoneFold]`): filters, an explanation, a history that would push
 * the story of a screen out of the first phone view. Under 600 px it starts closed; on a wider screen it is open, and
 * it opens when the screen widens (a phone turned on its side). Resizing never closes it. A workspace menu also
 * closes on navigation or Escape on a phone.
 */
import { useRender } from '@base-ui/react/use-render';
import { type DetailsHTMLAttributes, type ReactNode, type Ref, useEffect, useRef } from 'react';

import type { RenderProp } from '../host.ts';
import { usePhone } from '../bindings/media.ts';

export interface PhoneFoldProps extends DetailsHTMLAttributes<HTMLDetailsElement> {
  readonly render?: RenderProp | undefined;
  readonly ref?: Ref<HTMLDetailsElement> | undefined;
}

export function PhoneFold({ render, ref, ...rest }: PhoneFoldProps): ReactNode {
  const phone = usePhone();
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const node = details.current;
    if (!node) return;
    if (!phone) node.open = true;
    if (!phone || !node.classList.contains('keanu-workspace-menu')) return;
    function dismiss(event: KeyboardEvent): void {
      if (!node?.open || event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      node.open = false;
      node.querySelector('summary')?.focus();
    }
    function navigate(event: MouseEvent): void {
      if (!node || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('.keanu-sidebar-item')) node.open = false;
    }
    node.addEventListener('keydown', dismiss);
    node.addEventListener('click', navigate);
    return () => {
      node.removeEventListener('keydown', dismiss);
      node.removeEventListener('click', navigate);
    };
  }, [phone]);
  return useRender({ defaultTagName: 'details', render, ref: ref ? [ref, details] : details, props: rest });
}
