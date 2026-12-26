import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuScene } from './scene';

@Component({ imports: [KeanuScene], template: `<section kScene layout="opening" live><p>Orders</p></section>` })
class Host {}

describe('KeanuScene', () => {
  it('keeps the host, its light out of the reading and its content in it', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = (fixture.nativeElement as HTMLElement).querySelector('section.keanu-scene')!;
    expect(root.getAttribute('data-layout')).toBe('opening');
    expect(root.hasAttribute('data-live')).toBe(true);
    expect(root.querySelector('canvas')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.keanu-scene-content')?.textContent).toBe('Orders');
  });
});
