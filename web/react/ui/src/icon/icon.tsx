/**
 * An icon of the `@keanui/design` set, drawn inline so it takes the colour of the text around it (`keanu-icon`).
 * Decoration by default; with a `label` it is an image with that name, for an icon that is the only label of what it
 * sits in. A pure component: a server component may render it.
 */
import { iconPath, type IconName } from '@keanui/design';
import type { ReactElement } from 'react';

import { classes, host } from '../host.ts';

export interface IconProps {
  readonly name: IconName;
  readonly label?: string | undefined;
  /** The class of the part it is in (`keanu-status-icon`), after its own. */
  readonly className?: string | undefined;
}

export function Icon({ name, label, className }: IconProps): ReactElement {
  return host(
    'keanu-icon',
    { className: classes('keanu-icon-host', className) },
    <svg
      className="keanu-icon"
      viewBox="0 -960 960 960"
      fill="currentColor"
      focusable="false"
      data-icon={name}
      aria-hidden={label ? undefined : 'true'}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
    >
      <path d={iconPath(name)} />
    </svg>,
  );
}
