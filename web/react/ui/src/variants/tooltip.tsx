'use client';
/**
 * The name of an icon-only control, shown under it while a mouse pointer rests on it or the keyboard focuses it
 * (`[keanuTooltip]`; WCAG 1.4.13: it stays while the pointer moves onto it, and Escape dismisses it without moving the
 * focus). A pointer rests 300 ms before it shows, so one passing over the control shows nothing; while a tooltip
 * shows (or a moment after) the next one shows at once, and the keyboard's focus shows it at once. Only a key that
 * moves the focus counts as the keyboard's: a focus a script gives back after Escape or Enter shows nothing. It shows
 * the words the control already has as its name, so it is hidden from assistive technology itself. A tap shows
 * nothing. `text` shows other words; `null` turns it off.
 *
 * The timing is `tooltipGroup` of `@keanui/ui-core` on the provider's clock; Base UI's Tooltip only places the pane
 * (controlled `open`, never its own delays), under the control and above it where there is no room, as the CDK
 * positions of the Angular tooltip do. The tooltip is `keanu-tooltip` in its pane `keanu-tooltip-pane`, neither with an
 * attribute of Base UI on it; the frame Base UI places is around the pane, as the CDK's is around the Angular one.
 */
import { Tooltip as Primitive } from '@base-ui/react/tooltip';
import { TOOLTIP_TIMES } from '@keanui/ui-core';
import { useRender } from '@base-ui/react/use-render';
import { createElement, type CSSProperties, type HTMLAttributes, type ReactElement, type ReactNode, type Ref, type RefCallback, useCallback, useEffect, useRef, useState } from 'react';

import { host } from '../host.ts';
import { useUi } from '../provider/context.ts';

/** How long a tooltip stays after the pointer leaves its control, and how long a mouse pointer rests before it shows. */
const { linger: LINGER, delay: DELAY } = TOOLTIP_TIMES;

/** The CDK positions of the Angular tooltip: centred under the control 4 px away, or above it; 8 px from the window's edge. */
const PLACEMENT = { side: 'bottom', align: 'center', sideOffset: 4, collisionPadding: 8 } as const;

/**
 * The frame the pane floats in, and the pane, as the CDK's overlay lays out the Angular tooltip: a frame placed over
 * the page (`.cdk-overlay-connected-position-bounding-box`: z-index 1000), and in it a pane that takes no place of its
 * own (`.cdk-overlay-pane`: display flex, z-index 1000, and position static, which the CDK's connected position
 * sets). Written as style properties, which a strict Content Security Policy lets in; no stylesheet of the set
 * holds them.
 */
const FRAME = { zIndex: 1000 } as const;
const PANE = { position: 'static', display: 'flex', zIndex: 1000 } as const;

const none = (): void => undefined;

/**
 * The props of a Base UI part without the attributes it adds (`data-open`, `data-side`, a `tabindex`, the positioner's
 * `role=presentation`), which no stylesheet of the set reads and the CDK's pane does not have.
 */
function own(props: HTMLAttributes<HTMLElement>, ...also: string[]): Record<string, unknown> {
  const added = new Set(['tabIndex', ...also]);
  return Object.fromEntries(Object.entries(props).filter(([name]) => !name.startsWith('data-') && !added.has(name)));
}

/** The frame Base UI places (its style and its ref, none of its attributes) around the pane of the set. */
function frame(props: HTMLAttributes<HTMLElement>): ReactElement {
  const { children, style, ...placed } = own(props, 'role', 'className') as { children?: ReactNode; style?: CSSProperties };
  return createElement('div', { ...placed, style: { ...style, ...FRAME } }, createElement('div', { className: 'keanu-tooltip-pane', style: PANE }, children));
}

interface Control {
  update(): void;
  /** The pointer rests on the tooltip itself, to read it. */
  enterTip(): void;
  leaveTip(): void;
}

/**
 * The tooltip of an element: the ref to give the element, and the pane to render beside it. `enabled` turns it off
 * while the element shows its words (a button with its label), and it follows at once.
 */
