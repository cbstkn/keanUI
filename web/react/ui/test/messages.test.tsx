// The floating messages and the question, ported from web/angular/ui/src/feedback/{messages,question}.spec.ts.
import { act, fireEvent } from '@testing-library/react';
import { type Feedback, type FeedbackIncident, manualClock, type ManualClock } from '@keanui/ui-core';
import { useEffect } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type MessageTimes, Messages, type MessagesProps, Question, UiProvider, useFeedback, type Width } from '../src/index.ts';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

let feedback!: Feedback;
const keep = (given: Feedback) => (feedback = given);
/** Hands the test the feedback store of the tree. */
function Grab() {
  const given = useFeedback();
  useEffect(() => void keep(given), [given]);
  return null;
}

/** The floating messages of a page, with a clock the test moves. */
function mount(props: MessagesProps = {}, times?: Partial<MessageTimes>) {
  const clock: ManualClock = manualClock(1_000_000);
  const result = renderWithUi(
    <>
      <button type="button" id="before">
        Save
      </button>
      <Grab />
      <Messages {...props} />
    </>,
    { clock, messageTimes: times },
  );
  const root = result.container;
  const shown = () =>
    Array.from(root.querySelectorAll('.keanu-messages keanu-notice:not(.keanu-notice-leaving)'), (message) =>
      [message.getAttribute('data-tone'), message.querySelector('.keanu-notice-message')?.textContent?.trim()].join(': '),
    );
  /** Lets the clock run. */
  const after = (seconds: number) => {
    act(() => clock.advance(seconds * 1000));
    return shown();
  };
  const run = (work: () => void) => act(work);
  const rerender = (next: MessagesProps) =>
    result.rerender(
      <>
        <button type="button" id="before">
          Save
        </button>
        <Grab />
        <Messages {...next} />
      </>,
    );
  return { root, shown, after, run, clock, rerender };
}

const down: FeedbackIncident = { kind: 'unavailable', code: 'S-D', message: 'The service does not answer.', deadline: null };
const wait: FeedbackIncident = { kind: 'retryable', tone: 'warning', code: 'S-B', message: 'Try again shortly.', deadline: null };
/** What each live region of the messages says: the polite one and the one that interrupts. */
const said = (root: HTMLElement) => ({
  polite: root.querySelector('keanu-messages > [role=status]')?.textContent?.replace(/\u200B/g, '').trim(),
  urgent: root.querySelector('keanu-messages > [role=alert]')?.textContent?.replace(/\u200B/g, '').trim(),
});

