import { _IdGenerator } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, EventEmitter, inject, input, Output, signal } from '@angular/core';
import type { LoginCredentials, LoginPageCopy } from '@keanui/ui-core';

import { KeanuButton } from '../button/button';
import { KeanuCard } from '../card/card';
import { KeanuNotice } from '../feedback/notice';
import { KeanuPasswordField } from '../forms/password-field';
import { KeanuPageHeader } from '../layout/page-header';
import { KeanuFieldError } from '../states/field-error';

/** Present a sign-in screen. The host owns authentication, recovery and navigation. */
@Component({
  selector: 'keanu-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [KeanuButton, KeanuCard, KeanuNotice, KeanuPasswordField, KeanuPageHeader, KeanuFieldError],
  host: { class: 'keanu-login-page', '[attr.data-busy]': 'busy()' },
  // No native form, field names or submit buttons. The browser has no submission target before hydration.
  template: `
    <div keanuCard class="keanu-login-page-panel" surface="raised" padding="none">
      <div class="keanu-login-page-content" role="form" [attr.aria-label]="copy().heading" [attr.aria-busy]="busy()">
        <strong class="keanu-login-page-brand">{{ copy().brand }}</strong>
        <keanu-page-header [title]="copy().heading" [description]="copy().description" phoneDetails />
        @if (error(); as message) { <keanu-notice tone="error" [message]="message" /> }
        <div class="keanu-field">
          <label class="keanu-field-label" [for]="id + '-user'">{{ copy().username }}</label>
          <input #account [id]="id + '-user'" type="text" class="keanu-input" required [disabled]="busy()"
            autocomplete="username" autocapitalize="none" spellcheck="false" (keydown)="enter($event, account, secret)"
            [attr.aria-invalid]="missingUser() || null" [attr.aria-describedby]="missingUser() ? id + '-user-error' : null"
            (input)="account.value.trim() && missingUser.set(false)" />
          @if (missingUser()) { <p keanuFieldError role="alert" [id]="id + '-user-error'">{{ copy().required }}</p> }
        </div>
        <div class="keanu-field">
          <label class="keanu-field-label" [for]="id + '-password'">{{ copy().password }}</label>
          <keanu-password-field class="keanu-login-page-secret" [disabled]="busy()" [(visible)]="visible"
            [showLabel]="copy().showPassword" [hideLabel]="copy().hidePassword">
            <input #secret [id]="id + '-password'" type="password" required [disabled]="busy()"
              class="keanu-input" autocomplete="current-password" autocapitalize="none" spellcheck="false" (keydown)="enter($event, account, secret)"
              [attr.aria-invalid]="missingPassword() || null" [attr.aria-describedby]="missingPassword() ? id + '-password-error' : null"
              (input)="secret.value && missingPassword.set(false)" />
          </keanu-password-field>
          @if (missingPassword()) { <p keanuFieldError role="alert" [id]="id + '-password-error'">{{ copy().required }}</p> }
        </div>
        <div class="keanu-login-page-actions">
          <button keanuButton type="button" class="keanu-button-primary" [icon]="busy() ? 'time' : 'arrow-forward'" icons="leading"
            [disabled]="busy() || !signIn.observed" (click)="submit(account, secret)">{{ busy() ? copy().busy : copy().signIn }}</button>
          @if (copy().reset && resetPassword.observed) {
            <button keanuButton class="keanu-button-plain" type="button" [disabled]="busy()" (click)="clearPassword(secret); resetPassword.emit()">{{ copy().reset }}</button>
          }
        </div>
      </div>
    </div>
    <div class="keanu-login-page-art"><ng-content /></div>
  `,
})
export class KeanuLoginPage {
  readonly copy = input.required<LoginPageCopy>();
  readonly busy = input(false);
  /** A safe, localized message. Never pass a raw server response. */
  readonly error = input<string>();
  @Output() readonly signIn = new EventEmitter<LoginCredentials>();
  @Output() readonly resetPassword = new EventEmitter<void>();
  protected readonly id = inject(_IdGenerator).getId('keanu-login-');
  protected readonly visible = signal(false);
  protected readonly missingUser = signal(false);
  protected readonly missingPassword = signal(false);

  protected clearPassword(secret: HTMLInputElement): void {
    secret.value = '';
    this.visible.set(false);
    this.missingPassword.set(false);
  }

  protected enter(event: KeyboardEvent, account: HTMLInputElement, secret: HTMLInputElement): void {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat) this.submit(account, secret);
  }

  protected submit(account: HTMLInputElement, secret: HTMLInputElement): void {
    if (this.busy() || !this.signIn.observed) return;
    const username = account.value.trim();
    const password = secret.value;
    this.missingUser.set(!username);
    this.missingPassword.set(!password);
    if (!username || !password) {
      (username ? secret : account).focus();
      return;
    }
    this.clearPassword(secret);
    this.signIn.emit({ username, password });
  }
}
