import { Component, LOCALE_ID, signal, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  KeanuCombobox, KeanuDatePicker, KeanuDateRangePicker, KeanuMultiselect, KeanuNumberInput, KeanuOtpInput,
  KeanuRangeSlider, KeanuSelect, KeanuSlider, KeanuTagInput, KeanuTimePicker, KeanuToggle, KeanuToggleGroup,
} from '../public-api';

@Component({
  imports: [KeanuNumberInput, KeanuCombobox],
  template: `<form>
    <div kNumberInput label="Crew" name="crew" [(value)]="crew" [disabled]="disabled()"></div>
    <div kCombobox label="Project" name="project" [config]="config()" [(value)]="project"></div>
  </form>`,
})
class Host {
  readonly crew = signal<number | null>(12);
  readonly disabled = signal(false);
  readonly config = signal({ options: [{ value: 'hf', label: 'Harbour' }] });
  readonly project = signal('');
}

it('updates parent signals and native form entries, keeping focus through external changes', async () => {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'it' }] });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
  const input = form.querySelector<HTMLInputElement>('input[type=number]')!;
  expect(input.value).toBe('12');
  form.querySelector<HTMLButtonElement>('[aria-label="Aumenta"]')!.click();
  await fixture.whenStable();
  expect(host.crew()).toBe(13);
  expect(new FormData(form).get('crew')).toBe('13');
  input.focus();
  host.crew.set(null);
  await fixture.whenStable();
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('');
  expect(new FormData(form).has('crew')).toBe(false);
  host.crew.set(20);
  host.disabled.set(true);
  await fixture.whenStable();
  expect(form.querySelector('input[type=number]:disabled')).not.toBeNull();
  expect(new FormData(form).has('crew')).toBe(false);
  host.disabled.set(false);
  await fixture.whenStable();
  expect(new FormData(form).get('crew')).toBe('20');
});

it('preserves a combobox draft across equivalent configs and updates the model on selection', async () => {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const host = fixture.componentInstance;
  const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
  const input = form.querySelector<HTMLInputElement>('[role=combobox]')!;
  input.focus();
  input.value = 'Har';
  input.dispatchEvent(new Event('input'));
  host.config.set({ options: [{ value: 'hf', label: 'Harbour' }] });
  await fixture.whenStable();
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('Har');
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  await fixture.whenStable();
  expect(host.project()).toBe('hf');
  expect(new FormData(form).get('project')).toBe('hf');
  host.project.set('');
  await fixture.whenStable();
  expect(input.value).toBe('');
});

it('disables native controls for every shared input, whether disabled via config or the host', () => {
  const fields: Type<unknown>[] = [
    KeanuSelect, KeanuCombobox, KeanuMultiselect, KeanuTagInput, KeanuNumberInput, KeanuOtpInput,
    KeanuDatePicker, KeanuDateRangePicker, KeanuTimePicker, KeanuSlider, KeanuRangeSlider, KeanuToggle, KeanuToggleGroup,
  ];
  for (const Field of fields) {
    const fixture = TestBed.createComponent(Field);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('label', 'Disabled');
    fixture.componentRef.setInput('config', { options: [{ value: 'a', label: 'A' }], disabled: true });
    fixture.detectChanges();
    expect(root.querySelector('input:disabled, button:disabled'), Field.name).not.toBeNull();
    expect(root.querySelector('input:enabled, button:enabled'), Field.name).toBeNull();
    fixture.destroy();
  }
});
