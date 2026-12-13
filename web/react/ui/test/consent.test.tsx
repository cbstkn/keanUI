import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Consent, createConsent } from '../src/consent/consent.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const labels = {
  title: 'Privacy', description: 'Choose optional services.', necessary: 'Necessary services are always on.',
  analytics: 'Analytics', media: 'Media', reject: 'Reject all', accept: 'Accept all', save: 'Save choices', manage: 'Manage choices',
};
const settings = { version: '1', purposes: ['analytics', 'media'] } as const;
const button = (name: string) => screen.getByRole('button', { name });

it('withholds activation until save, then supports keyboard review and revocation', () => {
  const controller = createConsent(settings);
  renderWithUi(<Consent controller={controller} labels={labels} />);
  expect(screen.getByRole('region', { name: labels.title }).classList.contains('keanu-card')).toBe(true);
  expect(button(labels.accept).className).toBe(button(labels.reject).className);
  const input = screen.getByRole<HTMLInputElement>('checkbox', { name: labels.media });
  expect(input.checked).toBe(false);
  fireEvent.click(input);
  expect(controller.get()).toBeNull();
  fireEvent.click(button(labels.save));
  expect(controller.get()?.granted).toEqual(['media']);
  expect(document.activeElement).toBe(button(labels.manage));
  fireEvent.click(button(labels.manage));
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: labels.media }).checked).toBe(true);
  expect(document.activeElement).toBe(screen.getByRole('region'));
  fireEvent.click(button(labels.reject));
  expect(controller.get()?.granted).toEqual([]);
  fireEvent.click(button(labels.manage));
  fireEvent.click(button(labels.accept));
  expect(controller.get()?.granted).toEqual(settings.purposes);
});

it('discards drafts on controller change, follows external decisions and hides necessary-only UI', () => {
  const first = createConsent(settings);
  const page = renderWithUi(<Consent controller={first} labels={labels} />);
  fireEvent.click(screen.getByRole('checkbox', { name: labels.media }));
  const second = createConsent(settings);
  page.rerender(<Consent controller={second} labels={labels} />);
  expect(screen.getByRole<HTMLInputElement>('checkbox', { name: labels.media }).checked).toBe(false);
  act(() => second.rejectAll());
  expect(button(labels.manage)).toBeTruthy();
  page.rerender(<Consent controller={createConsent({ version: '1' })} labels={labels} />);
  expect(page.container.textContent).toBe('');
});
