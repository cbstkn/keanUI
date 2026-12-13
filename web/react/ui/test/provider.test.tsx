// The provider of a tree of components: the options of the application, the locale and its texts, the feedback
// store, the time zone, the clock, and what every hook reads from it. The twin of provideKeanuUi, LOCALE_ID,
// KEANU_TIME_ZONE, KEANU_SUPPORT_CODE_PREFIX and KEANU_MESSAGE_TIMES of @keanui/ui.
import { act, render, renderHook, screen } from '@testing-library/react';
import { CATALOGUES, manualClock, MESSAGE_TIMES } from '@keanui/ui-core';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { isPhone } from '../src/bindings/media.ts';
import { useUi } from '../src/provider/context.ts';
import { useChosenDensity, useChosenIcons } from '../src/provider/options.ts';
import { UiProvider, type UiProviderProps } from '../src/provider/provider.tsx';
import { useFeedback, useText } from '../src/provider/texts.ts';
import { Density } from '../src/variants/density.tsx';
import { IconsAround } from '../src/variants/icons-around.tsx';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const within = (props: Omit<UiProviderProps, 'children'> = {}) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <UiProvider {...props}>{children}</UiProvider>;
  };

describe('UiProvider', () => {
  it('renders what it holds', () => {
    render(
      <UiProvider>
        <p>Inside</p>
      </UiProvider>,
    );
    expect(screen.getByText('Inside')).toBeTruthy();
  });

  it('has no option of its own: every component keeps its own default', () => {
    const { result } = renderHook(() => useUi(), { wrapper: within() });
    expect(result.current.options).toEqual({});
    expect(result.current.locale).toBe('en');
    expect(result.current.timeZone).toBeUndefined();
    expect(result.current.messageTimes).toEqual(MESSAGE_TIMES);
  });

  it('takes the options, the locale, the time zone, the message times and the clock of the application', () => {
    const clock = manualClock(5);
    const { result } = renderHook(() => useUi(), {
      wrapper: within({ options: { density: 'compact' }, locale: 'it', timeZone: 'Europe/Rome', messageTimes: { success: 1000 }, clock }),
    });
    expect(result.current).toMatchObject({ options: { density: 'compact' }, locale: 'it', timeZone: 'Europe/Rome', clock });
    expect(result.current.messageTimes).toEqual({ ...MESSAGE_TIMES, success: 1000 });
  });

  it('keeps what it gives its hooks from one render to the next while nothing changes', () => {
    const { result, rerender } = renderHook(() => useUi(), { wrapper: within() });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it('gives each tree its own feedback, with the support code prefix of the application', () => {
    const one = renderHook(() => useFeedback(), { wrapper: within({ supportCodePrefix: 'XY-' }) });
    const two = renderHook(() => useFeedback(), { wrapper: within() });
    expect(one.result.current).not.toBe(two.result.current);
    expect(one.result.current.get().supportCode).toMatch(/^XY-/);
  });

  it('names itself when a hook is used outside it', () => {
    expect(() => renderHook(() => useText())).toThrow(/UiProvider/);
    expect(() => renderHook(() => useFeedback())).toThrow(/UiProvider/);
  });

  it('feeds the tooltips of its tree with the keys and presses of the document, and stops when it goes', () => {
    const { result, unmount } = renderHook(() => useUi(), { wrapper: within() });
    const { tooltips, modality } = result.current;
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    expect([tooltips.focusMoved(), modality.get()]).toEqual([true, 'keyboard']);
    act(() => void document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 })));
    expect([tooltips.focusMoved(), modality.get()]).toEqual([false, 'mouse']);
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    act(() => void document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect(tooltips.focusMoved()).toBe(false);
    unmount();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(tooltips.focusMoved()).toBe(false);
  });
});

describe('useText', () => {
  it('writes the texts of the components in the locale of the tree, with their values', () => {
    const english = renderHook(() => useText(), { wrapper: within() }).result.current;
    expect(english('keanu.pager.of', { COUNT: 1200 })).toBe('of 1,200');
    const italian = renderHook(() => useText(), { wrapper: within({ locale: 'it-IT' }) }).result.current;
    expect(italian('keanu.pager.of', { COUNT: 1200 })).toBe(CATALOGUES.it.translations['keanu.pager.of'].replace('{$COUNT}', '1200'));
    expect(italian('keanu.notice.close')).toBe(CATALOGUES.it.translations['keanu.notice.close']);
  });

  it("takes the application's own words for some texts", () => {
    const text = renderHook(() => useText(), { wrapper: within({ messages: { 'keanu.notice.close': 'Dismiss' } }) }).result.current;
    expect(text('keanu.notice.close')).toBe('Dismiss');
    expect(text('keanu.dialog.close')).toBe('Close');
  });
});

describe('the options a component takes', () => {
  function Chosen({ icons, density, fallback = 'leading' }: { icons?: 'none' | 'leading' | 'only'; density?: 'compact' | 'standard' | 'comfortable' | ''; fallback?: 'none' | 'leading' | 'only' }) {
    const shown = useChosenIcons(icons, fallback);
    const chosen = useChosenDensity(density);
    return <output>{`${shown} ${chosen ?? 'brand'}`}</output>;
  }

  it("are the component's own, then the region's around it, then the application's, then its default", () => {
    const read = () => screen.getByRole('status').textContent;
    const { unmount } = renderWithUi(<Chosen />);
    expect(read()).toBe('leading brand');
    unmount();

    const app = renderWithUi(<Chosen fallback="none" />, { options: { icons: 'only', density: 'compact' } });
    expect(read()).toBe('only compact');
    app.unmount();

    const region = renderWithUi(
      <IconsAround icons="none">
        <Density value="comfortable">
          <Chosen />
        </Density>
      </IconsAround>,
      { options: { icons: 'only', density: 'compact' } },
    );
    expect(read()).toBe('none comfortable');
    region.unmount();

    renderWithUi(
      <IconsAround icons="none">
        <Density value="comfortable">
          <Chosen icons="leading" density="standard" />
        </Density>
      </IconsAround>,
    );
    expect(read()).toBe('leading standard');
  });

  it('take an empty density as no choice, as an attribute written without a value is', () => {
    renderWithUi(
      <Density value="compact">
        <Chosen density="" />
      </Density>,
    );
    expect(screen.getByRole('status').textContent).toBe('leading compact');
  });

  it('let an icons region without a choice leave the application to choose', () => {
    renderWithUi(
      <IconsAround icons={undefined}>
        <Chosen />
      </IconsAround>,
      { options: { icons: 'none' } },
    );
    expect(screen.getByRole('status').textContent).toBe('none brand');
  });
});

describe('isPhone', () => {
  it('is the phone breakpoint of the window, below 600 px', () => {
    onPhone(true);
    expect(isPhone()).toBe(true);
    onPhone(false);
    expect(isPhone()).toBe(false);
  });

  it('is no phone where the window cannot be asked', () => {
    clearOverlays();
    const saved = globalThis.matchMedia;
    // @ts-expect-error: a page without matchMedia, as a server renders it.
    delete globalThis.matchMedia;
    try {
      expect(isPhone()).toBe(false);
    } finally {
      if (saved) globalThis.matchMedia = saved;
    }
  });
});