describe('messages float over the page and go away by themselves', () => {
  it('shows the outcome, a warning and an error in one floating region and reserves no room for them', () => {
    const { root, shown, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.report('PUT /draft', wait);
      feedback.success('Draft saved.');
    });
    expect(shown()).toEqual(['error: The service does not answer.', 'warning: Try again shortly.', 'success: Draft saved.']);
    const region = root.querySelectorAll('.keanu-messages');
    expect(region).toHaveLength(1);
    expect(region[0]!.tagName).toBe('ASIDE');
    expect(region[0]!.getAttribute('aria-label')).toBe('Messages');
    expect(root.querySelector('keanu-messages')?.classList).toContain('keanu-messages-host');
  });

  it('shows nothing, not even the region, while there is nothing to say', () => {
    const { root, shown } = mount();
    expect(shown()).toEqual([]);
    expect(root.querySelector('.keanu-messages')).toBeNull();
  });

  it('lets the outcome of an operation go after 6 seconds, or 10 when it can be undone', () => {
    const { after, run } = mount();
    run(() => void feedback.success('Preview ready.'));
    expect(after(5.9)).toEqual(['success: Preview ready.']);
    expect(after(0.2)).toEqual([]);
    run(() => void feedback.success('Preview discarded.', () => undefined));
    expect(after(9.9)).toEqual(['success: Preview discarded.']);
    expect(after(0.2)).toEqual([]);
  });

  it('offers to undo an outcome that can be undone', () => {
    const { root, shown, run } = mount();
    const undo = vi.fn();
    run(() => void feedback.success('Item removed.', undo));
    const button = root.querySelector<HTMLButtonElement>('[data-tone=success] .keanu-notice-actions button')!;
    expect(button.textContent?.trim()).toBe('Undo');
    fireEvent.click(button);
    expect(undo).toHaveBeenCalledOnce();
    expect(shown()).toEqual([]);
  });

  it('lets a warning go after 8 seconds and an error after 10, each on its own time', () => {
    const { after, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.report('PUT /draft', wait);
    });
    expect(after(7.9)).toHaveLength(2);
    expect(after(0.2)).toEqual(['error: The service does not answer.']);
    expect(after(1.8)).toEqual(['error: The service does not answer.']);
    expect(after(0.2)).toEqual([]);
  });

  it('takes its times from the application when it provides them', () => {
    const { after, run } = mount({}, { success: 3000, undo: 5000, warning: 4000, error: 5000 });
    run(() => void feedback.success('Preview ready.'));
    expect(after(2.9)).toHaveLength(1);
    expect(after(0.2)).toEqual([]);
  });

  it('keeps a warning with a countdown until the countdown ends, and shows the countdown', () => {
    const { root, after, run, clock } = mount();
    run(() => feedback.report('GET /exports', { ...wait, kind: 'limited', message: 'Too many requests.', deadline: clock.now() + 30_000 }));
    expect(after(29)).toEqual(['warning: Too many requests.']);
    expect(root.querySelector('keanu-countdown [role=timer]')?.textContent).toContain('1 s');
    expect(after(1.1)).toEqual([]);
  });

  it('restarts the time of an outcome that happens again, and says it again', () => {
    const { root, after, run } = mount();
    run(() => void feedback.success('Removed from the list.'));
    expect(after(5)).toHaveLength(1);
    const first = root.querySelector('keanu-messages > [role=status]')!.textContent;
    run(() => void feedback.success('Removed from the list.'));
    expect(after(5)).toEqual(['success: Removed from the list.']);
    expect(root.querySelector('keanu-messages > [role=status]')!.textContent).not.toBe(first);
    expect(said(root).polite).toBe('Removed from the list.');
    expect(after(1.1)).toEqual([]);
  });

  it('says an outcome only once the sheet that hid the page has closed', async () => {
    const { root, run } = mount();
    root.setAttribute('aria-hidden', 'true');
    await act(() => Promise.resolve());
    run(() => void feedback.success('Project created.'));
    expect(said(root).polite).toBe('');
    root.removeAttribute('aria-hidden');
    await act(() => Promise.resolve());
    expect(said(root).polite).toBe('Project created.');
  });

  it('stops the time while the application says so, as it does while a session is renewed', () => {
    const { after, run, rerender } = mount();
    run(() => void feedback.success('Log refreshed.'));
    expect(after(3)).toHaveLength(1);
    rerender({ paused: true });
    expect(after(30)).toHaveLength(1);
    rerender({ paused: false });
    expect(after(5.9)).toHaveLength(1);
    expect(after(0.2)).toEqual([]);
  });

  it('stops the time while the pointer or the focus is on a message', () => {
    const { root, after, run } = mount();
    run(() => void feedback.success('Log refreshed.'));
    const region = root.querySelector<HTMLElement>('.keanu-messages')!;
    fireEvent.pointerEnter(region);
    expect(after(30)).toEqual(['success: Log refreshed.']);
    fireEvent.pointerLeave(region);
    act(() => region.querySelector<HTMLElement>('.keanu-notice-close')!.focus());
    expect(after(30)).toEqual(['success: Log refreshed.']);
    act(() => region.querySelector<HTMLElement>('.keanu-notice-close')!.blur());
    expect(after(6.1)).toEqual([]);
  });

  it('closes on Escape what is on screen, a countdown too, and shows the outcome that waited', () => {
    const { shown, run, clock } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.report('GET /exports', { ...wait, kind: 'limited', message: 'Too many requests.', deadline: clock.now() + 60_000 });
      feedback.success('Log refreshed.');
      feedback.success('Preferences saved.');
    });
    expect(shown()).toHaveLength(3);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(shown()).toEqual(['success: Preferences saved.']);
  });

  it('leaves Escape to a dialog or a menu that is open, and while the application pauses it', () => {
    const { shown, run, rerender } = mount();
    run(() => void feedback.success('Log refreshed.'));
    const overlay = document.createElement('div');
    overlay.className = 'keanu-sheet';
    document.body.append(overlay);
    try {
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(shown()).toHaveLength(1);
    } finally {
      overlay.remove();
    }
    rerender({ paused: true });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(shown()).toHaveLength(1);
  });

  it('says once that the connection dropped; the notice goes after 8 seconds, or when the connection is back', () => {
    const { shown, after, run } = mount();
    expect(shown()).toEqual([]);
    run(() => void window.dispatchEvent(new Event('offline')));
    expect(shown()).toEqual(['warning: You are offline. Reconnect before you save or refresh data.']);
    expect(after(8.1)).toEqual([]);
    run(() => {
      window.dispatchEvent(new Event('offline'));
      feedback.report('GET /items', { ...down, kind: 'network' });
    });
    expect(shown()).toHaveLength(2);
    run(() => void window.dispatchEvent(new Event('online')));
    expect(shown()).toEqual([]);
  });

  it('says nothing about the connection when the application watches it itself', () => {
    const { shown, run } = mount({ connection: false });
    run(() => void window.dispatchEvent(new Event('offline')));
    expect(shown()).toEqual([]);
    run(() => void window.dispatchEvent(new Event('online')));
  });
});

