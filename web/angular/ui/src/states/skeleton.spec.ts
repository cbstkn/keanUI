import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSkeleton } from './skeleton';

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
