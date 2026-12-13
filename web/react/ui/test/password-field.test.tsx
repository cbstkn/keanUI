import { fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { PasswordField } from '../src/forms/password-field.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

it('reveals only the projected input and preserves its ref, value and event handlers', () => {
  const ref = createRef<HTMLInputElement>();
  const onChange = vi.fn();
  const ui = renderWithUi(
    <PasswordField showLabel="Show" hideLabel="Hide">
      <input ref={ref} type="password" autoComplete="new-password" onChange={onChange} />
    </PasswordField>,
  );
  const input = ref.current!;
  fireEvent.change(input, { target: { value: 'sample' } });
  expect(onChange).toHaveBeenCalledOnce();
  const button = ui.getByRole('button', { name: 'Show' });
  expect(button.getAttribute('type')).toBe('button');
  expect(button.classList.contains('keanu-button-plain')).toBe(true);
  fireEvent.click(button);
  expect(ui.getByRole('button', { name: 'Hide' })).toBe(button);
  expect(ref.current).toBe(input);
  expect(input.type).toBe('text');
  expect(input.value).toBe('sample');
  fireEvent.click(button);
  expect(input.type).toBe('password');
});

it('supports controlled visibility and masks while disabled', () => {
  const onVisibleChange = vi.fn();
  const field = (visible: boolean, disabled = false) => (
    <PasswordField showLabel="Show" hideLabel="Hide" visible={visible} disabled={disabled} onVisibleChange={onVisibleChange}>
      <input type="password" />
    </PasswordField>
  );
  const ui = renderWithUi(field(false));
  const input = ui.container.querySelector('input')!;
  fireEvent.click(ui.getByRole('button'));
  expect(onVisibleChange).toHaveBeenCalledWith(true);
  expect(input.type).toBe('password');
  ui.rerender(field(true));
  expect(input.type).toBe('text');
  ui.rerender(field(true, true));
  expect(input.type).toBe('password');
  expect(ui.getByRole('button').hasAttribute('disabled')).toBe(true);
});
