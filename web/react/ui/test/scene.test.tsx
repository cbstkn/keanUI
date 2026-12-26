import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AreaChart, Headline, Scene, Steps } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('Scene', () => {
  it('keeps its light out of the reading and its content in it', () => {
    const { container } = renderWithUi(<Scene layout="opening"><p>Orders</p></Scene>);
    const root = container.querySelector('keanu-scene.keanu-scene')!;
    expect(root.getAttribute('data-layout')).toBe('opening');
    expect(root.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.keanu-scene-content')?.textContent).toBe('Orders');
  });
});

describe('Headline', () => {
  it('reads both sentences as one heading of the chosen level', () => {
    const view = renderWithUi(<Headline level={1} heading="Every order in one place." quiet="You always know the next." lead="For small shops."><a href="/start">Start</a></Headline>);
    expect(view.getByRole('heading', { level: 1 }).textContent).toBe('Every order in one place. You always know the next.');
    expect(view.getByText('For small shops.')).toBeTruthy();
    expect(view.getByRole('link').closest('.keanu-headline-actions')).toBeTruthy();
  });

  it('leaves out what it was not given', () => {
    const { container } = renderWithUi(<Headline heading="The month" />);
    expect(container.querySelector('h2')?.textContent).toBe('The month');
    expect(container.querySelector('.keanu-headline-lead, .keanu-headline-quiet, .keanu-headline-actions')).toBeNull();
  });
});

const items = [{ id: 'gather', title: 'Gather', description: 'From everywhere' }, { id: 'queue', title: 'Queue' }, { id: 'follow', title: 'Follow' }];

describe('Steps', () => {
  it('chooses with a press or the arrows, moves the focus and names the panel', () => {
    const change = vi.fn();
    const view = renderWithUi(<Steps label="How it works" items={items} onValueChange={change}><p>Scene</p></Steps>);
    const tabs = view.getAllByRole('tab');
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(view.getByRole('tabpanel', { name: 'Gather' }).textContent).toBe('Scene');
    fireEvent.click(tabs[1]!);
    expect(view.getByRole('tabpanel', { name: 'Queue' })).toBeTruthy();
    fireEvent.keyDown(tabs[1]!, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(tabs[0]);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(change.mock.calls).toEqual([['queue'], ['gather']]);
  });

  it('lets the host own the choice', () => {
    const change = vi.fn();
    const view = renderWithUi(<Steps label="How it works" items={items} value="queue" onValueChange={change} />);
    fireEvent.click(view.getByRole('tab', { name: 'Follow' }));
    expect(change).toHaveBeenCalledWith('follow');
    expect(view.getByRole('tab', { name: 'Queue' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('AreaChart', () => {
  const points = [{ label: '1 Dec', value: 40 }, { label: '24 Dec', value: 2916 }];
  it('says in words what the shape shows', () => {
    const view = renderWithUi(<AreaChart label="Received" points={points} />);
    const root = view.getByRole('group', { name: 'Received' });
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.keanu-area-chart-summary')?.textContent).toBe('Lowest 40, highest 2,916, last 2,916');
    expect(root.querySelector('.keanu-area-chart-axis')?.textContent).toBe('1 Dec24 Dec');
  });

  it('takes the words of the application instead', () => {
    const view = renderWithUi(<AreaChart label="Received" points={points} summary="From €40 to €2,916" />);
    expect(view.getByText('From €40 to €2,916')).toBeTruthy();
  });
});
