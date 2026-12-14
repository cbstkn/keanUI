import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuProgress } from './progress';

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