export function useTooltip(text: string | null | undefined, enabled: boolean): { readonly ref: RefCallback<HTMLElement>; readonly pane: ReactNode } {
  const { tooltips, modality, clock } = useUi();
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [words, setWords] = useState<string | null>(null);
  const settings = useRef({ text, enabled });
  const control = useRef<Control | null>(null);

  // Turned off, or given other words, while it shows: it follows at once.
  useEffect(() => {
    settings.current = { text, enabled };
    control.current?.update();
  }, [text, enabled]);

  useEffect(() => {
    if (!element) return;
    let focused = false;
    let hovered = false;
    let shown = false;
    let cancelTimer = none;
    /** The wait of a resting pointer. */
    let cancelOpening = none;

    /** The words: those given, or the control's name. */
    const wordsOf = (): string =>
      settings.current.text || (element.getAttribute('aria-label') || element.textContent || '').replace(/\s+/g, ' ').trim();

    const update = (): void => {
      const { text: given, enabled: on } = settings.current;
      const current = given === null || !on ? '' : wordsOf();
      if ((focused || hovered) && current) {
        if (!shown) {
          shown = true;
          tooltips.shows(release);
        }
        setWords(current);
      } else if (shown) {
        shown = false;
        setWords(null);
        tooltips.gone(release);
      }
    };
    /** Another tooltip shows: this one leaves the pointer to it, and stays only for the keyboard's focus. */
    const release = (): void => {
      cancelOpening();
      cancelTimer();
      hovered = false;
      update();
    };
    /** The pointer rests on the control. */
    const rest = (): void => {
      hovered = true;
      update();
    };
    /** The keyboard's focus shows it; a click or a tap focuses too, and shows nothing, as does a focus given back. */
    const focus = (): void => {
      focused = modality.get() === 'keyboard' && tooltips.focusMoved();
      update();
    };
    const blur = (): void => {
      focused = false;
      update();
    };
    const enter = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'mouse') return;
      cancelTimer();
      if (hovered) return;
      cancelOpening();
      if (tooltips.warm()) rest();
      else cancelOpening = clock.setTimeout(rest, DELAY);
    };
    const leave = (): void => {
      cancelOpening();
      cancelTimer();
      cancelTimer = clock.setTimeout(() => {
        hovered = false;
        update();
      }, LINGER);
    };
    /** Escape takes it away, wherever the focus is; it comes back on the next focus or pointer. */
    const dismiss = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !shown) return;
      focused = false;
      hovered = false;
      update();
    };

    element.addEventListener('focus', focus);
    element.addEventListener('blur', blur);
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    document.addEventListener('keydown', dismiss);
    control.current = {
      update,
      enterTip() {
        cancelTimer();
        hovered = true;
      },
      leaveTip: leave,
    };
    return () => {
      element.removeEventListener('focus', focus);
      element.removeEventListener('blur', blur);
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      document.removeEventListener('keydown', dismiss);
      cancelTimer();
      cancelOpening();
      control.current = null;
      if (shown) {
        tooltips.gone(release);
        setWords(null);
      }
    };
  }, [element, tooltips, modality, clock]);

  // The pointer may rest on the tooltip itself, to read it.
  const tip = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const enterTip = () => control.current?.enterTip();
    const leaveTip = () => control.current?.leaveTip();
    node.addEventListener('pointerenter', enterTip);
    node.addEventListener('pointerleave', leaveTip);
    return () => {
      node.removeEventListener('pointerenter', enterTip);
      node.removeEventListener('pointerleave', leaveTip);
    };
  }, []);

  const pane =
    words === null || !element ? null : (
      <Primitive.Root open>
        <Primitive.Portal>
          <Primitive.Positioner {...PLACEMENT} anchor={element} render={frame}>
            <Primitive.Popup ref={tip} className="keanu-tooltip" aria-hidden="true" render={(props) => host('keanu-tooltip', own(props))}>
              {words}
            </Primitive.Popup>
          </Primitive.Positioner>
        </Primitive.Portal>
      </Primitive.Root>
    );
  return { ref: setElement, pane };
}

export interface TooltipProps {
  /** The words to show; empty or none for the control's own name, `null` for no tooltip. */
  readonly text?: string | null | undefined;
  /** The control: its element takes the tooltip. */
  readonly children: ReactElement<{ ref?: Ref<HTMLElement> }>;
}

export function Tooltip({ text = '', children }: TooltipProps): ReactNode {
  const { ref, pane } = useTooltip(text, true);
  // The control as it is, with the tooltip's ref beside its own.
  const control = useRender({ render: children, ref });
  return (
    <>
      {control}
      {pane}
    </>
  );
}
