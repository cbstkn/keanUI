import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuPageHeader, type PageHeaderLayout } from './page-header';

@Component({
  imports: [KeanuPageHeader],
  template: `<keanu-page-header title="Projects" context="North / Sample" description="Every project of the team."
    ><button type="button">New project</button></keanu-page-header
  >`,
})
class Host {
  readonly header = viewChild.required(KeanuPageHeader);
}

describe('KeanuPageHeader', () => {
  it('shows the title as the heading of the page, its context above and the actions beside it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toBe('Projects');
    expect(root.querySelector('.keanu-page-header-context')?.textContent).toBe('North / Sample');
    expect(root.querySelector('.keanu-page-header-description')?.textContent).toBe('Every project of the team.');
    expect(root.querySelector('.keanu-page-header-actions button')?.textContent).toBe('New project');
  });

  it('stands for the start of the page: its title takes the focus and comes into view', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const title = (fixture.nativeElement as HTMLElement).querySelector('h1')!;
    const scrolled = vi.fn();
    title.scrollIntoView = scrolled;

    const header = fixture.componentInstance.header();
    header.scrollIntoView({ block: 'nearest' });
    header.focus({ preventScroll: true });
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    expect(document.activeElement).toBe(title);
    // Reachable by a script only: the title is not a stop for the Tab key.
    expect(title.tabIndex).toBe(-1);
  });

  it('leaves out the context and the description it was not given', async () => {
    TestBed.overrideTemplate(Host, `<keanu-page-header title="Projects" />`);
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.keanu-page-header-context')).toBeNull();
    expect(root.querySelector('.keanu-page-header-description')).toBeNull();
  });
});

describe('KeanuPageHeader variants', () => {
  @Component({
    imports: [KeanuPageHeader],
    template: `<keanu-page-header title="Projects" [layout]="layout()" density="compact"><button type="button">New</button></keanu-page-header>`,
  })
  class Variants {
    readonly layout = signal<PageHeaderLayout>('inline');
  }

  it('puts the actions beside the title by default, and under it when stacked', async () => {
    const fixture = TestBed.createComponent(Variants);
    await fixture.whenStable();
    const header = (fixture.nativeElement as HTMLElement).querySelector('keanu-page-header')!;
    expect(header.getAttribute('data-layout')).toBe('inline');
    fixture.componentInstance.layout.set('stacked');
    await fixture.whenStable();
    expect(header.getAttribute('data-layout')).toBe('stacked');
  });

  it('takes a density for its spacing and its actions', async () => {
    const fixture = TestBed.createComponent(Variants);
    await fixture.whenStable();
    const header = (fixture.nativeElement as HTMLElement).querySelector('keanu-page-header')!;
    expect(header.getAttribute('data-keanu-density')).toBe('compact');
  });
});

describe('KeanuPageHeader on a phone', () => {
  @Component({
    imports: [KeanuPageHeader],
    template: `<keanu-page-header title="Projects" context="North" description="Every project." [phoneDetails]="details()" />`,
  })
  class Details {
    readonly details = signal(false);
  }

  it('leaves its context and description to a screen reader on a phone, unless asked to keep them shown', async () => {
    const fixture = TestBed.createComponent(Details);
    await fixture.whenStable();
    const header = (fixture.nativeElement as HTMLElement).querySelector('keanu-page-header')!;
    expect(header.hasAttribute('data-phone-details')).toBe(false);
    fixture.componentInstance.details.set(true);
    await fixture.whenStable();
    expect(header.hasAttribute('data-phone-details')).toBe(true);
    expect(header.querySelector('.keanu-page-header-context')?.textContent).toBe('North');
  });
});
