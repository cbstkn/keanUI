'use client';
/**
 * A region that chooses the icons of the buttons inside it (`KeanuIconsAround`): the page header for its actions. A
 * button's own `icons` wins; a region without a choice leaves it to the application.
 */
import type { Icons } from '@keanui/ui-core';
import { type ReactNode, useMemo } from 'react';

import { IconsContext } from '../provider/options.ts';

export function IconsAround({ icons, children }: { readonly icons: Icons | undefined; readonly children?: ReactNode }): ReactNode {
  const around = useMemo(() => ({ icons }), [icons]);
  return <IconsContext value={around}>{children}</IconsContext>;
}
