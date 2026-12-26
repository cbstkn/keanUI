import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuFeedback, type FeedbackIncident } from './feedback';
import { KEANU_MESSAGE_TIMES, KeanuMessages } from './messages';
import { clearOverlays, onPhone } from '../testing/overlays';
import type { Width } from '../variants/variants';

@Component({
  imports: [KeanuMessages],
  template: `<div kMessages [paused]="paused()" [connection]="connection()"></div>`,
})
class Host {
  readonly paused = signal(false);
  readonly connection = signal(true);
}

/** The floating messages of a page, with a clock the spec moves. */
function mount() {
  const service = TestBed.inject(KeanuFeedback);
  const fixture = TestBed.createComponent(Host);
  const root: HTMLElement = fixture.nativeElement;
  const shown = () => {
    fixture.detectChanges();
    return Array.from(root.querySelectorAll('.keanu-messages keanu-notice'), (message) =>
      [message.getAttribute('data-tone'), message.querySelector('.keanu-notice-message')?.textContent?.trim()].join(': '),
    );
  };
  /** Lets the clock run; the host reads it on the next render. */
  const after = (seconds: number) => {
    fixture.detectChanges();
    vi.advanceTimersByTime(seconds * 1000);
    return shown();
  };
  return { service, fixture, root, host: fixture.componentInstance, shown, after };
}

const down: FeedbackIncident = { kind: 'unavailable', code: 'S-D', message: 'The service does not answer.', deadline: null };
const wait: FeedbackIncident = { kind: 'retryable', tone: 'warning', code: 'S-B', message: 'Try again shortly.', deadline: null };
/** What assistive technology is told about the outcome of an operation. */
const told = (root: HTMLElement) => root.querySelector('.keanu-visually-hidden[role=status]')!.textContent!;

