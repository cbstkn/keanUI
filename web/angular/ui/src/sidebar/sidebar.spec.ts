import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSidebar, type SidebarItem, type SidebarSection } from './sidebar';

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

@Component({
  imports: [KeanuSidebar],
  template: `<keanu-sidebar label="Main" [sections]="sections" [current]="current()" [(collapsed)]="collapsed" headingLevel="3" (navigate)="went($event)" />`,
})
class Host {
  readonly sections = SECTIONS;
  readonly current = signal('projects');
  readonly collapsed = signal(false);
  readonly visited: string[] = [];
  went(event: { item: SidebarItem; event: MouseEvent }): void {
    event.event.preventDefault();
    this.visited.push(event.item.id);
  }
}

async function render(locale = 'en') {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const nav = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('nav.keanu-sidebar')!;
  return { fixture, nav, host: fixture.componentInstance, links: () => [...nav.querySelectorAll<HTMLAnchorElement>('a.keanu-sidebar-item')] };
}

describe('KeanuSidebar', () => {
  it('is a navigation named by its label, with a heading per named section and a link per item', async () => {
    const { nav, links } = await render();
    expect(nav.getAttribute('aria-label')).toBe('Main');
    const headings = [...nav.querySelectorAll('.keanu-sidebar-heading')];
    expect(headings.map((heading) => [heading.tagName, heading.textContent?.trim()])).toEqual([['H3', 'Work']]);
    expect(nav.querySelector('ul.keanu-sidebar-list')?.getAttribute('aria-labelledby')).toBe(headings[0]!.id);
    expect(links().map((link) => link.getAttribute('href'))).toEqual(['/inbox', '/projects', '/settings']);
    expect(links().map((link) => link.querySelector('.keanu-sidebar-label')?.textContent?.trim())).toEqual(['Inbox', 'Projects', 'Settings']);
    expect(links()[0]!.querySelector('keanu-icon')).not.toBeNull();
  });

  it('marks the current item only, by its id', async () => {
    const { fixture, links, host } = await render();
    expect(links().map((link) => link.getAttribute('aria-current'))).toEqual([null, 'page', null]);
    host.current.set('settings');
    await fixture.whenStable();
    expect(links().map((link) => link.getAttribute('aria-current'))).toEqual([null, null, 'page']);
  });

  it('writes a count in the language of the page, inside the name of its link', async () => {
    const { links } = await render('it');
    expect(links()[0]!.querySelector('.keanu-sidebar-count')?.textContent?.trim()).toBe('12.045');
    expect(links()[1]!.querySelector('.keanu-sidebar-count')).toBeNull();
  });

  it('folds its labels with a toggle of one name, pressed while the labels show', async () => {
    const { fixture, nav, host } = await render();
    const toggle = nav.querySelector<HTMLButtonElement>('button.keanu-sidebar-toggle')!;
    expect(toggle.getAttribute('aria-label')).toBe('Labels of the menu');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.hasAttribute('aria-expanded')).toBe(false);
    expect(nav.hasAttribute('data-collapsed')).toBe(false);
    toggle.click();
    await fixture.whenStable();
    expect(host.collapsed()).toBe(true);
    expect(nav.hasAttribute('data-collapsed')).toBe(true);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Labels of the menu');
  });

  it('keeps the same links and names folded: only the stylesheet hides the words', async () => {
    const { fixture, links, host } = await render();
    const names = links().map((link) => link.textContent?.replace(/\s+/g, ' ').trim());
    host.collapsed.set(true);
    await fixture.whenStable();
    expect(links().map((link) => link.textContent?.replace(/\s+/g, ' ').trim())).toEqual(names);
  });

  it('tells the application which item was chosen, so a router can take the navigation', async () => {
    const { links, host } = await render();
    links()[2]!.click();
    expect(host.visited).toEqual(['settings']);
  });
});
