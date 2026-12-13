// Notice, Countdown, SupportCode and CopyFeedback, ported from web/angular/ui/src/feedback/*.spec.ts.
import { act, fireEvent } from '@testing-library/react';
import { manualClock } from '@keanui/ui-core';
import catalogue from '@keanui/ui-core/i18n/messages.it.json' with { type: 'json' };
import { createElement, useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CopyFeedback, Countdown, Notice, type NoticeSurface, type NoticeTone, SupportCode, useFeedback } from '../src/index.ts';
import { useUi } from '../src/provider/context.ts';
import type { Voice } from '../src/feedback/voice.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';
import type { Density, Icons } from '../src/index.ts';

afterEach(clearOverlays);

function Reporter({ failure }: { readonly failure: 'report' | 'announce' }) {
  const feedback = useFeedback();
  // A floating message has said, or is saying, S-1: the notice follows the store of the tree.
  useEffect(() => {
    if (failure === 'report') feedback.report('GET /a', { kind: 'unavailable', code: 'S-1', message: 'The list is up to date.', deadline: null });
    else feedback.markAnnounced('S-1');
  }, [feedback, failure]);
  return null;
}

describe('Notice', () => {
  function render(state: Partial<{ tone: NoticeTone; surface: NoticeSurface; code: string; dismissible: boolean; failure: 'report' | 'announce' }> = {}) {
    const dismissed = vi.fn();
    const result = renderWithUi(
      <>
        {state.failure ? <Reporter failure={state.failure} /> : null}
        <Notice
          tone={state.tone ?? 'info'}
          surface={state.surface ?? 'inline'}
          message="The list is up to date."
          code={state.code ?? null}
          dismissible={state.dismissible ?? false}
          onDismissed={dismissed}
        >
          <button type="button">Try again</button>
        </Notice>
      </>,
    );
    return { ...result, dismissed, notice: result.container.querySelector('keanu-notice')! };
  }

  it('exposes its tone and its surface on the host, for the styles', () => {
    const { notice } = render({ tone: 'warning', surface: 'banner' });
    expect(notice.getAttribute('class')).toBe('keanu-notice');
    expect([notice.getAttribute('data-tone'), notice.getAttribute('data-surface')]).toEqual(['warning', 'banner']);
  });

  it('says a message politely, and an error at once', () => {
    const polite = render({ tone: 'success' }).notice.querySelector('.keanu-notice-message')!;
    expect([polite.getAttribute('role'), polite.getAttribute('aria-live'), polite.getAttribute('aria-atomic')]).toEqual(['status', 'polite', 'true']);
    expect(polite.textContent?.trim()).toBe('The list is up to date.');
    clearOverlays();
    const urgent = render({ tone: 'error' }).notice.querySelector('.keanu-notice-message')!;
    expect([urgent.getAttribute('role'), urgent.getAttribute('aria-live')]).toEqual(['alert', 'assertive']);
  });

  it('draws an icon for its tone, hidden from assistive technology', () => {
    const icon = render({ tone: 'error' }).notice.querySelector('svg.keanu-notice-icon')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.getAttribute('viewBox')).toBe('0 -960 960 960');
    expect(icon.querySelector('path')?.getAttribute('d')).toBeTruthy();
  });

  it('keeps the actions it is given', () => {
    expect(render().notice.querySelector('.keanu-notice-actions button')?.textContent).toBe('Try again');
  });

  it('shows the support code of a failure, with the way to copy it', () => {
    const { notice } = render({ tone: 'error', code: 'S-0123' });
    expect(notice.querySelector('keanu-support-code code')?.textContent).toBe('S-0123');
  });

  it('closes only when it may, and says so to whoever shows it', () => {
    expect(render().notice.querySelector('.keanu-notice-close')).toBeNull();
    clearOverlays();
    const { notice, dismissed } = render({ dismissible: true });
    const close = notice.querySelector<HTMLButtonElement>('.keanu-notice-close')!;
    expect(close.getAttribute('aria-label')).toBe('Close message');
    expect(close.getAttribute('class')).toBe('keanu-icon-button keanu-notice-close');
    expect(close.type).toBe('button');
    act(() => close.click());
    expect(dismissed).toHaveBeenCalledTimes(1);
  });

  it('in its page, shows only its actions while a floating message says the same failure', () => {
    const { notice } = render({ tone: 'error', code: 'S-1', failure: 'report' });
    expect(notice.querySelector('.keanu-notice-message')).toBeNull();
    expect(notice.querySelector('.keanu-notice-icon')).toBeNull();
    expect(notice.querySelector('.keanu-notice-actions button')).not.toBeNull();
  });

  it('in its page, stays quiet about a failure a floating message has already said', () => {
    const message = render({ tone: 'error', code: 'S-1', failure: 'announce' }).notice.querySelector('.keanu-notice-message')!;
    expect(message.textContent?.trim()).toBe('The list is up to date.');
    expect(message.getAttribute('role')).toBeNull();
    expect(message.getAttribute('aria-live')).toBeNull();
  });
});