describe('messages float over the page and go away by themselves', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the outcome, a warning and an error in one floating region and reserves no room for them', () => {
    const { service, root, shown } = mount();
    service.report('GET /items', down);
    service.report('PUT /draft', wait);
    service.success('Draft saved.');
    expect(shown()).toEqual(['error: The service does not answer.', 'warning: Try again shortly.', 'success: Draft saved.']);
    const region = root.querySelectorAll('.keanu-messages');
    expect(region).toHaveLength(1);
    expect(region[0]!.tagName).toBe('ASIDE');
    expect(region[0]!.getAttribute('aria-label')).toBe('Messages');
    expect(root.querySelector('.keanu-messages [data-surface="banner"]')).toBeNull();
  });

  it('shows nothing, not even the region, while there is nothing to say', () => {
    const { root, shown } = mount();
    expect(shown()).toEqual([]);
    expect(root.querySelector('.keanu-messages')).toBeNull();
  });

  it('lets the outcome of an operation go after 6 seconds, or 10 when it can be undone', () => {
    const { service, after } = mount();
    service.success('Preview ready.');
    expect(after(5.9)).toEqual(['success: Preview ready.']);
    expect(after(0.2)).toEqual([]);
    service.success('Preview discarded.', () => undefined);
    expect(after(9.9)).toEqual(['success: Preview discarded.']);
    expect(after(0.2)).toEqual([]);
  });

  it('offers to undo an outcome that can be undone', () => {
    const { service, root, shown } = mount();
    const undo = vi.fn();
    service.success('Item removed.', undo);
    shown();
    const button = root.querySelector<HTMLButtonElement>('[data-tone=success] .keanu-notice-actions button')!;
    expect(button.textContent?.trim()).toBe('Undo');
    button.click();
    expect(undo).toHaveBeenCalledOnce();
    expect(shown()).toEqual([]);
  });

  it('lets a warning go after 8 seconds and an error after 10, each on its own time', () => {
    const { service, after } = mount();
    service.report('GET /items', down);
    service.report('PUT /draft', wait);
    expect(after(7.9)).toHaveLength(2);
    expect(after(0.2)).toEqual(['error: The service does not answer.']);
    // The warning that left gave the error no more time: 10 seconds from when it showed, not from now.
    expect(after(1.8)).toEqual(['error: The service does not answer.']);
    expect(after(0.2)).toEqual([]);
  });

  it('takes its times from the application when it provides them', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: KEANU_MESSAGE_TIMES, useValue: { success: 3000, undo: 5000, warning: 4000, error: 5000 } }],
    });
    const { service, after } = mount();
    service.success('Preview ready.');
    expect(after(2.9)).toHaveLength(1);
    expect(after(0.2)).toEqual([]);
  });

  it('gives a message no more time when another arrives beside it', () => {
    const { service, after } = mount();
    service.report('GET /items', down);
    expect(after(9)).toHaveLength(1);
    service.report('PUT /draft', wait);
    expect(after(1.1)).toEqual(['warning: Try again shortly.']);
  });

  it('lets an error with a retry time go after 10 seconds, like any error', () => {
    const { service, after } = mount();
    service.report('GET /exports', { ...down, code: 'S-U', deadline: Date.now() + 60_000 });
    expect(after(9.9)).toHaveLength(1);
    expect(after(0.2)).toEqual([]);
  });

  it('keeps a warning with a countdown until the countdown ends, and shows the countdown', () => {
    const { service, root, after } = mount();
    service.report('GET /exports', { ...wait, kind: 'limited', message: 'Too many requests.', deadline: Date.now() + 30_000 });
    expect(after(29)).toEqual(['warning: Too many requests.']);
    expect(root.querySelector('keanu-countdown [role=timer]')?.textContent).toContain('1 s');
    expect(after(1.1)).toEqual([]);
  });

  it('restarts the time of an outcome that happens again, and says it again', () => {
    const { service, root, after } = mount();
    service.success('Removed from the list.');
    expect(after(5)).toHaveLength(1);
    const first = told(root);
    service.success('Removed from the list.');
    // Five seconds after the second removal the message is still there, and the text told has changed.
    expect(after(5)).toEqual(['success: Removed from the list.']);
    expect(told(root)).not.toBe(first);
    expect(told(root).replace(/\u200B/g, '').trim()).toBe('Removed from the list.');
    expect(after(1.1)).toEqual([]);
  });

  it('says an outcome only once the sheet that hid the page has closed', async () => {
    const { service, fixture, root } = mount();
    const heard = () => {
      fixture.detectChanges();
      return told(root).trim();
    };
    // A modal sheet hides the application from assistive technology until it has closed.
    root.parentElement!.setAttribute('aria-hidden', 'true');
    await Promise.resolve();
    service.success('Project created.');
    expect(heard()).toBe('');
    root.parentElement!.removeAttribute('aria-hidden');
    await Promise.resolve();
    expect(heard()).toBe('Project created.');
  });

  it('lets the others go when the message that had the focus is closed', () => {
    const { service, root, shown, after } = mount();
    service.report('GET /items', down);
    service.success('Log refreshed.');
    expect(shown()).toHaveLength(2);
    const close = root.querySelector<HTMLButtonElement>('[data-tone=success] .keanu-notice-close')!;
    close.focus();
    // The button goes with its message: no engine has to say that the focus left the region.
    close.click();
    expect(shown()).toHaveLength(1);
    expect(after(10.1)).toEqual([]);
  });

  it('stops the time while the application says so, as it does while a session is renewed', () => {
    const { service, host, after } = mount();
    service.success('Log refreshed.');
    expect(after(3)).toHaveLength(1);
    host.paused.set(true);
    expect(after(30)).toHaveLength(1);
    host.paused.set(false);
    expect(after(5.9)).toHaveLength(1);
    expect(after(0.2)).toEqual([]);
  });

  it('stops the time while the pointer or the focus is on a message', () => {
    const { service, root, shown, after } = mount();
    service.success('Log refreshed.');
    expect(shown()).toHaveLength(1);
    const region = root.querySelector<HTMLElement>('.keanu-messages')!;
    region.dispatchEvent(new Event('pointerenter'));
    expect(after(30)).toEqual(['success: Log refreshed.']);
    region.dispatchEvent(new Event('pointerleave'));
    region.dispatchEvent(new Event('focusin'));
    expect(after(30)).toEqual(['success: Log refreshed.']);
    region.dispatchEvent(new Event('focusout'));
    expect(after(6.1)).toEqual([]);
  });

  it('closes on Escape what is on screen, a countdown too, and shows the outcome that waited', () => {
    const { service, shown } = mount();
    service.report('GET /items', down);
    service.report('GET /exports', { ...wait, kind: 'limited', message: 'Too many requests.', deadline: Date.now() + 60_000 });
    service.success('Log refreshed.');
    service.success('Preferences saved.');
    expect(shown()).toHaveLength(3);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    // The second outcome was never on screen: Escape did not take it away unseen.
    expect(shown()).toEqual(['success: Preferences saved.']);
  });

  it('leaves Escape to a dialog or a menu that is open, and while the application pauses it', () => {
    const { service, host, shown } = mount();
    service.success('Log refreshed.');
    expect(shown()).toHaveLength(1);
    const overlay = document.createElement('div');
    overlay.innerHTML = '<div class="cdk-overlay-pane"></div>';
    document.body.append(overlay);
    try {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(shown()).toHaveLength(1);
    } finally {
      overlay.remove();
    }
    host.paused.set(true);
    // The binding reaches the messages with the next change detection, as it does in an application.
    expect(shown()).toHaveLength(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(shown()).toHaveLength(1);
  });

  it('says once that the connection dropped; the notice goes after 8 seconds, or when the connection is back', () => {
    const { service, shown, after } = mount();
    expect(shown()).toEqual([]);
    window.dispatchEvent(new Event('offline'));
    expect(shown()).toEqual(['warning: You are offline. Reconnect before you save or refresh data.']);
    expect(after(8.1)).toEqual([]);
    window.dispatchEvent(new Event('offline'));
    service.report('GET /items', { ...down, kind: 'network' });
    expect(shown()).toHaveLength(2);
    window.dispatchEvent(new Event('online'));
    // Back online: the notice goes, and so do the failures of the network.
    expect(shown()).toEqual([]);
  });

  it('says nothing about the connection when the application watches it itself', () => {
    const { host, shown } = mount();
    host.connection.set(false);
    shown();
    window.dispatchEvent(new Event('offline'));
    expect(shown()).toEqual([]);
  });
});

