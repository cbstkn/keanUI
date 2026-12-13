'use client';
import type { CourtesyPageCopy, CourtesyStatus } from '@keanui/ui-core';
import type { ReactNode } from 'react';

import { Button } from '../button/button.tsx';
import { Card } from '../card/card.tsx';
import { type DataAttributes, host } from '../host.ts';
import { PageHeader } from '../layout/page-header.tsx';
import { StatusChip } from '../status/status-chip.tsx';

const icons = { 403: 'lock', 404: 'search-off', 500: 'error', 503: 'time', offline: 'offline' } as const;

export interface CourtesyPageProps extends DataAttributes {
  /** Optional supporting content outside the task, such as a Carousel or a SupportCode. */
  readonly children?: ReactNode;
  readonly copy: CourtesyPageCopy;
  readonly status: CourtesyStatus;
  readonly onAction?: (() => void) | undefined;
  readonly onSecondaryAction?: (() => void) | undefined;
}

/** Present an unavailable route with explicit recovery commands. The application owns the HTTP response. */
export function CourtesyPage({ children, copy, status, onAction, onSecondaryAction, ...data }: CourtesyPageProps): ReactNode {
  const label = status === 'offline' ? copy.offline : status;
  return host('keanu-courtesy-page', { ...data, className: 'keanu-courtesy-page', 'data-status': String(status) },
    <Card className="keanu-courtesy-page-panel" surface="raised" padding="none">
      <div className="keanu-courtesy-page-content">
        <strong className="keanu-courtesy-page-brand">{copy.brand}</strong>
        {label ? (
          <StatusChip tone={status === 500 ? 'critical' : status === 404 ? 'info' : 'attention'} icons="leading" icon={icons[status]}>
            {label}
          </StatusChip>
        ) : null}
        <PageHeader title={copy.heading} description={copy.description} phoneDetails />
        <div className="keanu-courtesy-page-actions">
          {copy.action ? <Button type="button" className="keanu-button-primary" icon="arrow-forward" icons="leading" disabled={!onAction} onClick={() => onAction?.()}>{copy.action}</Button> : null}
          {copy.secondaryAction ? <Button type="button" disabled={!onSecondaryAction} onClick={() => onSecondaryAction?.()}>{copy.secondaryAction}</Button> : null}
        </div>
      </div>
    </Card>,
    <div className="keanu-courtesy-page-art">{children}</div>,
  );
}
