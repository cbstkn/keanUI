/**
 * The error under a form field (`[keanuFieldError]`): `<FieldError id="name-error">Write a name.</FieldError>`, with
 * the field's `aria-describedby` pointing to its id. A paragraph unless `render` gives another element; the id stays
 * on it, so the field keeps its description. A pure component: a server component may render it.
 */
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';

import { classes, renderElement, type RenderProp } from '../host.ts';
import { Icon } from '../icon/icon.tsx';

export interface FieldErrorProps extends HTMLAttributes<HTMLElement> {
  readonly render?: RenderProp | undefined;
  readonly children?: ReactNode;
}

export function FieldError({ render, className, children, ...rest }: FieldErrorProps): ReactElement {
  return renderElement(render, 'p', {
    ...rest,
    className: classes('keanu-field-error', className),
    children: (
      <>
        <Icon className="keanu-field-error-icon" name="error" />
        <span className="keanu-field-explanation">{children}</span>
      </>
    ),
  });
}
