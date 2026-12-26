/**
 * One thought in large type: `<Headline size="display" level={1} heading="Every order in one place." quiet="You always
 * know the next." lead="…"><Button className="keanu-button-primary">Start</Button></Headline>`. Both sentences are one
 * heading; `quiet` only stands back. The actions go inside. A working screen has a `PageHeader` instead.
 */
import type { HeadlineAlign, HeadlineLevel, HeadlineSize } from '@keanui/ui-core';
import type { ReactNode } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';

export type { HeadlineAlign, HeadlineLevel, HeadlineSize } from '@keanui/ui-core';

export interface HeadlineProps extends DataAttributes {
  readonly heading: string;
  /** A second sentence of the same heading, in a quieter ink. */
  readonly quiet?: string | undefined;
  /** One or two sentences under the heading. */
  readonly lead?: string | undefined;
  readonly size?: HeadlineSize | undefined;
  readonly align?: HeadlineAlign | undefined;
  /** The level of the heading in the page: 1 once, for its opening. */
  readonly level?: HeadlineLevel | undefined;
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

export function Headline({ heading, quiet, lead, size = 'section', align = 'start', level = 2, className, children, ...data }: HeadlineProps): ReactNode {
  const Heading = `h${level}` as const;
  return host(
    'keanu-headline',
    { ...data, className: classes('keanu-headline', className), 'data-size': size, 'data-align': align },
    <Heading className="keanu-headline-title">
      {heading}
      {quiet ? <> <span className="keanu-headline-quiet">{quiet}</span></> : null}
    </Heading>,
    lead ? <p className="keanu-headline-lead">{lead}</p> : null,
    children ? <div className="keanu-headline-actions">{children}</div> : null,
  );
}
