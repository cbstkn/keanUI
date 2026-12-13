import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Icons } from '../variants/variants';
import { KeanuEmptyState, type EmptyStateKind } from './empty-state';
import { KeanuFieldError } from './field-error';
import { KeanuProgress } from './progress';
import { KeanuSkeleton } from './skeleton';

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

describe('KeanuSkeleton', () => {
  @Component({ imports: [KeanuSkeleton], template: `<keanu-skeleton label="Loading the list" [rows]="rows()" />` })
  class Host {
    readonly rows = signal(3);
  }

  function render(rows: number) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.rows.set(rows);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('says what is loading and reserves its rows, hidden from assistive technology', () => {
    const root = render(4);
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Loading the list');
    const rows = root.querySelectorAll('.keanu-skeleton-row');
    expect(rows).toHaveLength(4);
    expect([...rows].every((row) => row.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('keeps between 1 and 12 rows', () => {
    expect(render(0).querySelectorAll('.keanu-skeleton-row')).toHaveLength(1);
    expect(render(40).querySelectorAll('.keanu-skeleton-row')).toHaveLength(12);
  });
});

describe('KeanuProgress', () => {
  @Component({ imports: [KeanuProgress], template: `<keanu-progress label="Uploading" [value]="value()" />` })
  class Host {
    readonly value = signal<number | null>(null);
  }

  it('names its bar, and leaves it indeterminate until it knows how far it is', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const bar = (fixture.nativeElement as HTMLElement).querySelector('progress')!;
    expect(bar.labels?.[0]?.textContent?.trim()).toBe('Uploading');
    expect(bar.hasAttribute('value')).toBe(false);
    fixture.componentInstance.value.set(40);
    fixture.detectChanges();
    expect([bar.getAttribute('value'), bar.getAttribute('max')]).toEqual(['40', '100']);
  });
});

describe('KeanuProgress percentage', () => {
  @Component({
    imports: [KeanuProgress],
    template: `<keanu-progress label="Uploading" [value]="value()" percentage />`,
  })
  class Host {
    readonly value = signal<number | null>(40);
  }

  it('shows how far it is in words where asked, hidden from assistive technology, which reads the bar', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const shown = root.querySelector('.keanu-progress-value');
    expect(shown?.textContent?.replace(/\s/g, '')).toBe('40%');
    expect(shown?.getAttribute('aria-hidden')).toBe('true');
    fixture.componentInstance.value.set(null);
    fixture.detectChanges();
    expect(root.querySelector('.keanu-progress-value')).toBeNull();
  });

  it('shows no percentage unless asked', () => {
    TestBed.overrideTemplate(Host, `<keanu-progress label="Uploading" [value]="value()" />`);
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.keanu-progress-value')).toBeNull();
  });
});

describe('keanuFieldError', () => {
  @Component({
    imports: [KeanuFieldError],
    template: `<input aria-describedby="name-error" aria-label="Name" />
      <p id="name-error" keanuFieldError>{{ error() }}</p>`,
  })
  class Host {
    readonly error = signal('Write a name.');
  }

  it('keeps the explanation under the id the field points to, with an icon hidden from assistive technology', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const message = root.querySelector('#name-error')!;
    expect(message.querySelector('.keanu-field-explanation')?.textContent).toBe('Write a name.');
    expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(message.classList).toContain('keanu-field-error');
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
