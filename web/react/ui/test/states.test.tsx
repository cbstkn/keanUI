// The states of a region, ported from web/angular/ui/src/states/states.spec.ts: the empty state, the skeleton, the
// progress bar and the error of a field.
import { render, screen } from '@testing-library/react';
import { CATALOGUES } from '@keanui/ui-core';
import { afterEach, describe, expect, it } from 'vitest';

import type { Icons } from '../src/index.ts';
import { EmptyState, type EmptyStateKind } from '../src/states/empty-state.tsx';
import { FieldError } from '../src/states/field-error.tsx';
import { Progress } from '../src/states/progress.tsx';
import { Skeleton } from '../src/states/skeleton.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('EmptyState', () => {
  function renderEmpty(kind: EmptyStateKind, title = '') {
    const { container } = renderWithUi(
      <EmptyState kind={kind} title={title}>
        <button type="button">Add</button>
      </EmptyState>,
    );
    return {
      root: container,
      heading: container.querySelector('h2')?.textContent?.trim(),
      help: container.querySelector('p')?.textContent?.trim(),
    };
  }

  it.each([
    ['first-use', 'Start here', 'Add the first item to get started.'],
    ['filtered-empty', 'No results for these filters', 'Change or clear the filters to see more results.'],
    ['no-permission', 'Access not available', 'Ask whoever manages this area for access.'],
    ['no-data', 'Nothing here yet', 'There is nothing to show here yet.'],
  ] as const)('tells an empty list of kind %s apart from the others', (kind, heading, help) => {
    expect(renderEmpty(kind)).toMatchObject({ heading, help });
  });

  it('takes the words of the screen when it gives a title, and keeps what goes with it', () => {
    const { root, heading, help } = renderEmpty('first-use', 'No projects yet');
    expect(heading).toBe('No projects yet');
    expect(help).toBeUndefined();
    expect(root.querySelector('section button')?.textContent).toBe('Add');
  });

  it('draws the icon of its kind, hidden from assistive technology', () => {
    const icon = renderEmpty('no-permission').root.querySelector('svg')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.getAttribute('data-icon')).toBe('lock');
  });

  it('is the element of the Angular empty state, part by part, with the words of its kind in a span', () => {
    const { container } = renderWithUi(<EmptyState />);
    const host = container.firstElementChild!;
    expect([host.tagName, host.getAttribute('class')]).toEqual(['KEANU-EMPTY-STATE', 'keanu-empty-state']);
    const body = host.firstElementChild!;
    expect([body.tagName, body.getAttribute('class')]).toEqual(['SECTION', 'keanu-empty-state-body']);
    expect([...body.children].map((child) => `${child.tagName.toLowerCase()}.${child.getAttribute('class')}`)).toEqual([
      'keanu-icon.keanu-icon-host keanu-empty-state-icon',
      'h2.keanu-empty-state-heading',
      'p.keanu-empty-state-help',
    ]);
    expect(body.querySelector('h2')?.innerHTML).toBe('<span>Start here</span>');
    expect(body.querySelector('svg')?.getAttribute('data-icon')).toBe('add');
  });

  it('takes an icon of the design set in place of the one of its kind', () => {
    const { container } = renderWithUi(<EmptyState kind="no-data" icon="search-off" />);
    expect(container.querySelector('svg')?.getAttribute('data-icon')).toBe('search-off');
  });

  it('speaks the language of its tree', () => {
    renderWithUi(<EmptyState kind="filtered-empty" />, { locale: 'it', messages: { 'keanu.empty.filtered.help': 'Own words.' } });
    expect(screen.getByRole('heading').textContent).toBe(CATALOGUES.it.translations['keanu.empty.filtered.title']);
    expect(document.querySelector('.keanu-empty-state-help')?.textContent).toBe('Own words.');
  });
});

describe('EmptyState heading level', () => {
  it('is a level 2 heading unless the page gives the level of its place, from 2 to 4', () => {
    const { container, rerender } = renderWithUi(<EmptyState kind="no-data" />);
    const heading = () => container.querySelector('h2, h3, h4, h5, h6, [role=heading]');
    expect(heading()?.tagName).toBe('H2');
    for (const [level, tag] of [[3, 'H3'], [4, 'H4'], [2, 'H2'], [1, 'H2'], [6, 'H4'], [Number.NaN, 'H2']] as const) {
      rerender(<EmptyState kind="no-data" headingLevel={level} />);
      expect(heading()?.tagName).toBe(tag);
      expect(heading()?.textContent?.trim()).toBe('Nothing here yet');
    }
  });
});

describe('EmptyState variants', () => {
  it('draws the icon of its kind unless icons="none", and takes a density for its padding', () => {
    const empty = (icons?: Icons) => <EmptyState kind="no-data" icons={icons} density="compact" />;
    const { container, rerender } = renderWithUi(empty());
    const host = container.querySelector('keanu-empty-state')!;
    expect(host.querySelector('svg')?.getAttribute('data-icon')).toBe('inbox');
    expect(host.getAttribute('data-keanu-density')).toBe('compact');
    rerender(empty('none'));
    expect(host.querySelector('svg')).toBeNull();
    expect(host.querySelector('h2')?.textContent?.trim()).toBe('Nothing here yet');
  });
});

