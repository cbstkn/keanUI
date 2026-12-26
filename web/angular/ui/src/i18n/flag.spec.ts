import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuFlag } from './flag';

describe('KeanuFlag', () => {
  @Component({ imports: [KeanuFlag], template: `<span kFlag code="it"></span><keanu-flag code="gb" />` })
  class Host {}

  it('draws a round flag for each language shipped, as decoration', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const flags = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.keanu-flag')];
    expect(flags.map((flag) => flag.getAttribute('data-flag'))).toEqual(['it', 'gb']);
    expect(flags.every((flag) => flag.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(flags.every((flag) => flag.querySelector('svg circle, svg clipPath'))).toBe(true);
  });
});
