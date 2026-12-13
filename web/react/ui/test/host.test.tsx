// The elements of the set take the data attributes an application puts on them, as the Angular elements do: a
// gallery marks a page header for the first viewport (`data-first-view`) and finds a part by `data-gallery`.
import { afterEach, describe, expect, it } from 'vitest';

import { EmptyState } from '../src/states/empty-state.tsx';
import { PageHeader } from '../src/layout/page-header.tsx';
import { Progress } from '../src/states/progress.tsx';
import { Skeleton } from '../src/states/skeleton.tsx';
import { StatusChip } from '../src/status/status-chip.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('the elements of the set', () => {
  const marks = { 'data-first-view': 'status', 'data-gallery': 'sample' } as const;
  const cases = [
    ['keanu-page-header', <PageHeader key="header" title="Projects" {...marks} />],
    ['keanu-empty-state', <EmptyState key="empty" {...marks} />],
    ['keanu-status-chip', <StatusChip key="chip" tone="positive" {...marks}>Active</StatusChip>],
    ['keanu-skeleton', <Skeleton key="skeleton" label="Loading" {...marks} />],
    ['keanu-progress', <Progress key="progress" label="Uploading" {...marks} />],
  ] as const;

  it.each(cases)('%s takes the data attributes it is given', (tag, element) => {
    const { container } = renderWithUi(element);
    const host = container.querySelector(tag)!;
    expect([host.getAttribute('data-first-view'), host.getAttribute('data-gallery')]).toEqual(['status', 'sample']);
  });

  it('keeps its own state attributes over the ones it is given', () => {
    const { container } = renderWithUi(<PageHeader title="Projects" layout="stacked" {...{ 'data-layout': 'inline' }} />);
    expect(container.querySelector('keanu-page-header')!.getAttribute('data-layout')).toBe('stacked');
  });
});
