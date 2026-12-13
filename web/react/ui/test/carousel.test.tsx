import { fireEvent } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { Carousel } from '../src/carousel/carousel.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const slides = [
  { title: 'North', description: 'Project review', image: '/one.jpg', alt: 'The northern coast' },
  { title: 'East', icon: 'document' },
  { title: 'South' },
] as const;

it('shows only the current slide, keeps focus on its controls and announces the position', () => {
  const change = vi.fn();
  const view = renderWithUi(<Carousel label="Projects" slides={slides} onIndexChange={change} />);
  const root = view.getByRole('group', { name: 'Projects' });
  expect(root.getAttribute('aria-roledescription')).toBe('carousel');
  expect(view.getByAltText('The northern coast').closest('.keanu-card')).toBeTruthy();
  expect(view.getByText('Project review')).toBeTruthy();
  expect(view.queryByText('East')).toBeNull();
  const next = view.getByRole('button', { name: 'Next slide' });
  expect(next.classList.contains('keanu-button')).toBe(true);
  next.focus();
  fireEvent.click(next);
  expect(view.getByText('East', { selector: 'strong' })).toBeTruthy();
  expect(root.querySelector('[data-icon="document"]')).toBeTruthy();
  expect(view.getByRole('status').textContent).toContain('2 of 3');
  fireEvent.keyDown(next, { key: 'End' });
  expect(view.getByText('South', { selector: 'strong' })).toBeTruthy();
  expect(document.activeElement).toBe(next);
  expect(next.getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(next);
  fireEvent.keyDown(next, { key: 'ArrowLeft', altKey: true });
  fireEvent.keyDown(next, { key: 'Home' });
  expect(change.mock.calls).toEqual([[1], [2], [0]]);
});

it('lets the host own the index and safely handles a shortened or empty collection', () => {
  const change = vi.fn();
  const view = renderWithUi(<Carousel label="Projects" slides={slides} index={1} onIndexChange={change} />);
  fireEvent.click(view.getByRole('button', { name: 'Previous slide' }));
  expect(change).toHaveBeenCalledWith(0);
  expect(view.getByText('East', { selector: 'strong' })).toBeTruthy();
  view.rerender(<Carousel label="Projects" slides={slides.slice(0, 1)} index={1} />);
  expect(view.getByText('North', { selector: 'strong' })).toBeTruthy();
  expect(view.queryByRole('button')).toBeNull();
  view.rerender(<Carousel label="Projects" slides={[]} />);
  expect(view.queryByRole('group')).toBeNull();
});

it('respects page scrolling and ignores cancelled swipes', () => {
  const view = renderWithUi(<Carousel label="Projects" slides={slides} />);
  const slide = view.getByText('North', { selector: 'strong' });
  const start = () => fireEvent.touchStart(slide, { touches: [{ clientX: 120, clientY: 10 }] });
  const end = (clientY: number) => fireEvent.touchEnd(slide, { changedTouches: [{ clientX: 45, clientY }] });
  start();
  end(110);
  start();
  fireEvent.touchCancel(slide);
  end(10);
  expect(view.getByText('North', { selector: 'strong' })).toBeTruthy();
  start();
  end(15);
  expect(view.getByText('East', { selector: 'strong' })).toBeTruthy();
});
