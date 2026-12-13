import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { StrictMode } from 'react';
import { expect, it, vi } from 'vitest';

import { SegmentedControl, UiProvider, useForm, useSegmentedField } from '../src/index.ts';

const save = vi.fn();

function Contact() {
  const form = useForm({ defaultValues: { contact: { email: '' }, view: 'list' } });
  const choice = useSegmentedField(form, 'view');
  return <form noValidate onSubmit={form.handleSubmit(save)}>
    <label>Email<input {...form.field('contact.email', {
      required: 'Enter an email',
      validate: async value => value.includes('@') || 'Check the address',
    }, 'hint')} /></label>
    <p id="hint">Work address</p>
    {form.error('contact.email')}
    <SegmentedControl label="View" options={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }]} {...choice} />
    <button type="submit">Save</button>
    <button type="button" onClick={() => form.reset()}>Reset</button>
    <button type="button" onClick={() => form.setError('contact.email', { message: 'Already used' })}>Reject</button>
  </form>;
}

it('links hints and nested validation errors, revalidates and resets native and segmented controls', async () => {
  const user = userEvent.setup();
  render(<StrictMode><UiProvider><Contact /></UiProvider></StrictMode>);
  const email = screen.getByLabelText('Email');
  expect(email.getAttribute('aria-invalid')).toBeNull();
  expect(email.getAttribute('aria-describedby')).toBe('hint');
  await user.click(screen.getByText('Save'));
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('Enter an email');
  expect(email.getAttribute('aria-describedby')).toBe('hint ' + alert.id);
  expect(email.getAttribute('aria-invalid')).toBe('true');
  await waitFor(() => expect(document.activeElement).toBe(email));
  expect(save).not.toHaveBeenCalled();
  await user.type(email, 'test');
  await screen.findByText('Check the address');
  await user.type(email, '@example.invalid');
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  await user.click(screen.getByLabelText('Board'));
  await user.click(screen.getByText('Save'));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0]?.[0]).toEqual({ contact: { email: 'test@example.invalid' }, view: 'board' });
  await user.click(screen.getByText('Reject'));
  await screen.findByText('Already used');
  await user.click(screen.getByText('Reset'));
  expect(screen.queryByRole('alert')).toBeNull();
  expect((email as HTMLInputElement).value).toBe('');
  expect((screen.getByLabelText('List') as HTMLInputElement).checked).toBe(true);
});

it('keeps form instances separate and handles validation on blur', async () => {
  render(<UiProvider><Contact /><Contact /></UiProvider>);
  const fields = screen.getAllByLabelText('Email');
  fields.forEach(field => fireEvent.blur(field));
  const alerts = await screen.findAllByRole('alert');
  expect(alerts).toHaveLength(2);
  expect(alerts[0]!.id).not.toBe(alerts[1]!.id);
});

function Choice() {
  const form = useForm({ defaultValues: { view: '' } });
  const choice = useSegmentedField(form, 'view', { required: 'Choose a view' });
  return <form noValidate onSubmit={form.handleSubmit(() => undefined)}>
    <SegmentedControl label="View" options={[{ value: 'list', label: 'List', disabled: true }, { value: 'board', label: 'Board' }]} {...choice} />
    {form.error('view')}
    <button type="submit">Save</button>
  </form>;
}

it('links the group error and focuses the first enabled option on submit', async () => {
  const user = userEvent.setup();
  render(<UiProvider><Choice /></UiProvider>);
  await user.click(screen.getByText('Save'));
  const alert = await screen.findByRole('alert');
  const group = screen.getByRole('radiogroup');
  expect(group.getAttribute('aria-invalid')).toBe('true');
  expect(group.getAttribute('aria-describedby')).toBe(alert.id);
  const enabled = screen.getByLabelText('Board');
  await waitFor(() => expect(document.activeElement).toBe(enabled));
  await user.click(enabled);
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(group.hasAttribute('aria-invalid')).toBe(false);
});

function pendingCheck() {
  let resolve!: (value: boolean) => void;
  const promise = new Promise<boolean>(finish => { resolve = finish; });
  return { promise, resolve };
}

it('combines standard, custom and remote rules and exposes pending field validation', async () => {
  const availability = pendingCheck();
  const check = vi.fn(() => availability.promise);
  function Account() {
    const form = useForm({ defaultValues: { name: '' }, mode: 'onBlur' });
    return <form noValidate onSubmit={form.handleSubmit(() => undefined)}>
      <label>Name<input {...form.field('name', {
        required: 'Enter a name',
        validate: { reserved: value => value !== 'root' || 'Reserved name', available: async () => await check() || 'Already taken' },
      })} /></label>
      {form.error('name')}
      <button type="button" onClick={() => form.reset()}>Reset</button>
    </form>;
  }
  render(<UiProvider><Account /></UiProvider>);
  const input = screen.getByLabelText('Name');
  fireEvent.blur(input);
  await screen.findByText('Enter a name');
  fireEvent.change(input, { target: { value: 'root' } });
  fireEvent.blur(input);
  await screen.findByText('Reserved name');
  expect(check).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'reader' } });
  fireEvent.blur(input);
  await waitFor(() => expect(input.getAttribute('aria-busy')).toBe('true'));
  availability.resolve(false);
  await screen.findByText('Already taken');
  const error = screen.getByRole('alert');
  expect(input.hasAttribute('aria-busy')).toBe(false);
  expect(input.getAttribute('aria-describedby')).toBe(error.id);
  fireEvent.click(screen.getByText('Reset'));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(input.hasAttribute('aria-invalid')).toBe(false);
});

it('marks a segmented group as busy until its custom rule resolves', async () => {
  const allowed = pendingCheck();
  function View() {
    const form = useForm({ defaultValues: { view: 'list' } });
    const field = useSegmentedField(form, 'view', { validate: async () => await allowed.promise || 'Unavailable' });
    return <form onSubmit={form.handleSubmit(() => undefined)}>
      <SegmentedControl label="View" options={[{ value: 'list', label: 'List' }, { value: 'board', label: 'Board' }]} {...field} />
      {form.error('view')}
      <button type="submit">Save</button>
    </form>;
  }
  render(<UiProvider><View /></UiProvider>);
  const group = screen.getByRole('radiogroup');
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(group.getAttribute('aria-busy')).toBe('true'));
  allowed.resolve(false);
  await screen.findByText('Unavailable');
  expect(group.hasAttribute('aria-busy')).toBe(false);
});
