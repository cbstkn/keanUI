import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Icons } from '../variants/variants';
import { KeanuEmptyState, type EmptyStateKind } from './empty-state';

describe('KeanuEmptyState', () => {
  @Component({
    imports: [KeanuEmptyState],
    template: `<keanu-empty-state [kind]="kind()" [title]="title()"><button type="button">Add</button></keanu-empty-state>`,
  })
  class Host {
    readonly kind = signal<EmptyStateKind>('first-use');
    readonly title = signal('');
  }

  function render(kind: EmptyStateKind, title = '') {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.kind.set(kind);
    fixture.componentInstance.title.set(title);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    return {
      root,
      heading: root.querySelector('h2')?.textContent?.trim(),
      help: root.querySelector('p')?.textContent?.trim(),
    };
  }

  it.each([
    ['first-use', 'Start here', 'Add the first item to get started.'],
    ['filtered-empty', 'No results for these filters', 'Change or clear the filters to see more results.'],
    ['no-permission', 'Access not available', 'Ask whoever manages this area for access.'],
    ['no-data', 'Nothing here yet', 'There is nothing to show here yet.'],
  ] as const)('tells an empty list of kind %s apart from the others', (kind, heading, help) => {
    expect(render(kind)).toMatchObject({ heading, help });
  });

  it('takes the words of the screen when it gives a title, and keeps what goes with it', () => {
    const { root, heading, help } = render('first-use', 'No projects yet');
    expect(heading).toBe('No projects yet');
    expect(help).toBeUndefined();
    expect(root.querySelector('section button')?.textContent).toBe('Add');
  });

  it('draws the icon of its kind, hidden from assistive technology', () => {
    const icon = render('no-permission').root.querySelector('svg')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.getAttribute('data-icon')).toBe('lock');
  });
});

describe('KeanuEmptyState heading level', () => {
  @Component({
    imports: [KeanuEmptyState],
    template: `<keanu-empty-state kind="no-data" [headingLevel]="level()" />`,
  })
  class Host {
    readonly level = signal<number | undefined>(undefined);
  }

  it('is a level 2 heading unless the page gives the level of its place, from 2 to 4', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const heading = () => root.querySelector('h2, h3, h4, h5, h6, [role=heading]');
    expect(heading()?.tagName).toBe('H2');
    for (const [level, tag] of [[3, 'H3'], [4, 'H4'], [2, 'H2'], [1, 'H2'], [6, 'H4']] as const) {
      fixture.componentInstance.level.set(level);
      fixture.detectChanges();
      expect(heading()?.tagName).toBe(tag);
      expect(heading()?.textContent?.trim()).toBe('Nothing here yet');
    }
  });
});

describe('KeanuEmptyState variants', () => {
  @Component({
    imports: [KeanuEmptyState],
    template: `<keanu-empty-state kind="no-data" [icons]="icons()" density="compact" />`,
  })
  class Host {
    readonly icons = signal<Icons | undefined>(undefined);
  }

  it('draws the icon of its kind unless icons="none", and takes a density for its padding', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const empty = (fixture.nativeElement as HTMLElement).querySelector('keanu-empty-state')!;
    expect(empty.querySelector('svg')?.getAttribute('data-icon')).toBe('inbox');
    expect(empty.getAttribute('data-keanu-density')).toBe('compact');
    fixture.componentInstance.icons.set('none');
    fixture.detectChanges();
    expect(empty.querySelector('svg')).toBeNull();
    expect(empty.querySelector('h2')?.textContent?.trim()).toBe('Nothing here yet');
  });
});