describe('a question floats with the messages and stays until it is answered', () => {
  const update = { message: 'A new version is ready.', accept: 'Reload', decline: 'Later' };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the question where the messages float and never lets it go by itself', () => {
    const { service, fixture, shown } = mount();
    void service.ask(update);
    service.success('Preferences saved.');
    expect(shown()).toEqual(['info: A new version is ready.', 'success: Preferences saved.']);
    fixture.detectChanges();
    vi.advanceTimersByTime(60_000);
    expect(shown()).toEqual(['info: A new version is ready.']);
  });

  it('answers with the button that was pressed', async () => {
    const { service, root, shown } = mount();
    const answer = service.ask(update);
    shown();
    const reload = Array.from(root.querySelectorAll('button')).find((button) => button.textContent?.trim() === 'Reload');
    reload!.click();
    await expect(answer).resolves.toBe(true);
    expect(shown()).toEqual([]);
  });

  it('takes Escape as "later", so what the question covers can be reached with the keyboard', async () => {
    const { service, shown } = mount();
    const answer = service.ask(update);
    shown();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await expect(answer).resolves.toBe(false);
    expect(shown()).toEqual([]);
  });
});

it('announces in its place a failure that never floated because another of its kind did', () => {
  vi.useFakeTimers();
  try {
    const { service, shown, after } = mount();
    service.report('POST /imports', { ...down, code: 'S-1', message: 'The scanner is not available.' });
    service.report('GET /items', { ...down, code: 'S-2' });
    // One message for the kind: the second floats, the first was never on screen.
    expect(shown()).toEqual(['error: The service does not answer.']);
    expect(after(10.1)).toEqual([]);
    expect([service.announced('S-1'), service.announced('S-2')]).toEqual([false, true]);
  } finally {
    vi.useRealTimers();
  }
});

