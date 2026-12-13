import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { KeanuPasswordField } from './password-field';

@Component({
  imports: [KeanuPasswordField, ReactiveFormsModule],
  template: `
    <keanu-password-field showLabel="Show" hideLabel="Hide" [(visible)]="visible" [disabled]="disabled()">
      <input type="password" class="keanu-input" autocomplete="new-password" [formControl]="control" />
    </keanu-password-field>
  `,
})
class Host {
  readonly visible = signal(false);
  readonly disabled = signal(false);
  readonly control = new FormControl('sample');
}

it('keeps the original form control, masks during disable and supports external reset', () => {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const input = root.querySelector('input')!;
  const toggle = root.querySelector('button')!;
  expect(input.type).toBe('password');
  expect(toggle.type).toBe('button');
  expect(toggle.classList.contains('keanu-button-plain')).toBe(true);
  toggle.click();
  fixture.detectChanges();
  expect(input.type).toBe('text');
  expect(toggle.textContent).toContain('Hide');
  expect(fixture.componentInstance.visible()).toBe(true);
  input.value = 'changed';
  input.dispatchEvent(new Event('input'));
  expect(fixture.componentInstance.control.value).toBe('changed');
  fixture.componentInstance.disabled.set(true);
  fixture.detectChanges();
  expect(input.type).toBe('password');
  expect(toggle.disabled).toBe(true);
  fixture.componentInstance.visible.set(false);
  fixture.componentInstance.disabled.set(false);
  fixture.detectChanges();
  expect(root.querySelector('input')).toBe(input);
  expect(input.type).toBe('password');
  expect(input.value).toBe('changed');
});
