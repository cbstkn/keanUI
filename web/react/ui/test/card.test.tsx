import { render } from '@testing-library/react';
import { createRef } from 'react';
import { expect, it } from 'vitest';

import { Card } from '../src/index.ts';

it('defaults to a padded panel without adding semantics', () => {
  const { container } = render(<Card>North</Card>);
  const card = container.querySelector('div.keanu-card[data-surface="panel"][data-padding="standard"]')!;
  expect(card.textContent).toBe('North');
  expect(card.hasAttribute('role')).toBe(false);
});

it('keeps the host, its semantics, class names, ref and children', () => {
  const ref = createRef<HTMLElement>();
  const { container } = render(
    <Card render={<article className="project" />} className="draft" surface="glass" padding="none" ref={ref} hidden role="group" aria-label="Review">
      <strong>Project</strong>
    </Card>,
  );
  expect(ref.current).toBe(container.firstElementChild);
  expect(ref.current?.matches('article.keanu-card.project.draft[hidden][role="group"][aria-label="Review"]')).toBe(true);
  expect(ref.current?.getAttribute('data-surface')).toBe('glass');
  expect(ref.current?.getAttribute('data-padding')).toBe('none');
  expect(ref.current?.querySelector(':scope > strong')?.textContent).toBe('Project');
});
