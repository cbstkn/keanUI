import { act, fireEvent } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, it } from 'vitest';

import { LanguageMenu } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

it.each([
  [false, 'Language EN', '.keanu-language-code'],
  [true, 'Language English', '.keanu-language-value'],
] as const)('renders the accessible language trigger with labelled=%s', (labelled, name, part) => {
  const { getByRole } = renderWithUi(<LanguageMenu labelled={labelled} />);
  const trigger = getByRole('button', { name });
  expect(trigger.closest('keanu-language-menu.keanu-language-menu')).not.toBeNull();
  expect(trigger.classList.contains('keanu-language-trigger')).toBe(true);
  expect(trigger.querySelector(part)).not.toBeNull();
  expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
});

it('offers the other locale as a link and returns focus to the trigger on Escape', async () => {
  const user = userEvent.setup();
  const { getByRole, findAllByRole } = renderWithUi(<LanguageMenu href={(language) => `/${language.locale}/reports?theme=dark#summary`} />);
  const trigger = getByRole('button', { name: 'Language EN' });
  await user.tab();
  await user.keyboard('{Enter}');

  const [other, current] = await findAllByRole('menuitemradio');
  expect(other?.getAttribute('href')).toBe('/it/reports?theme=dark#summary');
  expect(other?.getAttribute('aria-checked')).toBe('false');
  expect(current?.hasAttribute('href')).toBe(false);
  expect(current?.getAttribute('aria-checked')).toBe('true');
  expect(getByRole('navigation', { name: 'Language' }).contains(current ?? null)).toBe(true);

  await user.keyboard('{Escape}');
  expect(document.activeElement).toBe(trigger);
});

