// The sidebar, ported from web/angular/ui/src/sidebar/sidebar.spec.ts.
import { act } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Sidebar, type SidebarItem, type SidebarSection } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const SECTIONS: readonly SidebarSection[] = [
  {
    label: 'Work',
    items: [
      { id: 'inbox', label: 'Inbox', icon: 'inbox', href: '/inbox', count: 12045 },
      { id: 'projects', label: 'Projects', icon: 'document', href: '/projects' },
    ],
  },
  { items: [{ id: 'settings', label: 'Settings', icon: 'settings', href: '/settings' }] },
];

/** An application with a router of its own: it takes the navigation and marks the item it went to. */
function Host({ visited }: { readonly visited: string[] }): ReactNode {
  const [current, setCurrent] = useState('projects');
  const [collapsed, setCollapsed] = useState(false);
  return (
    <>
      <Sidebar
        label="Main"
        sections={SECTIONS}
        current={current}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
        headingLevel={3}
        onNavigate={(item: SidebarItem, event) => {
          event.preventDefault();
          visited.push(item.id);
          setCurrent(item.id);
        }}
      />
      <output>{String(collapsed)}</output>
    </>
  );
}

function render(locale = 'en') {
  const visited: string[] = [];
  const result = renderWithUi(<Host visited={visited} />, { locale });
  const nav = result.container.querySelector<HTMLElement>('nav.keanu-sidebar')!;
  return { ...result, nav, visited, links: () => [...nav.querySelectorAll<HTMLAnchorElement>('a.keanu-sidebar-item')] };
}

describe('Sidebar', () => {
  it('renders in the element of the Angular component, which takes no box', () => {
    const { container, nav } = render();
    const host = container.querySelector<HTMLElement>('keanu-sidebar')!;
    expect(host.contains(nav)).toBe(true);
    expect(host.style.display).toBe('contents');
  });

  it('is a navigation named by its label, with a heading per named section and a link per item', () => {
    const { nav, links } = render();
    expect(nav.getAttribute('aria-label')).toBe('Main');
    const headings = [...nav.querySelectorAll('.keanu-sidebar-heading')];
    expect(headings.map((heading) => [heading.tagName, heading.textContent?.trim()])).toEqual([['H3', 'Work']]);
    expect(nav.querySelector('ul.keanu-sidebar-list')?.getAttribute('aria-labelledby')).toBe(headings[0]!.id);
    expect(nav.querySelectorAll('ul.keanu-sidebar-list')[1]?.hasAttribute('aria-labelledby')).toBe(false);
    expect(links().map((link) => link.getAttribute('href'))).toEqual(['/inbox', '/projects', '/settings']);
    expect(links().map((link) => link.querySelector('.keanu-sidebar-label')?.textContent?.trim())).toEqual(['Inbox', 'Projects', 'Settings']);
    expect(links()[0]!.querySelector('keanu-icon')).not.toBeNull();
  });

  it('keeps its section headings between levels 2 and 4', () => {
    const level = (headingLevel: number) => {
      const { container, unmount } = renderWithUi(<Sidebar label="Main" sections={SECTIONS} headingLevel={headingLevel} />);
      const tag = container.querySelector('.keanu-sidebar-heading')!.tagName;
      unmount();
      return tag;
    };
    expect([level(1), level(2), level(4), level(6)]).toEqual(['H2', 'H2', 'H4', 'H4']);
  });

  it('marks the current item only, by its id', () => {
    const { links } = render();
    expect(links().map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page', null]);
    act(() => links()[2]!.click());
    expect(links().map((link) => link.getAttribute('aria-current'))).toEqual([null, null, 'page']);
  });

  it('writes a count in the language of the page, inside the name of its link', () => {
    const { links } = render('it');
    expect(links()[0]!.querySelector('.keanu-sidebar-count')?.textContent?.trim()).toBe('12.045');
    expect(links()[1]!.querySelector('.keanu-sidebar-count')).toBeNull();
  });

  it('folds its labels with a toggle of one name, pressed while the labels show', () => {
    const { container, nav } = render();
    const toggle = nav.querySelector<HTMLButtonElement>('button.keanu-sidebar-toggle')!;
    expect(toggle.className).toBe('keanu-icon-button keanu-sidebar-toggle');
    expect(toggle.getAttribute('aria-label')).toBe('Labels of the menu');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.hasAttribute('aria-expanded')).toBe(false);
    expect(toggle.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-left');
    expect(nav.hasAttribute('data-collapsed')).toBe(false);
    act(() => toggle.click());
    expect(container.querySelector('output')?.textContent).toBe('true');
    expect(nav.getAttribute('data-collapsed')).toBe('');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Labels of the menu');
    expect(toggle.querySelector('svg')?.getAttribute('data-icon')).toBe('chevron-right');
  });

  it('keeps the same links and names folded: only the stylesheet hides the words', () => {
    const { nav, links } = render();
    const names = links().map((link) => link.textContent?.replace(/\s+/g, ' ').trim());
    act(() => nav.querySelector<HTMLButtonElement>('button.keanu-sidebar-toggle')!.click());
    expect(links().map((link) => link.textContent?.replace(/\s+/g, ' ').trim())).toEqual(names);
  });

  it('folds on its own when the application keeps no state', () => {
    const { container } = renderWithUi(<Sidebar label="Main" sections={SECTIONS} />);
    const nav = container.querySelector('nav')!;
    act(() => nav.querySelector<HTMLButtonElement>('button')!.click());
    expect(nav.hasAttribute('data-collapsed')).toBe(true);
  });

  it('tells the application which item was chosen, so a router can take the navigation', () => {
    const { links, visited } = render();
    act(() => links()[2]!.click());
    expect(visited).toEqual(['settings']);
  });

  it('draws each link with the application element given in renderLink, with the same props', () => {
    const { container } = renderWithUi(
      <Sidebar
        label="Main"
        sections={SECTIONS}
        current="inbox"
        renderLink={(props, item) => <a {...props} data-route={item.id} />}
      />,
    );
    const first = container.querySelector<HTMLAnchorElement>('a.keanu-sidebar-item')!;
    expect(first.getAttribute('data-route')).toBe('inbox');
    expect(first.getAttribute('href')).toBe('/inbox');
    expect(first.getAttribute('aria-current')).toBe('page');
    expect(first.querySelector('.keanu-sidebar-label')?.textContent).toBe('Inbox');
  });
});
