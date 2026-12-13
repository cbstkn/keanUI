import { fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { CourtesyPage } from '../src/pages/courtesy-page.tsx';
import { LoginPage } from '../src/pages/login-page.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const copy = {
  brand: 'Atlas', heading: 'Welcome', description: 'Open your workspace', username: 'Account', password: 'Password',
  signIn: 'Continue', busy: 'Signing in', showPassword: 'Show password', hidePassword: 'Hide password', required: 'Required', reset: 'Reset',
};

it('validates, reveals and clears credentials without native submission', () => {
  const onSignIn = vi.fn();
  const onResetPassword = vi.fn();
  const ui = renderWithUi(<LoginPage copy={copy} onSignIn={onSignIn} onResetPassword={onResetPassword} />);
  expect(ui.container.querySelector('.keanu-page-header h1')?.textContent).toBe(copy.heading);
  expect(ui.getByRole('form', {name: copy.heading})).toBeTruthy();
  expect(ui.getByRole('button', { name: 'Reset' }).classList).toContain('keanu-button-plain');
  const username = ui.getByLabelText('Account');
  const password = ui.getByLabelText('Password') as HTMLInputElement;
  expect(ui.container.querySelector('form, input[name], button:not([type=button])')).toBeNull();
  fireEvent.click(ui.getByRole('button', { name: 'Continue' }));
  expect(onSignIn).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(username);
  expect(document.getElementById(username.getAttribute('aria-describedby')!)?.textContent).toContain('Required');
  fireEvent.input(username, { target: { value: '  Atlas  ' } });
  fireEvent.input(password, { target: { value: ' test ' } });
  fireEvent.click(ui.getByRole('button', { name: 'Show password' }));
  expect(password.type).toBe('text');
  fireEvent.keyDown(password, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(password, { key: 'Enter' });
  expect(onSignIn.mock.calls).toEqual([[{ username: 'Atlas', password: ' test ' }]]);
  expect(password.type).toBe('password');
  expect(password.value).toBe('');
  fireEvent.click(ui.getByRole('button', { name: 'Reset' }));
  expect(onResetPassword).toHaveBeenCalledOnce();
  ui.rerender(<LoginPage copy={copy} busy error="Could not sign in" onSignIn={onSignIn} />);
  expect(ui.getByRole('alert').textContent).toContain('Could not sign in');
  expect(ui.getByRole('button', { name: 'Signing in' }).hasAttribute('disabled')).toBe(true);
  expect(password.disabled).toBe(true);
});

it.each([403, 404, 500, 503, 'offline'] as const)('presents %s with host-owned recovery actions', status => {
  const onAction = vi.fn();
  const onSecondaryAction = vi.fn();
  const labels = { ...copy, offline: 'Disconnected', action: 'Retry', secondaryAction: 'Support' };
  const ui = renderWithUi(<CourtesyPage copy={labels} status={status} onAction={onAction} onSecondaryAction={onSecondaryAction} />);
  expect(ui.container.querySelector('.keanu-page-header h1')?.textContent).toBe(copy.heading);
  expect(ui.container.querySelector('.keanu-card .keanu-status-chip')?.textContent).toContain(status === 'offline' ? 'Disconnected' : String(status));
  fireEvent.click(ui.getByRole('button', { name: 'Retry' }));
  fireEvent.click(ui.getByRole('button', { name: 'Support' }));
  expect(onAction).toHaveBeenCalledOnce();
  expect(onSecondaryAction).toHaveBeenCalledOnce();
});