it('gives the focus back to the trigger within the Escape, as the CDK menu does, and not again a frame later', async () => {
  const user = userEvent.setup();
  const { getByRole, findAllByRole } = renderWithUi(
    <>
      <LanguageMenu />
      <button type="button">Elsewhere</button>
    </>,
  );
  const trigger = getByRole('button', { name: 'Language EN' });
  const elsewhere = getByRole('button', { name: 'Elsewhere' });
  await user.click(trigger);
  const [item] = await findAllByRole('menuitemradio');
  act(() => item!.focus());
  // The key event alone, with nothing awaited after it: the focus is back before the next frame.
  act(() => void item!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
  expect(document.activeElement).toBe(trigger);
  // The reader moves on at once; a late return of Base UI's would pull the focus back.
  act(() => elsewhere.focus());
  await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
  expect(document.activeElement).toBe(elsewhere);
});

it('keeps the current path, query and fragment when the address changes before opening', async () => {
  const previous = window.location.href;
  try {
    const user = userEvent.setup();
    const { findAllByRole } = renderWithUi(<LanguageMenu />);
    window.history.replaceState(null, '', '/en/reports?theme=dark#summary');

    await user.tab();
    await user.keyboard('{Enter}');

    const [other] = await findAllByRole('menuitemradio');
    expect(other?.getAttribute('href')).toBe('/it/reports?theme=dark#summary');
  } finally {
    window.history.replaceState(null, '', previous);
  }
});

it('names its panel with a plain nav element, as the Angular menu does, with no role of its own', async () => {
  const user = userEvent.setup();
  const { findByRole } = renderWithUi(<LanguageMenu />);
  await user.tab();
  await user.keyboard('{Enter}');

  const nav = await findByRole('navigation', { name: 'Language' });
  expect(nav.localName).toBe('nav');
  expect(nav.hasAttribute('role')).toBe(false);
});

it('on iOS lets a tap outside the open menu close it, as the CDK does: the body takes a pointer cursor while it is open', async () => {
  const agent = Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent');
  Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
  try {
    const user = userEvent.setup();
    document.body.style.cursor = 'text';
    renderWithUi(<LanguageMenu />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(document.body.style.cursor).toBe('pointer');

    await user.keyboard('{Escape}');
    expect(document.body.style.cursor).toBe('text');
  } finally {
    if (agent) Object.defineProperty(window.navigator, 'userAgent', agent);
    else delete (window.navigator as { userAgent?: string }).userAgent;
    document.body.style.cursor = '';
  }
});

it('leaves the cursor alone elsewhere', async () => {
  const user = userEvent.setup();
  renderWithUi(<LanguageMenu />);
  await user.tab();
  await user.keyboard('{Enter}');
  expect(document.body.style.cursor).toBe('');
});

it('leaves its panel where the CDK leaves the Angular one: at the end of the page for assistive technology, owned by nothing', async () => {
  const user = userEvent.setup();
  const { container, findAllByRole } = renderWithUi(<LanguageMenu />);
  await user.tab();
  await user.keyboard('{Enter}');
  await findAllByRole('menuitemradio');
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(container.querySelectorAll('[aria-owns]')).toHaveLength(0);
});

it('hides no control from assistive technology while open: the focus guards of its panel are not aria-hidden', async () => {
  const user = userEvent.setup();
  renderWithUi(<LanguageMenu />);
  await user.tab();
  await user.keyboard('{Enter}');
  await new Promise((resolve) => setTimeout(resolve, 50));
  const guards = [...document.querySelectorAll('[data-base-ui-focus-guard]')];
  expect(guards.filter((guard) => guard.getAttribute('aria-hidden') === 'true' && guard.getAttribute('tabindex') !== '-1')).toEqual([]);
});

it('opens within the click that opens it, as the CDK menu does, not a frame later', () => {
  const { getByRole } = renderWithUi(<LanguageMenu />);
  const trigger = getByRole('button', { name: 'Language EN' });
  act(() => {
    fireEvent.pointerDown(trigger, { button: 0, pointerType: 'mouse' });
    fireEvent.mouseDown(trigger, { button: 0 });
    fireEvent.mouseUp(trigger, { button: 0 });
    fireEvent.click(trigger, { button: 0, detail: 1 });
  });
  expect(document.querySelectorAll('[role=menu] [role=menuitemradio]')).toHaveLength(2);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
});

it('keeps the path under the application base, including the query and fragment', async () => {
  const previous = window.location.href;
  const base = document.createElement('base');
  base.href = '/app/en/';
  document.head.prepend(base);
  try {
    window.history.replaceState(null, '', '/app/en/orders?q=1#items');
    const user = userEvent.setup();
    const { findByRole } = renderWithUi(<LanguageMenu />);
    await user.tab();
    await user.keyboard('{Enter}');

    expect((await findByRole('menuitemradio', { name: 'Italiano' })).getAttribute('href')).toBe('/it/orders?q=1#items');
  } finally {
    base.remove();
    window.history.replaceState(null, '', previous);
  }
});

it('leaves the language panel width to the shared stylesheet', async () => {
  const user = userEvent.setup();
  const { findByRole } = renderWithUi(<LanguageMenu />);
  await user.tab();
  await user.keyboard('{Enter}');

  const panel = await findByRole('menu');
  expect(panel.classList).toContain('keanu-language-menu-panel');
  expect(panel.style.minWidth).toBe('');
});

it('takes the locale prefix off the path when the HTML base is the root', async () => {
  const previous = window.location.href;
  const base = document.createElement('base');
  base.href = '/';
  document.head.prepend(base);
  try {
    window.history.replaceState(null, '', '/en/orders?q=1#items');
    const user = userEvent.setup();
    const { findByRole } = renderWithUi(<LanguageMenu />);
    await user.tab();
    await user.keyboard('{Enter}');

    expect((await findByRole('menuitemradio', { name: 'Italiano' })).getAttribute('href')).toBe('/it/orders?q=1#items');
  } finally {
    base.remove();
    window.history.replaceState(null, '', previous);
  }
});