describe('the column of the floating messages', () => {
  @Component({ imports: [KeanuMessages], template: `<keanu-messages [width]="width()" density="compact" />` })
  class Variants {
    readonly width = signal<Width | undefined>(undefined);
  }

  it('is regular by default, and narrow or wide when asked, with a density for its notices', () => {
    const fixture = TestBed.createComponent(Variants);
    TestBed.inject(KeanuFeedback).success('Draft saved.');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const host = root.querySelector('keanu-messages')!;
    expect(host.getAttribute('data-width')).toBe('regular');
    expect(root.querySelector('.keanu-messages keanu-notice')?.getAttribute('data-keanu-density')).toBe('compact');
    for (const width of ['narrow', 'wide'] as const) {
      fixture.componentInstance.width.set(width);
      fixture.detectChanges();
      expect(host.getAttribute('data-width')).toBe(width);
    }
  });
});

/** What each live region of the messages says: the polite one and the one that interrupts. */
const said = (root: HTMLElement) => ({
  polite: root.querySelector('.keanu-messages-host > [role=status]')?.textContent?.replace(/\u200B/g, '').trim(),
  urgent: root.querySelector('.keanu-messages-host > [role=alert]')?.textContent?.replace(/\u200B/g, '').trim(),
});

describe('the messages are said by live regions that are in the page before them', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('has both regions, empty, before anything is said', () => {
    const { root, shown } = mount();
    shown();
    expect(said(root)).toEqual({ polite: '', urgent: '' });
    expect(root.querySelector('.keanu-messages-host > [role=alert]')?.getAttribute('aria-live')).toBe('assertive');
  });

  it('says an error at once and a warning politely, and the floating notices have no live region of their own', () => {
    const { service, root, shown } = mount();
    service.report('GET /items', down);
    service.report('PUT /draft', wait);
    shown();
    expect(said(root)).toEqual({ polite: 'Try again shortly.', urgent: 'The service does not answer.' });
    const message = root.querySelector('.keanu-messages .keanu-notice-message')!;
    expect([message.getAttribute('role'), message.getAttribute('aria-live')]).toEqual([null, null]);
    expect([service.announced('S-D'), service.announced('S-B')]).toEqual([true, true]);
  });

  it('says a question and a lost connection politely', () => {
    const { service, root, shown } = mount();
    void service.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
    shown();
    expect(said(root).polite).toBe('A new version is ready.');
    expect(root.querySelector('.keanu-messages [role=status], .keanu-messages [role=alert]')).toBeNull();
    window.dispatchEvent(new Event('offline'));
    shown();
    expect(said(root).polite).toBe('You are offline. Reconnect before you save or refresh data.');
    window.dispatchEvent(new Event('online'));
  });

  it('does not say a failure again while it stays on screen', () => {
    const { service, root, shown } = mount();
    service.report('GET /items', down);
    shown();
    service.success('Draft saved.');
    shown();
    expect(said(root)).toEqual({ polite: 'Draft saved.', urgent: 'The service does not answer.' });
    service.report('PUT /draft', wait);
    shown();
    expect(said(root)).toEqual({ polite: 'Try again shortly.', urgent: 'The service does not answer.' });
  });
});

