import { fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  Combobox, DatePicker, DateRangePicker, Multiselect, NumberInput, OtpInput, RangeSlider,
  Select, Slider, TagInput, TimePicker, Toggle, ToggleGroup, UiProvider,
} from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

it('preserves the initial uncontrolled value across StrictMode effect restarts and ignores later defaults', () => {
  const change = vi.fn();
  const field = (initial: number) => (
    <StrictMode><UiProvider><NumberInput label="Crew" defaultValue={initial} onValueChange={change} /></UiProvider></StrictMode>
  );
  const ui = render(field(12));
  const input = ui.getByRole('spinbutton') as HTMLInputElement;
  expect(input.value).toBe('12');
  fireEvent.click(ui.getByRole('button', { name: 'Increase' }));
  ui.rerender(field(25));
  expect(input.value).toBe('13');
  expect(change.mock.calls).toEqual([[13]]);
});

it('keeps the controlled value and form entry when the owner declines a change', () => {
  const change = vi.fn();
  const field = (value: number | null, disabled = false) => (
    <form><NumberInput label="Crew" name="crew" value={value} onValueChange={change} disabled={disabled} /></form>
  );
  const ui = renderWithUi(field(12));
  const input = ui.getByRole('spinbutton') as HTMLInputElement;
  const submitted = () => new FormData(ui.container.querySelector('form')!).get('crew');
  input.focus();
  fireEvent.input(input, { target: { value: '15' } });
  expect(change.mock.calls).toEqual([[15]]);
  expect(input.value).toBe('12');
  expect(submitted()).toBe('12');
  ui.rerender(field(16));
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('16');
  ui.rerender(field(null));
  expect(input.value).toBe('');
  expect(submitted()).toBeNull();
  ui.rerender(field(16, true));
  expect(submitted()).toBeNull();
  expect(change).toHaveBeenCalledOnce();
});

it('retains the focused editor and its draft across equivalent options, then calls the latest handler', () => {
  const first = vi.fn();
  const next = vi.fn();
  const field = (onValueChange: (value: string) => void) => (
    <Combobox label="Project" options={[{ value: 'hf', label: 'Harbour' }]} onValueChange={onValueChange} />
  );
  const ui = renderWithUi(field(first));
  const input = ui.getByRole('combobox') as HTMLInputElement;
  input.focus();
  fireEvent.input(input, { target: { value: 'Har' } });
  ui.rerender(field(next));
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe('Har');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(first).not.toHaveBeenCalled();
  expect(next.mock.calls).toEqual([['hf']]);
  expect(input.value).toBe('Harbour');
});

it('commits an accepted array value without remounting its editor and honours the provider locale', () => {
  function Host() {
    const [tags, setTags] = useState<readonly string[]>(['one']);
    return <form><TagInput label="Etichette" name="tag" value={tags} onValueChange={setTags} /></form>;
  }
  const ui = renderWithUi(<Host />, { locale: 'it' });
  const input = ui.getByRole('textbox');
  input.focus();
  fireEvent.input(input, { target: { value: 'two' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(document.activeElement).toBe(input);
  expect(new FormData(ui.container.querySelector('form')!).getAll('tag')).toEqual(['one', 'two']);
  fireEvent.click(ui.getByRole('button', { name: 'Rimuovi one' }));
  expect(new FormData(ui.container.querySelector('form')!).getAll('tag')).toEqual(['two']);
});

it('disables every input and action across the shared control family', () => {
  const fields = [Select, Combobox, Multiselect, TagInput, NumberInput, OtpInput, DatePicker, DateRangePicker,
    TimePicker, Slider, RangeSlider, Toggle, ToggleGroup];
  const ui = renderWithUi(<form>{fields.map((Field, i) =>
    <Field key={i} name={'field-' + i} disabled label="Disabled" options={[{ value: 'a', label: 'A' }]} />,
  )}</form>);
  const form = ui.container.querySelector('form')!;
  expect(form.children).toHaveLength(fields.length);
  for (const host of form.children) {
    expect(host.querySelector('input:disabled, button:disabled')).not.toBeNull();
    expect(host.querySelector('input:enabled, button:enabled')).toBeNull();
  }
  expect([...new FormData(form)]).toEqual([]);
});