describe('a question floats with the messages and stays until it is answered', () => {
  const update = { message: 'A new version is ready.', accept: 'Reload', decline: 'Later' };

  it('shows the question where the messages float and never lets it go by itself', () => {
    const { shown, after, run } = mount();
    run(() => {
      void feedback.ask(update);
      feedback.success('Preferences saved.');
    });
    expect(shown()).toEqual(['info: A new version is ready.', 'success: Preferences saved.']);
    expect(after(60)).toEqual(['info: A new version is ready.']);
  });

  it('answers with the button that was pressed', async () => {
    const { root, shown, run } = mount();
    let answer!: Promise<boolean>;
    run(() => void (answer = feedback.ask(update)));
    const reload = Array.from(root.querySelectorAll('button')).find((button) => button.textContent?.trim() === 'Reload')!;
    fireEvent.click(reload);
    await expect(answer).resolves.toBe(true);
    expect(shown()).toEqual([]);
  });

  it('takes Escape as "later", so what the question covers can be reached with the keyboard', async () => {
    const { shown, run } = mount();
    let answer!: Promise<boolean>;
    run(() => void (answer = feedback.ask(update)));
    fireEvent.keyDown(document, { key: 'Escape' });
    await expect(answer).resolves.toBe(false);
    expect(shown()).toEqual([]);
  });

  it('is said when it appears unless its host says it itself, and tells its host the answer', () => {
    const answered = vi.fn();
    const result = renderWithUi(
      <>
        <Grab />
        <Question onAnswered={answered} />
      </>,
    );
    act(() => void feedback.ask(update));
    const message = result.container.querySelector('keanu-question .keanu-notice-message')!;
    expect(message.getAttribute('role')).toBe('status');
    fireEvent.click(result.container.querySelectorAll<HTMLButtonElement>('keanu-question button')[1]!);
    expect(answered).toHaveBeenCalledWith(false);
  });
});