describe('Notice variants', () => {
  function variants(state: Partial<{ heading: string; icons: Icons; density: Density }>) {
    const { container } = renderWithUi(
      <Notice tone="warning" surface="banner" message="Two rows were not saved." heading={state.heading} icons={state.icons} density={state.density} dismissible />,
    );
    return container.querySelector('keanu-notice')!;
  }

  it('has no title by default; with a heading it leads the message, and is said with it', () => {
    expect(variants({}).querySelector('.keanu-notice-heading')).toBeNull();
    clearOverlays();
    const message = variants({ heading: 'Import incomplete' }).querySelector('.keanu-notice-message')!;
    expect(message.querySelector('.keanu-notice-heading')?.textContent?.trim()).toBe('Import incomplete');
    expect(message.getAttribute('role')).toBe('status');
    expect(message.textContent?.replace(/\s+/g, ' ').trim()).toBe('Import incomplete Two rows were not saved.');
  });

  it('draws the icon of its tone unless icons="none"', () => {
    expect(variants({}).querySelector('.keanu-notice-icon')).not.toBeNull();
    clearOverlays();
    expect(variants({ icons: 'leading' }).querySelector('.keanu-notice-icon')).not.toBeNull();
    clearOverlays();
    expect(variants({ icons: 'none' }).querySelector('.keanu-notice-icon')).toBeNull();
    clearOverlays();
    // A notice is words: asked for its icon alone, it keeps them.
    const only = variants({ icons: 'only' });
    expect([only.querySelector('.keanu-notice-icon') !== null, only.querySelector('.keanu-notice-message')?.textContent?.trim()]).toEqual([true, 'Two rows were not saved.']);
  });

  it('takes a density for its padding', () => {
    expect(variants({}).getAttribute('data-keanu-density')).toBeNull();
    clearOverlays();
    expect(variants({ density: 'comfortable' }).getAttribute('data-keanu-density')).toBe('comfortable');
  });

  it('names its close button in a tooltip too, for the pointer and the keyboard', () => {
    const close = variants({}).querySelector<HTMLButtonElement>('.keanu-notice-close')!;
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    act(() => close.focus());
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Close message');
  });
});

