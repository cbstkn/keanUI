import { TestBed } from '@angular/core/testing';

import { KeanuLoginPage } from './login-page';

const copy = {
  brand: 'Atlas', heading: 'Welcome', description: 'Open your workspace', username: 'Account', password: 'Password',
  signIn: 'Continue', busy: 'Signing in', showPassword: 'Show password', hidePassword: 'Hide password', required: 'Required', reset: 'Reset',
};

it('validates, reveals and clears credentials without native submission', () => {
  const fixture = TestBed.createComponent(KeanuLoginPage);
  const root = fixture.nativeElement as HTMLElement;
  const events: unknown[] = [];
  fixture.componentRef.setInput('copy', copy);
  fixture.componentInstance.signIn.subscribe(value => events.push(value));
  fixture.componentInstance.resetPassword.subscribe(() => events.push('reset'));
  fixture.detectChanges();
  expect(root.querySelector('.keanu-page-header h1')?.textContent).toBe(copy.heading);
  expect(root.querySelector('[role=form]')?.getAttribute('aria-label')).toBe(copy.heading);
  const username = root.querySelector<HTMLInputElement>('[autocomplete=username]')!;
  const password = root.querySelector<HTMLInputElement>('[autocomplete=current-password]')!;
  const button = (text: string) => [...root.querySelectorAll('button')].find(item => item.textContent?.includes(text))!;
  expect(root.querySelector('form, input[name], button:not([type=button])')).toBeNull();
  button('Continue').click();
  fixture.detectChanges();
  expect(events).toEqual([]);
  expect(document.activeElement).toBe(username);
  expect(document.getElementById(username.getAttribute('aria-describedby')!)?.textContent).toContain('Required');
  username.value = '  Atlas  ';
  password.value = ' test ';
  button('Show password').click();
  fixture.detectChanges();
  expect(password.type).toBe('text');
  password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }));
  expect(events).toEqual([]);
  password.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  fixture.detectChanges();
  expect(events).toEqual([{ username: 'Atlas', password: ' test ' }]);
  expect(password.value).toBe('');
  expect(password.type).toBe('password');
  expect(button('Reset').classList).toContain('keanu-button-plain');
  button('Reset').click();
  expect(events.at(-1)).toBe('reset');
  fixture.componentRef.setInput('busy', true);
  fixture.componentRef.setInput('error', 'Could not sign in');
  fixture.detectChanges();
  expect(root.querySelector('[role=alert]')?.textContent).toContain('Could not sign in');
  expect(button('Signing in').disabled).toBe(true);
  expect(password.disabled).toBe(true);
});
