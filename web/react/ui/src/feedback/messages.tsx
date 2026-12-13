'use client';
/**
 * The messages of the application, floating over the page (`keanu-messages`): the question it asks, the failures it
 * reports, the outcome of an operation and, unless the application watches it itself, a lost connection. They never
 * move the layout and go away by themselves, each on its own time; a warning with a countdown stays until the
 * countdown ends. The time stops while the pointer or the focus is on a message, and while the application says so
 * (`paused`). The close button or Escape dismisses what is on screen; Escape answers an open question with its second
 * answer. Place it once, near the top of the application.
 *
 * On a phone two messages are open at most; the others wait behind a button that says how many. A message leaves with
 * a short movement (none with reduced motion). Closed from the keyboard, it gives the focus to the next message, or
 * back to where it was before the messages.
 *
 * Everything is said by two live regions that are in the page from the start: an error at once, the rest politely,
 * each once and only while nothing (a modal sheet) hides the page from assistive technology. They say what a notice
 * of the page asks too (the provider's voice). A failure said here is recorded as said (`markAnnounced`).
 *
 * Variants: `width` for the column of the messages; `density` for the messages and their buttons. The timers, the
 * order, the fold and the words are `@keanui/ui-core`'s.
 */
import {
  currentOutcome,
  currentQuestion,
  type Density,
  type FeedbackIncident,
  type FeedbackOutcome,
  foldedMessages,
  incidentTone,
  messageOrder,
  messageTimers,
  nextWords,
  shownIncidents,
  timedMessages,
  waitsForCountdown,
  type Width,
} from '@keanui/ui-core';
import { type FocusEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { usePhone } from '../bindings/media.ts';
import { useStore } from '../bindings/store.ts';
import { type DataAttributes, host } from '../host.ts';
import { useUi } from '../provider/context.ts';
import { useChosenDensity } from '../provider/options.ts';
import { useText } from '../provider/texts.ts';
import { DensityRegion } from '../variants/density.tsx';
import { densityProps } from '../variants/sizes.ts';
import { Countdown } from './countdown.tsx';
import { Leaving, useLeaving } from './leaving.tsx';
import { Notice } from './notice.tsx';
import { Question } from './question.tsx';

export interface MessagesProps extends DataAttributes {
  /** Stops the time of every message, as while the application asks the reader to sign in again. */
  readonly paused?: boolean | undefined;
  /** Says when the connection drops; turn it off where the application says it itself. */
  readonly connection?: boolean | undefined;
  /** The width of the column of the messages; the application's, or `regular`, without it. */
  readonly width?: Width | undefined;
  readonly density?: Density | '' | undefined;
}

/** What takes Escape for itself while it is open: a dialog, a menu; not a tooltip, which Escape hides too. */
const MODAL = '.keanu-sheet, [role="menu"], dialog[open], [aria-modal="true"]';

/** A message on screen: the lost connection, a failure or the outcome, each drawn as a notice. */
type Item =
  | { readonly kind: 'offline'; readonly key: object }
  | {
      readonly kind: 'incident';
      readonly key: object;
      readonly incident: FeedbackIncident;
    }
  | {
      readonly kind: 'outcome';
      readonly key: object;
      readonly outcome: FeedbackOutcome;
    };

const ids = new WeakMap<object, string>();
let counted = 0;
function idOf(key: object): string {
  let id = ids.get(key);
  if (!id) ids.set(key, (id = `message-${++counted}`));
  return id;
}

export function Messages({ paused = false, connection = true, width, density, ...data }: MessagesProps): ReactNode {
  const ui = useUi();
  const { feedback, voice, options, messageTimes, clock, modality } = ui;
  const t = useText();
  const value = useChosenDensity(density);
  const shownWidth = width ?? options.width ?? 'regular';
  const state = useStore(feedback);
  const question = currentQuestion(state);
  const outcome = currentOutcome(state);
  const reports = state.reports;
  const incidents = useMemo(() => shownIncidents({ reports }), [reports]);
  const phone = usePhone();
  const waiting = useStore(voice.waiting);

  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  /** The notice of a dropped connection, a new one each time it drops: it goes like any other message. */
  const [offlineNotice, setOfflineNotice] = useState<object | null>(null);
  /** Whether the reader opened what a phone folds; until the messages are gone. */
  const [unfolded, setUnfolded] = useState(false);
  /** Counts the changes of `aria-hidden` above the messages: a modal sheet hides the page, and them with it. */
  const [covers, setCovers] = useState(0);
  const [hostElement, setHostElement] = useState<HTMLElement | null>(null);
  /** The two live regions, whose words the messages write themselves once React has drawn them empty. */
  const politeRegion = useRef<HTMLDivElement>(null);
  const urgentRegion = useRef<HTMLDivElement>(null);
  const region = useRef<HTMLElement>(null);
  /** Where the focus was before it came to the messages: it goes back there when they are gone. */
  const returnTo = useRef<HTMLElement | null>(null);
  /** The messages already said, and the failures first shown while a sheet hid the page. */
  const heard = useRef(new WeakSet<object>());
  const unheard = useRef(new WeakSet<object>());
  const [timers] = useState(() => messageTimers(clock));
  /** A focus to keep once the page is drawn again. */
  const pendingFocus = useRef<(() => void) | null>(null);

  const offline = connection && !!offlineNotice;
  const shown = offline || incidents.length > 0 || !!outcome || !!question;
  const all = messageOrder({
    question,
    offline: offline ? offlineNotice : null,
    incidents,
    outcome,
  });
  const folded = foldedMessages(all, phone, unfolded);

  if (!shown && (hover || focused || unfolded)) {
    setHover(false);
    setFocused(false);
    setUnfolded(false);
  }

  // The items drawn as notices, in their order: the lost connection, the failures, the outcome; less the folded ones.
  const items: Item[] = [];
  if (offline && offlineNotice && !folded.includes(offlineNotice)) items.push({ kind: 'offline', key: offlineNotice });
  for (const incident of incidents) if (!folded.includes(incident)) items.push({ kind: 'incident', key: incident, incident });
  if (outcome && !folded.includes(outcome)) items.push({ kind: 'outcome', key: outcome, outcome });
  const notices = useLeaving(items, (item) => idOf(item.key));
  const regions = useLeaving(shown ? ['region'] : [], (key) => key);

  // A modal sheet marks what is behind it as hidden: the root of the application, and this host inside it.
  useEffect(() => {
    const element = hostElement;
    if (!element) return;
    const hides = new MutationObserver(() => setCovers((count) => count + 1));
    for (let node = element.parentElement; node; node = node.parentElement)
      hides.observe(node, {
        attributes: true,
        attributeFilter: ['aria-hidden'],
      });
    return () => hides.disconnect();
  }, [hostElement]);

  // The connection: a notice when it drops, gone (with the network failures) when it is back.
  useEffect(() => {
    const view = window;
    const dropped = (): void => setOfflineNotice({});
    const back = (): void => {
      setOfflineNotice(null);
      feedback.dismissKind('network');
    };
    view.addEventListener('offline', dropped);
    view.addEventListener('online', back);
    if (view.navigator.onLine === false) dropped();
    return () => {
      view.removeEventListener('offline', dropped);
      view.removeEventListener('online', back);
    };
  }, [feedback]);

  // Its live regions speak for the notices of the page while it is placed.
  useEffect(() => voice.place(), [voice]);
  useEffect(() => () => timers.dispose(), [timers]);

  // Whoever stops on a message finds the whole time of each one again afterwards.
  const timed = timedMessages({ offline: offline ? offlineNotice : null, incidents, outcome, folded }, messageTimes, {
    offline: () => setOfflineNotice(null),
    incident: (item) => feedback.dismiss(item),
    outcome: (item) => feedback.dismissOutcome(item),
  });
  useEffect(() => {
    // A message removed while it held the focus fires no focusout in some engines: ask the document where it is.
    const holds = focused && !!region.current?.contains(document.activeElement);
    timers.update(timed, hover || holds || paused);
  });

  // Each message is said once, when it arrives, folded or not; nothing while a sheet hides the page.
  useEffect(() => {
    const notice = offline ? offlineNotice : null;
    const hidden = !!hostElement?.closest('[aria-hidden="true"]');
    if (hidden) {
      for (const item of incidents) if (!heard.current.has(item)) unheard.current.add(item);
      return;
    }
    const politeWords: string[] = [];
    const urgentWords: string[] = [];
    const add = (key: object, text: string, now = false): void => {
      if (heard.current.has(key)) return;
      heard.current.add(key);
      (now ? urgentWords : politeWords).push(text);
    };
    if (question) add(question, question.message);
    if (notice) add(notice, t('keanu.messages.offline'));
    for (const item of incidents) {
      if (unheard.current.has(item)) continue;
      add(item, item.message, incidentTone(item) === 'error');
      feedback.markAnnounced(item.code);
    }
    if (outcome) add(outcome, outcome.message);
    for (const spoken of voice.take()) (spoken.urgent ? urgentWords : politeWords).push(spoken.text);
    for (const [region, words] of [
      [politeRegion.current, politeWords],
      [urgentRegion.current, urgentWords],
    ] as const) {
      const text = region ? nextWords(region.textContent ?? '', words) : null;
      if (region && text !== null) region.textContent = text;
    }
  }, [hostElement, covers, question, offline, offlineNotice, incidents, outcome, waiting, voice, feedback, t]);

  // A focus kept for after the drawing, once what leaves is marked as leaving.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = null;
    queueMicrotask(pending);
  });

  /**
   * Keeps the keyboard's focus when what holds it leaves (a message closed, undone or answered, the folded ones
   * opened): on the message that takes its place, or the one before, else back where it was before the messages.
   * Called before the page is drawn again, while the control that has the focus is still there. A pointer leaves the
   * focus alone, so that the time of the others runs again.
   */
  const keepFocus = (): void => {
    const element = region.current;
    const active = document.activeElement;
    if (!element || !(active instanceof HTMLElement) || !element.contains(active)) return;
    if (modality.get() !== 'keyboard') return;
    const own = active.closest('keanu-notice');
    const place = [...element.querySelectorAll('keanu-notice')].filter(
      (notice) => notice !== own && notice.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).length;
    const back = returnTo.current;
    pendingFocus.current = () => refocus(active, place, back);
  };

  const refocus = (active: HTMLElement, place: number, back: HTMLElement | null): void => {
    const gone = (element: Element): boolean => !element.isConnected || !!element.closest('.keanu-notice-leaving, .keanu-messages-leaving');
    const focus = document.activeElement;
    // The reader has gone somewhere else, or the control stayed (another message took the place of its own).
    if (focus && focus !== document.body && focus !== active) return;
    if (focus === active && !gone(active)) return;
    const left = [...(region.current?.querySelectorAll<HTMLElement>('keanu-notice') ?? [])].filter((notice) => !gone(notice));
    const next = left[place] ?? left[place - 1];
    const control = next?.querySelector<HTMLElement>('.keanu-notice-close') ?? next?.querySelector<HTMLElement>('button');
    (control ?? (back?.isConnected ? back : null))?.focus();
  };

  // Escape closes what floats, so nothing it covers stays hidden from the keyboard (WCAG 2.4.11). A dialog or a menu
  // that is open takes the key for itself, and so does the application while it pauses the messages.
  useEffect(() => {
    const keydown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || !shown || event.defaultPrevented || paused) return;
      if (document.querySelector(MODAL)) return;
      keepFocus();
      setOfflineNotice(null);
      feedback.postpone();
      for (const item of incidents) feedback.dismiss(item);
      if (outcome) feedback.dismissOutcome(outcome);
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  });

  const expire = (item: FeedbackIncident): void => {
    if (waitsForCountdown(item) && item.deadline !== null && item.deadline <= clock.now()) feedback.dismiss(item);
  };

  const entered = (event: FocusEvent<HTMLElement>): void => {
    setFocused(true);
    const from = event.relatedTarget;
    if (from instanceof HTMLElement && !region.current?.contains(from)) returnTo.current = from;
  };

  const notice = (item: Item, leaving: boolean, ref: (element: Element | null) => void): ReactNode => {
    const common = {
      ref,
      surface: 'toast',
      announce: false,
      dismissible: true,
    } as const;
    if (item.kind === 'offline') {
      return (
        <Notice
          {...common}
          tone="warning"
          message={t('keanu.messages.offline')}
          onDismissed={() => {
            if (leaving) return;
            keepFocus();
            setOfflineNotice(null);
          }}
        />
      );
    }
    if (item.kind === 'incident') {
      const { incident } = item;
      return (
        <Notice
          {...common}
          tone={incidentTone(incident)}
          message={incident.message}
          code={incident.code}
          onDismissed={() => {
            if (leaving) return;
            keepFocus();
            feedback.dismiss(incident);
          }}
        >
          {incident.deadline ? <Countdown deadline={incident.deadline} onElapsed={() => expire(incident)} /> : null}
        </Notice>
      );
    }
    const { outcome: shownOutcome } = item;
    return (
      <Notice
        {...common}
        tone="success"
        message={shownOutcome.message}
        onDismissed={() => {
          if (leaving) return;
          keepFocus();
          feedback.dismissOutcome(shownOutcome);
        }}
      >
        {shownOutcome.undo ? (
          <button
            type="button"
            className="keanu-button"
            onClick={() => {
              if (leaving) return;
              keepFocus();
              feedback.undo(shownOutcome);
            }}
          >
            {t('keanu.messages.undo')}
          </button>
        ) : null}
      </Notice>
    );
  };

  // While the region leaves, it keeps the notices that leave with it.
  const list = (
    <div className="keanu-messages-list">
      <Question announce={false} onAnswered={keepFocus} />
      {notices.shown.map(({ item, key, leaving }) => (
        <Leaving key={key} leaving={leaving} name="keanu-notice-leaving" onLeft={() => notices.left(key)}>
          {(ref) => notice(item, leaving, ref)}
        </Leaving>
      ))}
      {folded.length ? (
        <button
          type="button"
          className="keanu-button keanu-messages-more"
          onClick={() => {
            keepFocus();
            setUnfolded(true);
          }}
        >
          {t('keanu.messages.more', { COUNT: folded.length })}
        </button>
      ) : null}
    </div>
  );

  return host(
    'keanu-messages',
    {
      ...data,
      ref: setHostElement,
      className: 'keanu-messages-host',
      'data-width': shownWidth,
      ...densityProps(value),
    },
    <DensityRegion value={value}>
      <div ref={politeRegion} className="keanu-visually-hidden" role="status" aria-live="polite" aria-atomic="true" />
      <div ref={urgentRegion} className="keanu-visually-hidden" role="alert" aria-live="assertive" aria-atomic="true" />
      {regions.shown.map(({ key, leaving }) => (
        <Leaving key={key} leaving={leaving} name="keanu-messages-leaving" onLeft={() => regions.left(key)}>
          {(ref) => (
            <aside
              ref={(element) => {
                region.current = element;
                ref(element);
              }}
              className="keanu-messages"
              aria-label={t('keanu.messages.region')}
              onPointerEnter={() => setHover(true)}
              onPointerLeave={() => setHover(false)}
              onFocus={entered}
              onBlur={() => setFocused(false)}
            >
              {list}
            </aside>
          )}
        </Leaving>
      ))}
    </DensityRegion>,
  );
}
