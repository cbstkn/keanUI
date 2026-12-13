'use client';
import { cloneElement, type InputHTMLAttributes, type ReactElement, type ReactNode, useState } from 'react';

import { Button } from '../button/button.tsx';
import { classes, type DataAttributes, host } from '../host.ts';

export interface PasswordFieldProps extends DataAttributes {
  readonly showLabel: string;
  readonly hideLabel: string;
  readonly disabled?: boolean | undefined;
  readonly visible?: boolean | undefined;
  readonly onVisibleChange?: ((visible: boolean) => void) | undefined;
  readonly className?: string | undefined;
  readonly children: ReactElement<InputHTMLAttributes<HTMLInputElement>, 'input'>;
}

/**
 * Wrap one native password input. Its ref, label, autocomplete and form bindings stay on the original node.
 * Control visible and onVisibleChange to mask the field again on submission or reset.
 */
export function PasswordField({ showLabel, hideLabel, disabled = false, visible, onVisibleChange, className, children, ...data }: PasswordFieldProps): ReactNode {
  const [internal, reveal] = useState(false);
  const shown = !disabled && (visible ?? internal);
  function toggle() {
    if (visible === undefined) reveal(!shown);
    onVisibleChange?.(!shown);
  }
  return host('keanu-password-field', { ...data, className: classes('keanu-password-field', className) },
    cloneElement(children, { type: shown ? 'text' : 'password' }),
    <Button className="keanu-button-plain keanu-icon-button" type="button" disabled={disabled} icons="only"
      icon={shown ? 'visibility-off' : 'visibility'} onClick={toggle}>
      {shown ? hideLabel : showLabel}
    </Button>,
  );
}