describe('Skeleton', () => {
  const renderSkeleton = (rows?: number) => render(<Skeleton label="Loading the list" rows={rows} />).container;

  it('says what is loading and reserves its rows, hidden from assistive technology', () => {
    const root = renderSkeleton(4);
    const host = root.firstElementChild!;
    expect([host.tagName, host.getAttribute('class')]).toEqual(['KEANU-SKELETON', 'keanu-skeleton']);
    const status = root.querySelector('[role=status]')!;
    expect([status.textContent, status.getAttribute('aria-live')]).toEqual(['Loading the list', 'polite']);
    const rows = root.querySelectorAll('.keanu-skeleton-row');
    expect(rows).toHaveLength(4);
    expect([...rows].every((row) => row.tagName === 'DIV' && row.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('keeps between 1 and 12 rows, 3 unless asked', () => {
    expect(renderSkeleton().querySelectorAll('.keanu-skeleton-row')).toHaveLength(3);
    expect(renderSkeleton(0).querySelectorAll('.keanu-skeleton-row')).toHaveLength(1);
    expect(renderSkeleton(40).querySelectorAll('.keanu-skeleton-row')).toHaveLength(12);
  });
});

describe('Progress', () => {
  it('names its bar, and leaves it indeterminate until it knows how far it is', () => {
    const { container, rerender } = renderWithUi(<Progress label="Uploading" />);
    const bar = container.querySelector('progress')!;
    expect(bar.labels?.[0]?.textContent?.trim()).toBe('Uploading');
    expect(bar.hasAttribute('value')).toBe(false);
    expect(bar.getAttribute('class')).toBe('keanu-progress-bar');
    rerender(<Progress label="Uploading" value={40} />);
    expect([bar.getAttribute('value'), bar.getAttribute('max')]).toEqual(['40', '100']);
  });

  it('is the element of the Angular progress bar, part by part', () => {
    const { container } = renderWithUi(<Progress label="Uploading" value={40} percentage />);
    const host = container.firstElementChild!;
    expect([host.tagName, host.getAttribute('class')]).toEqual(['KEANU-PROGRESS', 'keanu-progress']);
    expect(host.innerHTML).toBe(
      '<label class="keanu-progress-field"><span class="keanu-progress-label"><span>Uploading</span><span class="keanu-progress-value" aria-hidden="true">40%</span></span><progress class="keanu-progress-bar" max="100" value="40"></progress></label>',
    );
  });
});

describe('Progress percentage', () => {
  it('shows how far it is in words where asked, hidden from assistive technology, which reads the bar', () => {
    const { container, rerender } = renderWithUi(<Progress label="Uploading" value={40} percentage />);
    const shown = container.querySelector('.keanu-progress-value');
    expect(shown?.textContent?.replace(/\s/g, '')).toBe('40%');
    expect(shown?.getAttribute('aria-hidden')).toBe('true');
    rerender(<Progress label="Uploading" value={null} percentage />);
    expect(container.querySelector('.keanu-progress-value')).toBeNull();
  });

  it('keeps the words between 0 and 100, in the digits of the locale', () => {
    const { container, rerender } = renderWithUi(<Progress label="Uploading" value={140} percentage />, { locale: 'it' });
    expect(container.querySelector('.keanu-progress-value')?.textContent?.replace(/\s/g, '')).toBe('100%');
    rerender(<Progress label="Uploading" value={Number.POSITIVE_INFINITY} percentage />);
    expect(container.querySelector('.keanu-progress-value')).toBeNull();
  });

  it('shows no percentage unless asked', () => {
    const { container } = renderWithUi(<Progress label="Uploading" value={40} />);
    expect(container.querySelector('.keanu-progress-value')).toBeNull();
  });
});

describe('FieldError', () => {
  it('keeps the explanation under the id the field points to, with an icon hidden from assistive technology', () => {
    const { container } = render(
      <>
        <input aria-describedby="name-error" aria-label="Name" />
        <FieldError render={<p />} id="name-error">
          Write a name.
        </FieldError>
      </>,
    );
    const message = container.querySelector('#name-error')!;
    expect(message.tagName).toBe('P');
    expect(message.querySelector('.keanu-field-explanation')?.textContent).toBe('Write a name.');
    expect(message.querySelector('keanu-icon')?.getAttribute('class')).toBe('keanu-icon-host keanu-field-error-icon');
    expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(message.querySelector('svg')?.getAttribute('data-icon')).toBe('error');
    expect(message.classList).toContain('keanu-field-error');
    expect(screen.getByRole('textbox', { name: 'Name' }).getAttribute('aria-describedby')).toBe('name-error');
  });

  it('is a paragraph unless given another element', () => {
    const { container } = render(<FieldError>Write a name.</FieldError>);
    expect(container.firstElementChild?.tagName).toBe('P');
  });
});