it('announces in its place a failure that never floated because another of its kind did', () => {
  const { shown, after, run } = mount();
  run(() => {
    feedback.report('POST /imports', { ...down, code: 'S-1', message: 'The scanner is not available.' });
    feedback.report('GET /items', { ...down, code: 'S-2' });
  });
  expect(shown()).toEqual(['error: The service does not answer.']);
  expect(after(10.1)).toEqual([]);
  expect([feedback.announced('S-1'), feedback.announced('S-2')]).toEqual([false, true]);
});

describe('the column of the floating messages', () => {
  it('is regular by default, and narrow or wide when asked, with a density for its notices', () => {
    const { root, run, rerender } = mount({ density: 'compact' });
    run(() => void feedback.success('Draft saved.'));
    const host = root.querySelector('keanu-messages')!;
    expect(host.getAttribute('data-width')).toBe('regular');
    expect(root.querySelector('.keanu-messages keanu-notice')?.getAttribute('data-keanu-density')).toBe('compact');
    for (const width of ['narrow', 'wide'] as Width[]) {
      rerender({ width, density: 'compact' });
      expect(host.getAttribute('data-width')).toBe(width);
    }
  });
});

describe('the messages are said by live regions that are in the page before them', () => {
  it('has both regions, empty, before anything is said', () => {
    const { root } = mount();
    expect(said(root)).toEqual({ polite: '', urgent: '' });
    expect(root.querySelector('keanu-messages > [role=alert]')?.getAttribute('aria-live')).toBe('assertive');
  });

  it('says an error at once and a warning politely, and the floating notices have no live region of their own', () => {
    const { root, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.report('PUT /draft', wait);
    });
    expect(said(root)).toEqual({ polite: 'Try again shortly.', urgent: 'The service does not answer.' });
    const message = root.querySelector('.keanu-messages .keanu-notice-message')!;
    expect([message.getAttribute('role'), message.getAttribute('aria-live')]).toEqual([null, null]);
    expect([feedback.announced('S-D'), feedback.announced('S-B')]).toEqual([true, true]);
  });

  it('says a question and a lost connection politely', () => {
    const { root, run } = mount();
    run(() => void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' }));
    expect(said(root).polite).toBe('A new version is ready.');
    expect(root.querySelector('.keanu-messages [role=status], .keanu-messages [role=alert]')).toBeNull();
    run(() => void window.dispatchEvent(new Event('offline')));
    expect(said(root).polite).toBe('You are offline. Reconnect before you save or refresh data.');
    run(() => void window.dispatchEvent(new Event('online')));
  });

  it('does not say a failure again while it stays on screen', () => {
    const { root, run } = mount();
    run(() => void feedback.report('GET /items', down));
    run(() => void feedback.success('Draft saved.'));
    expect(said(root)).toEqual({ polite: 'Draft saved.', urgent: 'The service does not answer.' });
    run(() => void feedback.report('PUT /draft', wait));
    expect(said(root)).toEqual({ polite: 'Try again shortly.', urgent: 'The service does not answer.' });
  });
});

describe('closing a message from the keyboard keeps the focus among the messages', () => {
  /** Presses a button from the keyboard: the key goes down, the button is pressed. */
  const press = async (button: HTMLButtonElement) => {
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.click(button);
    await act(() => new Promise((resolve) => setTimeout(resolve)));
  };
  /** Tabs from the button before the messages onto a control inside them. */
  const enter = (control: HTMLElement) => {
    const before = document.getElementById('before')!;
    act(() => before.focus());
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => control.focus());
  };
  const closes = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLButtonElement>('.keanu-messages .keanu-notice-close'));

  it('sends the focus to the close button of the next message, then back where it was', async () => {
    const { root, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.success('Log refreshed.');
    });
    const [first] = closes(root);
    enter(first!);
    await press(first!);
    expect(closes(root)).toHaveLength(1);
    expect(document.activeElement).toBe(closes(root)[0]);
    await press(closes(root)[0]!);
    expect(closes(root)).toHaveLength(0);
    expect(document.activeElement).toBe(document.getElementById('before'));
  });

  it('sends the focus to the message before when the last one closes', async () => {
    const { root, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.success('Log refreshed.');
    });
    const last = closes(root)[1]!;
    enter(last);
    await press(last);
    expect(document.activeElement).toBe(closes(root)[0]);
  });

  it('gives the focus back where it was once a question is answered', async () => {
    const { root, run } = mount();
    run(() => void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' }));
    const later = root.querySelectorAll<HTMLButtonElement>('keanu-question button')[1]!;
    enter(later);
    await press(later);
    expect(document.activeElement).toBe(document.getElementById('before'));
  });
});

