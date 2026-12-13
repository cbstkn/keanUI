'use client';
import type { LoginCredentials, LoginPageCopy } from '@keanui/ui-core';
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';

import { Button } from '../button/button.tsx';
import { Card } from '../card/card.tsx';
import { Notice } from '../feedback/notice.tsx';
import { PasswordField } from '../forms/password-field.tsx';
import { type DataAttributes, host } from '../host.ts';
import { PageHeader } from '../layout/page-header.tsx';
import { FieldError } from '../states/field-error.tsx';

export interface LoginPageProps extends DataAttributes {
  /** Optional supporting content outside the task, such as a Carousel or a SupportCode. */
  readonly children?: ReactNode;
  readonly copy: LoginPageCopy;
  readonly busy?: boolean | undefined;
  /** A safe, localized message. Never pass a raw server response. */
  readonly error?: string | undefined;
  readonly onSignIn: (credentials: LoginCredentials) => void;
  readonly onResetPassword?: (() => void) | undefined;
}

/** Present a sign-in screen. The host owns authentication, recovery and navigation. */
export function LoginPage({ children, copy, busy = false, error, onSignIn, onResetPassword, ...data }: LoginPageProps): ReactNode {
  const id = useId();
  const account = useRef<HTMLInputElement>(null);
  const secret = useRef<HTMLInputElement>(null);
  const [visible, reveal] = useState(false);
  const [missingUser, requireUser] = useState(false);
  const [missingPassword, requirePassword] = useState(false);

  function clearPassword() {
    if (secret.current) secret.current.value = '';
    reveal(false);
    requirePassword(false);
  }

  function submit() {
    if (busy || !account.current || !secret.current) return;
    const username = account.current.value.trim();
    const password = secret.current.value;
    requireUser(!username);
    requirePassword(!password);
    if (!username || !password) {
      (username ? secret : account).current?.focus();
      return;
    }
    clearPassword();
    onSignIn({ username, password });
  }

  function enter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat) submit();
  }

  // No native form, field names or submit buttons. The browser has no submission target before hydration.
  return host('keanu-login-page', { ...data, className: 'keanu-login-page', 'data-busy': String(busy) },
    <Card className="keanu-login-page-panel" surface="raised" padding="none">
      <div className="keanu-login-page-content" role="form" aria-label={copy.heading} aria-busy={busy}>
        <strong className="keanu-login-page-brand">{copy.brand}</strong>
        <PageHeader title={copy.heading} description={copy.description} phoneDetails />
        {error ? <Notice tone="error" message={error} /> : null}
        <div className="keanu-field">
          <label className="keanu-field-label" htmlFor={id + '-user'}>{copy.username}</label>
          <input ref={account} id={id + '-user'} type="text" className="keanu-input" required disabled={busy}
            autoComplete="username" autoCapitalize="none" spellCheck={false} onKeyDown={enter}
            aria-invalid={missingUser || undefined} aria-describedby={missingUser ? id + '-user-error' : undefined}
            onInput={event => { if (event.currentTarget.value.trim()) requireUser(false); }} />
          {missingUser ? <FieldError role="alert" id={id + '-user-error'}>{copy.required}</FieldError> : null}
        </div>
        <div className="keanu-field">
          <label className="keanu-field-label" htmlFor={id + '-password'}>{copy.password}</label>
          <PasswordField className="keanu-login-page-secret" disabled={busy} visible={visible} onVisibleChange={reveal}
            showLabel={copy.showPassword} hideLabel={copy.hidePassword}>
            <input ref={secret} id={id + '-password'} type="password" required disabled={busy}
              className="keanu-input" autoComplete="current-password" autoCapitalize="none" spellCheck={false} onKeyDown={enter}
              aria-invalid={missingPassword || undefined} aria-describedby={missingPassword ? id + '-password-error' : undefined}
              onInput={event => { if (event.currentTarget.value) requirePassword(false); }} />
          </PasswordField>
          {missingPassword ? <FieldError role="alert" id={id + '-password-error'}>{copy.required}</FieldError> : null}
        </div>
        <div className="keanu-login-page-actions">
          <Button type="button" className="keanu-button-primary" icon={busy ? 'time' : 'arrow-forward'} icons="leading"
            disabled={busy || !onSignIn} onClick={submit}>{busy ? copy.busy : copy.signIn}</Button>
          {copy.reset && onResetPassword ? (
            <Button className="keanu-button-plain" type="button" disabled={busy} onClick={() => { clearPassword(); onResetPassword(); }}>{copy.reset}</Button>
          ) : null}
        </div>
      </div>
    </Card>,
    <div className="keanu-login-page-art">{children}</div>,
  );
}