describe('a notice in a page where the messages float', () => {
  let voice!: Voice;
  /** A `Messages` is placed: its live regions take what the notices say (the real ones are built with the messages). */
  function Place({ placed }: { readonly placed: boolean }) {
    const ui = useUi();
    useEffect(() => {
      voice = ui.voice;
      return placed ? ui.voice.place() : undefined;
    }, [ui, placed]);
    return null;
  }
  const Page = ({ tone, message, announce = true }: { tone: NoticeTone; message: string; announce?: boolean }) => (
    <>
      <Place placed />
      <Notice tone={tone} message={message} announce={announce} />
      <div role="dialog">
        <Notice tone="warning" message="Check the dates." />
      </div>
    </>
  );

  it('is said by the live regions of the messages, and has none of its own', () => {
    const { container, rerender } = renderWithUi(<Page tone="error" message="The list could not be saved." />);
    const message = container.querySelector('keanu-notice .keanu-notice-message')!;
    expect([message.getAttribute('role'), message.getAttribute('aria-live')]).toEqual([null, null]);
    expect(voice.waiting.get()).toEqual([{ text: 'The list could not be saved.', urgent: true }]);
    // What it says changes: it is said again, politely for a warning.
    rerender(<Page tone="warning" message="Two rows were not saved." />);
    expect(voice.waiting.get().at(-1)).toEqual({ text: 'Two rows were not saved.', urgent: false });
    // The same words are not said twice.
    rerender(<Page tone="warning" message="Two rows were not saved." />);
    expect(voice.waiting.get()).toHaveLength(2);
    expect(voice.take()).toHaveLength(2);
    expect(voice.waiting.get()).toEqual([]);
  });

  it('in a dialog, which hides the messages, keeps its own live region', () => {
    const { container } = renderWithUi(<Page tone="error" message="The list could not be saved." />);
    const message = container.querySelector('[role=dialog] .keanu-notice-message')!;
    expect(message.getAttribute('role')).toBe('status');
    expect(voice.waiting.get().map((spoken) => spoken.text)).not.toContain('Check the dates.');
  });

  it('is not said when it says it should not be', () => {
    renderWithUi(<Page tone="info" message="The report is prepared every night." announce={false} />);
    expect(voice.waiting.get()).toEqual([]);
  });

  it('is a live region of its own where no messages are placed', () => {
    const { container } = renderWithUi(<Notice tone="info" message="Saved." />);
    expect(container.querySelector('.keanu-notice-message')?.getAttribute('role')).toBe('status');
  });

  it('is not said inside the messages themselves', () => {
    const { container } = renderWithUi(
      <>
        <Place placed />
        {createElement('keanu-messages', null, <Notice tone="info" message="Inside." />)}
      </>,
    );
    expect(container.querySelector('keanu-messages .keanu-notice-message')?.getAttribute('role')).toBe('status');
    expect(voice.waiting.get()).toEqual([]);
  });
});

describe('Countdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts the seconds left, then says the reader can try again', () => {
    const elapsed = vi.fn();
    const { container } = renderWithUi(<Countdown deadline={Date.now() + 3000} onElapsed={elapsed} />);
    const timer = () => container.querySelector('[role=timer]')?.textContent?.trim();
    expect(container.firstElementChild?.tagName.toLowerCase()).toBe('keanu-countdown');
    expect(timer()).toBe('You can try again in 3 s.');
    // A timer is not read aloud each second; the end is.
    expect(container.querySelector('[role=timer]')?.getAttribute('aria-live')).toBe('off');
    act(() => void vi.advanceTimersByTime(1000));
    expect(timer()).toBe('You can try again in 2 s.');
    act(() => void vi.advanceTimersByTime(2000));
    expect(timer()).toBeUndefined();
    expect(container.querySelector('[role=status]')?.textContent?.trim()).toBe('You can try again now.');
    expect(container.querySelector('[role=status]')?.getAttribute('aria-live')).toBe('polite');
    expect(elapsed).toHaveBeenCalledTimes(1);
  });

  it('says at once that a deadline already past is over', () => {
    const elapsed = vi.fn();
    const { container } = renderWithUi(<Countdown deadline={Date.now() - 1000} onElapsed={elapsed} />);
    expect(container.querySelector('[role=status]')?.textContent?.trim()).toBe('You can try again now.');
    expect(elapsed).toHaveBeenCalledTimes(1);
  });

  it('counts again for a new deadline, and stops counting once unmounted', () => {
    const elapsed = vi.fn();
    const { container, rerender, unmount } = renderWithUi(<Countdown deadline={Date.now() + 3000} onElapsed={elapsed} />);
    rerender(<Countdown deadline={Date.now() + 10_000} onElapsed={elapsed} />);
    expect(container.querySelector('[role=timer]')?.textContent?.trim()).toBe('You can try again in 10 s.');
    unmount();
    act(() => void vi.advanceTimersByTime(20_000));
    expect(elapsed).not.toHaveBeenCalled();
  });

  it('follows the clock of its provider', () => {
    const clock = manualClock(1_000_000);
    const { container } = renderWithUi(<Countdown deadline={1_003_000} />, { clock });
    expect(container.querySelector('[role=timer]')?.textContent?.trim()).toBe('You can try again in 3 s.');
    act(() => clock.advance(3000));
    expect(container.querySelector('[role=status]')?.textContent?.trim()).toBe('You can try again now.');
  });
});

