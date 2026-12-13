import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { iconPath, type IconName } from '@keanui/design';

import { KeanuIcon } from './icon';

@Component({ imports: [KeanuIcon], template: `<keanu-icon [name]="name()" [label]="label()" />` })
class Host {
  readonly name = signal<IconName>('close');
  readonly label = signal<string | undefined>(undefined);
}

describe('KeanuIcon', () => {
  it('draws an icon of the design set in the colour of the text, as decoration', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 -960 960 960');
    expect(svg.classList).toContain('keanu-icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(iconPath('close'));
  });

  it('is an image with a name when it is the only label of what it sits in', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.label.set('Close');
    fixture.detectChanges();
    const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Close');
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
  });
});