describe('on a phone, two messages at most are open', () => {
  it('folds the others behind a button that says how many, whose time starts when they show', () => {
    onPhone(true);
    const { root, shown, after, run } = mount();
    run(() => {
      void feedback.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
      feedback.report('GET /items', down);
      feedback.report('PUT /draft', wait);
      feedback.success('Draft saved.');
    });
    expect(shown()).toEqual(['info: A new version is ready.', 'error: The service does not answer.']);
    const more = root.querySelector<HTMLButtonElement>('.keanu-messages .keanu-messages-more')!;
    expect(more.textContent?.trim()).toBe('More messages: 2');
    expect(after(7)).toHaveLength(2);
    fireEvent.click(more);
    expect(shown()).toEqual(['info: A new version is ready.', 'error: The service does not answer.', 'warning: Try again shortly.', 'success: Draft saved.']);
    expect(root.querySelector('.keanu-messages-more')).toBeNull();
    expect(said(root).polite).toContain('Draft saved.');
  });

  it('folds nothing on a wider screen', () => {
    onPhone(false);
    const { root, shown, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.report('PUT /draft', wait);
      feedback.success('Draft saved.');
    });
    expect(shown()).toHaveLength(3);
    expect(root.querySelector('.keanu-messages-more')).toBeNull();
  });
});

describe('a message leaves with a short movement', () => {
  it('keeps a closed notice in its place with the leaving class until its animation ends', async () => {
    const { root, run } = mount();
    run(() => {
      feedback.report('GET /items', down);
      feedback.success('Log refreshed.');
    });
    const notice = root.querySelector<HTMLElement>('.keanu-messages keanu-notice[data-tone=success]')!;
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    Object.assign(notice, { getAnimations: () => (notice.classList.contains('keanu-notice-leaving') ? [{ finished }] : []) });
    fireEvent.click(notice.querySelector('.keanu-notice-close')!);
    expect(notice.isConnected).toBe(true);
    expect(notice.classList).toContain('keanu-notice-leaving');
    await act(async () => {
      finish();
      await finished;
    });
    expect(notice.isConnected).toBe(false);
  });
});

describe('what leaves, at once', () => {
  it('takes a notice away at once with reduced motion, and a lost connection closed from its button', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', media: query, addEventListener() {}, removeEventListener() {} }));
    try {
      const { root, shown, run } = mount();
      run(() => void window.dispatchEvent(new Event('offline')));
      expect(shown()).toHaveLength(1);
      fireEvent.click(root.querySelector('.keanu-messages .keanu-notice-close')!);
      expect(root.querySelector('.keanu-messages')).toBeNull();
      run(() => void window.dispatchEvent(new Event('online')));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it('hydrates the server markup before showing that the browser is offline', async () => {
  const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
  const tree = (
    <UiProvider locale="en">
      <Messages />
    </UiProvider>
  );
  const container = document.createElement('div');
  document.body.append(container);
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    const server = new DOMParser().parseFromString(renderToString(tree), 'text/html');
    container.append(...server.body.childNodes);
    expect(container.textContent).not.toContain('You are offline');
    online.mockReturnValue(false);
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, tree, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toContain('You are offline.');
  } finally {
    act(() => root?.unmount());
    container.remove();
    online.mockRestore();
  }
});