describe('SupportCode', () => {
  const render = (code: string) => renderWithUi(<SupportCode code={code} />).container.querySelector('keanu-support-code code')!;

  it('shows a short code whole, once, to everyone', () => {
    const code = render('GA-7F3A');
    expect(code.textContent).toBe('GA-7F3A');
    expect(code.getAttribute('aria-hidden')).toBeNull();
    expect(code.parentElement?.querySelector('.keanu-visually-hidden')).toBeNull();
  });

  it('shortens a long code on screen and gives the whole code to assistive technology', () => {
    const code = render('GA-3C7E19A0B5D2F846-0042');
    expect(code.textContent).toBe('GA-3…0042');
    expect(code.getAttribute('aria-hidden')).toBe('true');
    expect(code.getAttribute('class')).toBe('keanu-support-code-value keanu-support-code-short');
    expect(code.getAttribute('dir')).toBe('ltr');
    // Read by assistive technology, the reference is its label and the whole code.
    const reference = code.parentElement!;
    const read = Array.from(reference.querySelectorAll(':scope > :not([aria-hidden=true])'), (part) => part.textContent?.trim()).join(' ');
    expect(read).toBe('Support code GA-3C7E19A0B5D2F846-0042');
  });

  it('names the code for support and offers to copy it', () => {
    const { container } = renderWithUi(<SupportCode code="S-0123" />);
    expect(container.querySelector('.keanu-support-code-label')?.textContent?.trim()).toBe('Support code');
    expect(container.querySelector('code')?.textContent).toBe('S-0123');
    expect(container.querySelector('button')?.textContent?.trim()).toBe('Copy code');
  });

  it('shortens a code of 21 characters, and keeps one of 20 whole', () => {
    expect(render('AB-0123456789ABCDEF0123').textContent).toBe('AB-0…0123');
    clearOverlays();
    expect(render('AB-0123456789ABCDEF0').textContent).toBe('AB-0123456789ABCDEF0');
  });

  it('speaks Italian in an Italian tree', () => {
    const { container } = renderWithUi(<SupportCode code="S-0123" />, { locale: 'it' });
    expect(container.querySelector('.keanu-support-code-label')?.textContent?.trim()).toBe(catalogue.translations['keanu.supportCode.label']);
  });
});

