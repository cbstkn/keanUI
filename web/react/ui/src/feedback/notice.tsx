'use client';
/**
 * A message at its severity, said to assistive technology when it appears: politely, or at once for an error. In a
 * page where `Messages` is placed, the live regions of the messages say it (they are in the page before it, so it is
 * said); elsewhere, and in a dialog, it is a live region of its own. What goes with it (a way to retry, to undo) goes
 * inside the element; a failure shows its support code. In its page, a notice stays quiet about a failure a floating
 * message has said, and shows only its actions while one says it.
 *
 * Variants: a `heading` leads the message in bold (a notice has none by default); `icons="none"` leaves out the icon
 * of the tone (a notice keeps its words, so `only` draws the icon before them); `density` for its padding.
 */
import { type IconName, iconPath } from '@keanui/design';
import type { Density, Icons } from '@keanui/ui-core';
import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from 'react';

import { useStore } from '../bindings/store.ts';
import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useChosenDensity, useChosenIcons } from '../provider/options.ts';
import { useText } from '../provider/texts.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';
import { useTooltip } from '../variants/tooltip.tsx';
import { SupportCode } from './support-code.tsx';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error' | 'neutral';
/** `inline` and `banner` belong to a page and stay with it; `toast` floats over it (`Messages`). */
export type NoticeSurface = 'inline' | 'banner' | 'toast';

/** What hides the messages of the application from assistive technology while it is open, and speaks for itself. */
const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"]';

const ICONS: Record<NoticeTone, IconName> = {
  info: 'info',
  success: 'check-circle',
  warning: 'warning',
  error: 'error',
  neutral: 'notifications',
};

export interface NoticeProps extends DataAttributes {
  readonly message: string;
  readonly tone?: NoticeTone | undefined;
  readonly surface?: NoticeSurface | undefined;
  /** Whether the notice is said to assistive technology when it appears. */
  readonly announce?: boolean | undefined;
  /** An id for the message, for a field or a region that it describes. */
  readonly messageId?: string | undefined;
  /** The support code of a failure. */
  readonly code?: string | null | undefined;
  readonly dismissible?: boolean | undefined;
  /** A title in bold before the message, said with it. */
  readonly heading?: string | undefined;
  /** `none` leaves out the icon of the tone. */
  readonly icons?: Icons | undefined;
  readonly density?: Density | '' | undefined;
  /** The close button was pressed. */
  readonly onDismissed?: (() => void) | undefined;
  /** What goes with the message: a way to retry, to undo. */
  readonly children?: ReactNode;
  /** The `keanu-notice` element. */
  readonly ref?: Ref<HTMLElement> | undefined;
}

/** Where the notice stands in its page, read from the element once it is there. */
interface Place {
  readonly dialog: boolean;
  readonly messages: boolean;
}

export function Notice({
  message,
  tone = 'info',
  surface = 'inline',
  announce = true,
  messageId,
  code,
  dismissible = false,
  heading = '',
  icons,
  density,
  onDismissed,
  children,
  ref,
  ...data
}: NoticeProps): ReactNode {
  const { feedback, voice } = useUi();
  const t = useText();
  const speakers = useStore(voice.speakers);
  const shownIcons = useChosenIcons(icons, 'leading');
  const value = useChosenDensity(density);
  const { ref: closeRef, pane: closePane } = useTooltip('', true);
  // In a dialog it covers the messages of the application and speaks for itself; among the messages it is one of them.
  const [place, setPlace] = useState<Place>({ dialog: false, messages: false });
  const [element, setElement] = useState<HTMLElement | null>(null);
  useImperativeHandle(ref, () => element as HTMLElement, [element]);
  const measure = (element: HTMLElement | null): void => {
    setElement(element);
    if (!element) return;
    const next = { dialog: !!element.closest(DIALOG), messages: !!element.closest('keanu-messages') };
    setPlace((now) => (now.dialog === next.dialog && now.messages === next.messages ? now : next));
  };

  const inPage = surface === 'inline' && !place.dialog;
  /** The live regions of the messages say it: in a page where they are placed, not among them. */
  const voiced = speakers > 0 && !place.dialog && !place.messages;
  // While a floating message says the same failure, its place shows only what can be done about it.
  const reported = () => inPage && feedback.reported(code, message);
  const repeated = useSyncExternalStore(feedback.subscribe, reported, reported);
  // Said, unless a floating message has said the failure already: its place speaking up later would interrupt.
  const spoken = () => inPage && feedback.announced(code);
  const alreadySaid = useSyncExternalStore(feedback.subscribe, spoken, spoken);
  const live = announce && !alreadySaid;
  const own = live && !voiced;
  const urgent = tone === 'error';

  // Said by the regions of the messages when it appears, and again when its words change.
  const said = useRef('');
  const words = [heading, message].filter(Boolean).join(' ');
  useEffect(() => {
    if (!live || repeated || !voiced || words === said.current) return;
    said.current = words;
    voice.say(words, urgent);
  }, [live, repeated, voiced, words, urgent, voice]);

  return (
    <>
      {host(
        'keanu-notice',
        { ...data, ref: measure, className: 'keanu-notice', 'data-tone': tone, 'data-surface': surface, ...densityProps(value) },
        <DensityRegion value={value}>
          {!repeated && shownIcons !== 'none' ? (
            <svg className="keanu-icon keanu-notice-icon" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false">
              <path d={iconPath(ICONS[tone])} />
            </svg>
          ) : null}
          <div className="keanu-notice-body">
            {!repeated ? (
              <>
                <span
                  className="keanu-notice-message"
                  id={messageId || undefined}
                  role={own ? (urgent ? 'alert' : 'status') : undefined}
                  aria-live={own ? (urgent ? 'assertive' : 'polite') : undefined}
                  aria-atomic={own ? true : undefined}
                >
                  {heading ? (
                    <>
                      <strong className="keanu-notice-heading">{heading}</strong>{' '}
                    </>
                  ) : null}
                  {message}
                </span>
                {code ? <SupportCode code={code} /> : null}
              </>
            ) : null}
            <div className="keanu-notice-actions">{children}</div>
          </div>
          {dismissible ? (
            <button type="button" ref={closeRef} className="keanu-icon-button keanu-notice-close" aria-label={t('keanu.notice.close')} onClick={() => onDismissed?.()}>
              <Icon name="close" />
            </button>
          ) : null}
        </DensityRegion>,
      )}
      {closePane}
    </>
  );
}
