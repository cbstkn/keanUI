import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { tokens } from '@keanui/design';

import { KeanuDensity } from './density';

describe('KeanuDensity', () => {
  @Component({
    imports: [KeanuDensity],
    template: `
      <div keanuDensity id="brand"></div>
      <section [kDensity]="density()" id="region">
        <div keanuDensity id="inner"></div>
        <div keanuDensity="comfortable" id="own"></div>
      </section>
    `,
  })
  class Host {
    readonly density = signal<'compact' | 'standard' | 'comfortable' | undefined>('compact');
  }

  function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const read = (id: string) => {
      const element = root.querySelector<HTMLElement>(`#${id}`)!;
      return {
        density: element.getAttribute('data-keanu-density'),
        block: element.style.getPropertyValue('--keanu-control-padding-block'),
        inline: element.style.getPropertyValue('--keanu-control-padding-inline'),
        gap: element.style.getPropertyValue('--keanu-gap'),
        row: element.style.getPropertyValue('--keanu-row-height'),
      };
    };
    return { fixture, read };
  }

  it('leaves the density of the brand where none is chosen', () => {
    expect(render().read('brand')).toEqual({ density: null, block: '', inline: '', gap: '', row: '' });
  });

  it('sets the sizes of a density of @keanui/design on its region, for the controls inside', () => {
    const compact = tokens.density.compact;
    expect(render().read('region')).toEqual({
      density: 'compact',
      block: `${compact.controlPaddingBlock}px`,
      inline: `${compact.controlPaddingInline}px`,
      gap: `${compact.gap}px`,
      row: `${compact.rowHeight}px`,
    });
  });

  it('passes its density to what is inside, which may choose its own', () => {
    const { read, fixture } = render();
    expect(read('inner').density).toBe('compact');
    expect(read('own').density).toBe('comfortable');
    fixture.componentInstance.density.set(undefined);
    fixture.detectChanges();
    expect([read('region').density, read('inner').density]).toEqual([null, null]);
  });

  it('never makes a target smaller than 44 px: no density has a row under it', () => {
    for (const density of Object.values(tokens.density)) expect(density.rowHeight).toBeGreaterThanOrEqual(tokens.targetSize);
  });
});