describe('CopyFeedback', () => {
  function render({ clipboard, fallback, compact = false, resetAfter = 2000 }: { clipboard: boolean; fallback: boolean; compact?: boolean; resetAfter?: number }) {
    const writeText = vi.fn(() => (clipboard ? Promise.resolve() : Promise.reject(new Error('denied'))));
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    // The older way of copying: a field selected and `copy` asked of the document.
    Object.defineProperty(document, 'execCommand', { value: vi.fn(() => fallback), configurable: true, writable: true });
    const view = (value: string) => (
      <CopyFeedback value={value} label="Copy reference" copiedMessage="Reference copied" manualMessage="Select and copy the whole reference." compact={compact} resetAfter={resetAfter} />
    );
    const result = renderWithUi(view('0f3c-77aa'));
    const root = result.container;
    return { ...result, root, writeText, view, button: root.querySelector('button')! };
  }
  const press = async (button: HTMLElement) => {
    await act(async () => void button.click());
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'execCommand');
    vi.useRealTimers();
  });

  it('when compact, shows its label in a tooltip on keyboard focus, as every icon-only control does', () => {
    const { button } = render({ clipboard: true, fallback: false, compact: true });
    expect(button.hasAttribute('title')).toBe(false);
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    act(() => button.focus());
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Copy reference');
  });

  it('copies the value and says so', async () => {
    const { root, writeText, button } = render({ clipboard: true, fallback: false });
    expect(root.firstElementChild?.getAttribute('class')).toBe('keanu-copy-feedback');
    expect(button.getAttribute('class')).toBe('keanu-link-button');
    expect(button.textContent?.trim()).toBe('Copy reference');
    await press(button);
    expect(writeText).toHaveBeenCalledWith('0f3c-77aa');
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
    expect(root.querySelector('[role=status]')?.getAttribute('aria-live')).toBe('polite');
  });

  it('falls back to the older way of copying when the clipboard refuses', async () => {
    const { root, button } = render({ clipboard: false, fallback: true });
    await press(button);
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
    expect(root.querySelector('input')).toBeNull();
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('offers the whole value, selected and focused, when nothing can copy it', async () => {
    const { root, button } = render({ clipboard: false, fallback: false });
    await press(button);
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Select and copy the whole reference.');
    const field = root.querySelector('input')!;
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe('0f3c-77aa');
    expect(field.getAttribute('dir')).toBe('ltr');
    expect(field.getAttribute('class')).toBe('keanu-copy-feedback-input');
    expect(document.activeElement).toBe(field);
    expect(field.labels?.[0]?.textContent?.trim()).toBe('Full text');
  });

  it('is an icon button named by its label when compact, and announces the result unseen', async () => {
    const { root, button } = render({ clipboard: true, fallback: false, compact: true });
    expect(root.firstElementChild?.getAttribute('class')).toBe('keanu-copy-feedback keanu-compact');
    expect(button.getAttribute('aria-label')).toBe('Copy reference');
    expect(button.getAttribute('class')).toBe('keanu-icon-button');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    await press(button);
    expect(root.querySelector('[role=status]')?.classList).toContain('keanu-visually-hidden');
  });

  it('goes back to its icon and empties its status about two seconds after a copy, ready for the next', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { root, button } = render({ clipboard: true, fallback: false, compact: true });
    const status = () => root.querySelector('[role=status]')?.textContent?.trim();
    const icon = () => button.querySelector('svg')?.getAttribute('data-icon');
    await act(async () => {
      button.click();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect([icon(), status()]).toEqual(['check', 'Reference copied']);
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(icon()).toBe('check');
    // A second copy starts the time again.
    await act(async () => {
      button.click();
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(icon()).toBe('check');
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect([icon(), status()]).toEqual(['copy', '']);
  });

  it('keeps the value offered to copy by hand: the reader still needs it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { root, button } = render({ clipboard: false, fallback: false });
    await act(async () => {
      button.click();
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(root.querySelector('input')?.value).toBe('0f3c-77aa');
  });

  it('keeps the result as long as it is asked to, or until the next copy with 0', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { root, button } = render({ clipboard: true, fallback: false, resetAfter: 0 });
    await act(async () => {
      button.click();
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
  });

  it('forgets the result when the value changes', async () => {
    const { root, button, rerender, view } = render({ clipboard: true, fallback: false });
    await press(button);
    rerender(view('another'));
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('');
  });

  it('names the field by its label, or by the manual message when compact', async () => {
    const { root, button, rerender } = render({ clipboard: false, fallback: false, compact: true });
    await press(button);
    expect(root.querySelector('label.keanu-copy-feedback-field')?.textContent?.trim()).toBe('Select and copy the whole reference.');
    rerender(
      <CopyFeedback value="0f3c-77aa" label="Copy reference" copiedMessage="Copied" manualMessage="By hand" fieldLabel="Full reference" />,
    );
    await press(root.querySelector('button')!);
    expect(root.querySelector('label.keanu-copy-feedback-field')?.textContent?.trim()).toBe('Full reference');
  });

  it('selects the value as the field takes the focus', async () => {
    const { root, button } = render({ clipboard: false, fallback: false });
    await press(button);
    const field = root.querySelector('input')!;
    const select = vi.spyOn(field, 'select');
    act(() => field.blur());
    fireEvent.focus(field);
    expect(select).toHaveBeenCalled();
  });
});
