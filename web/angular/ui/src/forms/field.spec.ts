import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { KeanuField, KeanuSegmentedControl } from '../public-api';

@Component({
  imports: [ReactiveFormsModule, KeanuField, KeanuSegmentedControl],
  template: `<form [formGroup]="form">
    <label for="email">Email</label>
    <input id="email" aria-describedby="hint" formControlName="email" [keanuField]="{required:'Enter an email', email:'Check the address',reserved:'Reserved address',taken:'Already taken'}" />
    <p id="hint">Work address</p>
    <keanu-segmented-control label="View" [options]="views" formControlName="view" />
    <button type="submit">Save</button>
  </form>`,
})
class Host {
  readonly views = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }];
  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    view: new FormControl('list', { nonNullable: true }),
  });
}

it('links the message after submission, refreshes the error and removes it on reset', async () => {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const control = fixture.componentInstance.form.controls.email;
  const input = root.querySelector('input')!;
  expect(input.getAttribute('aria-describedby')).toBe('hint');
  expect(root.querySelector('[role=alert]')).toBeNull();
  root.querySelector('button')!.click();
  await fixture.whenStable();
  expect(input.getAttribute('aria-invalid')).toBe('true');
  const error = root.querySelector('[role=alert]')!;
  expect(error.textContent).toContain('Enter an email');
  expect(input.getAttribute('aria-describedby')).toBe('hint ' + error.id);
  control.setValue('bad');
  await fixture.whenStable();
  expect(error.textContent).toContain('Check the address');
  control.disable();
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')).toBeNull();
  control.enable();
  root.querySelector('form')!.reset();
  await fixture.whenStable();
  expect(input.getAttribute('aria-describedby')).toBe('hint');
  expect(input.hasAttribute('aria-invalid')).toBe(false);
  control.markAsTouched();
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Enter an email');
  control.setValue('test@example.invalid');
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')).toBeNull();
});

it('registers a value accessor supporting selection, touched state, disable and reset', async () => {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const control = fixture.componentInstance.form.controls.view;
  const radios = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[type=radio]');
  expect(radios[0]!.checked).toBe(true);
  radios[1]!.click();
  radios[1]!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  await fixture.whenStable();
  expect(control.value).toBe('board');
  expect(control.touched).toBe(true);
  control.disable();
  await fixture.whenStable();
  expect(radios[1]!.disabled).toBe(true);
  control.enable();
  control.reset();
  await fixture.whenStable();
  expect(radios[0]!.checked).toBe(true);
  expect(radios[1]!.disabled).toBe(false);
});

@Component({
  imports: [ReactiveFormsModule, KeanuField, KeanuSegmentedControl],
  template: `<keanu-segmented-control label="View" [options]="views" [formControl]="selection()"
    [keanuField]="{required:'Choose a view', denied:'Unavailable'}" />`,
})
class Replaceable {
  readonly views = [{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }];
  readonly selection = signal(new FormControl<string | null>(null, Validators.required));
}

it('links the radio group and releases the previous control when replaced or destroyed', async () => {
  const fixture = TestBed.createComponent(Replaceable);
  const host = fixture.componentInstance;
  const root = fixture.nativeElement as HTMLElement;
  await fixture.whenStable();
  const first = host.selection();
  first.markAsTouched();
  await fixture.whenStable();
  const group = root.querySelector('fieldset')!;
  expect(group.getAttribute('aria-invalid')).toBe('true');
  expect(group.getAttribute('aria-describedby')).toBe(root.querySelector('[role=alert]')!.id);
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Choose a view');
  const next = new FormControl<string | null>('board');
  host.selection.set(next);
  await fixture.whenStable();
  expect(group.hasAttribute('aria-invalid')).toBe(false);
  expect(group.hasAttribute('aria-describedby')).toBe(false);
  expect(root.querySelector('[role=alert]')).toBeNull();
  first.setErrors({ denied: true });
  next.markAsTouched();
  next.setErrors({ denied: true });
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Unavailable');
  next.reset();
  await fixture.whenStable();
  expect(root.querySelector('input:checked')).toBeNull();
  fixture.destroy();
  next.setValue('board');
});

function pendingCheck() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>(finish => { resolve = finish; });
  return { promise, resolve };
}

it('combines standard, custom and remote rules and exposes pending field validation', async () => {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  const control = fixture.componentInstance.form.controls.email;
  const input = root.querySelector('input')!;
  const availability = pendingCheck();
  control.addValidators(field => String(field.value).startsWith('root@') ? { reserved: true } : null);
  control.addAsyncValidators(async () => await availability.promise ? null : { taken: true });
  control.markAsTouched();
  control.setValue('bad');
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Check the address');
  control.setValue('root@example.invalid');
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Reserved address');
  control.setValue('reader@example.invalid');
  await fixture.whenStable();
  expect(input.getAttribute('aria-busy')).toBe('true');
  expect(root.querySelector('[role=alert]')).toBeNull();
  const status = firstValueFrom(control.statusChanges);
  availability.resolve(false);
  expect(await status).toBe('INVALID');
  await fixture.whenStable();
  const error = root.querySelector('[role=alert]')!;
  expect(input.hasAttribute('aria-busy')).toBe(false);
  expect(error.textContent).toContain('Already taken');
  expect(input.getAttribute('aria-describedby')).toBe('hint ' + error.id);
  control.reset();
  await fixture.whenStable();
  expect(root.querySelector('[role=alert]')).toBeNull();
});

it('marks a segmented group as busy until its custom rule resolves', async () => {
  const fixture = TestBed.createComponent(Replaceable);
  await fixture.whenStable();
  const control = fixture.componentInstance.selection();
  const root = fixture.nativeElement as HTMLElement;
  const allowed = pendingCheck();
  control.addAsyncValidators(async () => await allowed.promise ? null : { denied: true });
  control.markAsTouched();
  control.setValue('list');
  await fixture.whenStable();
  const group = root.querySelector('fieldset')!;
  expect(group.getAttribute('aria-busy')).toBe('true');
  const status = firstValueFrom(control.statusChanges);
  allowed.resolve(false);
  expect(await status).toBe('INVALID');
  await fixture.whenStable();
  expect(group.hasAttribute('aria-busy')).toBe(false);
  expect(root.querySelector('[role=alert]')!.textContent).toContain('Unavailable');
});