describe('closing a message from the keyboard keeps the focus among the messages', () => {
  @Component({
    imports: [KeanuMessages],
    template: `<button type="button" id="before">Save</button><keanu-messages />`,
  })
  class Page {}

  function page() {
    const service = TestBed.inject(KeanuFeedback);
    const fixture = TestBed.createComponent(Page);
    const root: HTMLElement = fixture.nativeElement;
    const render = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    /** Presses a button from the keyboard: the key goes down, the button is pressed. */
    const press = async (button: HTMLButtonElement) => {
      button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      button.click();
      await render();
    };
    const before = root.querySelector<HTMLButtonElement>('#before')!;
    /** Tabs from the button before the messages onto a control inside them. */
    const enter = (control: HTMLElement) => {
      before.focus();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      control.focus();
    };
    const closes = () => Array.from(root.querySelectorAll<HTMLButtonElement>('.keanu-messages .keanu-notice-close'));
    return { service, fixture, root, render, press, before, enter, closes };
  }

  it('sends the focus to the close button of the next message, then back where it was', async () => {
    const { service, render, press, before, enter, closes } = page();
    service.report('GET /items', down);
    service.success('Log refreshed.');
    await render();
    const [first] = closes();
    enter(first!);
    await press(first!);
    expect(closes()).toHaveLength(1);
    expect(document.activeElement).toBe(closes()[0]);
    await press(closes()[0]!);
    expect(closes()).toHaveLength(0);
    expect(document.activeElement).toBe(before);
  });

  it('sends the focus to the message before when the last one closes', async () => {
    const { service, render, press, enter, closes } = page();
    service.report('GET /items', down);
    service.success('Log refreshed.');
    await render();
    const last = closes()[1]!;
    enter(last);
    await press(last);
    expect(document.activeElement).toBe(closes()[0]);
  });

  it('gives the focus back where it was after an undo, and after Escape', async () => {
    const { service, root, render, press, before, enter, closes } = page();
    service.success('Item removed.', () => undefined);
    await render();
    enter(root.querySelector<HTMLButtonElement>('.keanu-notice-actions button')!);
    await press(root.querySelector<HTMLButtonElement>('.keanu-notice-actions button')!);
    expect(document.activeElement).toBe(before);
    service.report('GET /items', down);
    await render();
    // On its close button, whose tooltip names it: Escape takes both away.
    enter(closes()[0]!);
    await render();
    closes()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await render();
    expect(closes()).toHaveLength(0);
    expect(document.activeElement).toBe(before);
  });

  it('gives the focus back where it was once a question is answered', async () => {
    const { service, root, render, press, before, enter } = page();
    void service.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
    await render();
    const later = root.querySelectorAll<HTMLButtonElement>('keanu-question button')[1]!;
    enter(later);
    await press(later);
    expect(document.activeElement).toBe(before);
  });
});

describe('on a phone, two messages at most are open', () => {
  afterEach(() => {
    clearOverlays();
    vi.useRealTimers();
  });

  it('folds the others behind a button that says how many, whose time starts when they show', async () => {
    onPhone(true);
    vi.useFakeTimers();
    const { service, root, shown, after, fixture } = mount();
    void service.ask({ message: 'A new version is ready.', accept: 'Reload', decline: 'Later' });
    service.report('GET /items', down);
    service.report('PUT /draft', wait);
    service.success('Draft saved.');
    expect(shown()).toEqual(['info: A new version is ready.', 'error: The service does not answer.']);
    const more = root.querySelector<HTMLButtonElement>('.keanu-messages .keanu-messages-more')!;
    expect(more.textContent?.trim()).toBe('More messages: 2');
    // Folded, the outcome does not go unseen: its time has not started.
    expect(after(7)).toHaveLength(2);
    more.click();
    fixture.detectChanges();
    expect(shown()).toEqual([
      'info: A new version is ready.',
      'error: The service does not answer.',
      'warning: Try again shortly.',
      'success: Draft saved.',
    ]);
    expect(root.querySelector('.keanu-messages-more')).toBeNull();
    // Everything is still said when it arrives, folded or not.
    expect(said(root).polite).toContain('Draft saved.');
  });

  it('folds nothing on a wider screen', () => {
    onPhone(false);
    const { service, root, shown } = mount();
    service.report('GET /items', down);
    service.report('PUT /draft', wait);
    service.success('Draft saved.');
    expect(shown()).toHaveLength(3);
    expect(root.querySelector('.keanu-messages-more')).toBeNull();
  });

  it('sends the focus to the first message it unfolds, when pressed from the keyboard', async () => {
    onPhone(true);
    const { service, fixture, root } = mount();
    {
      service.report('GET /items', down);
      service.report('PUT /draft', wait);
      service.success('Draft saved.');
      fixture.detectChanges();
      const more = root.querySelector<HTMLButtonElement>('.keanu-messages-more')!;
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      more.focus();
      more.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      more.click();
      fixture.detectChanges();
      await fixture.whenStable();
      const third = root.querySelectorAll('.keanu-messages keanu-notice')[2]!;
      expect(document.activeElement).toBe(third.querySelector('.keanu-notice-close'));
    }
  });
});
