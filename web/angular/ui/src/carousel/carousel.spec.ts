import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuCarousel } from './carousel';

@Component({
  imports: [KeanuCarousel],
  template: `<keanu-carousel label="Projects" [slides]="slides()" [(index)]="index" layout="compact" />`,
})
class Host {
  readonly index = signal(0);
  readonly slides = signal([
    { title: 'North', description: 'Project review', image: '/one.jpg', alt: 'The northern coast' },
    { title: 'East' },
    { title: 'South' },
  ]);
}

describe('KeanuCarousel', () => {
  it('updates the host, keeps focus at the end and reacts to a shorter list', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.keanu-carousel')!;
    expect(root.matches('[data-layout="compact"][aria-label="Projects"][aria-roledescription="carousel"]')).toBe(true);
    expect(root.querySelector('.keanu-card img')?.getAttribute('alt')).toBe('The northern coast');
    const next = root.querySelectorAll<HTMLButtonElement>('button.keanu-button')[1]!;
    expect(next.textContent?.trim()).toBe('Next slide');
    next.focus();
    next.click();
    await fixture.whenStable();
    expect(host.index()).toBe(1);
    expect(root.querySelector('[role="status"]')?.textContent).toContain('2 of 3');
    next.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }));
    await fixture.whenStable();
    expect(host.index()).toBe(2);
    expect(document.activeElement).toBe(next);
    expect(next.getAttribute('aria-disabled')).toBe('true');
    host.slides.set([{ title: 'West' }]);
    await fixture.whenStable();
    expect(root.querySelector('.keanu-carousel-title')?.textContent).toBe('West');
    expect(root.querySelector('button')).toBeNull();
    host.slides.set([]);
    await fixture.whenStable();
    expect(root.hasAttribute('role')).toBe(false);
  });

  it('also works without a bound index and ignores vertical touch gestures', async () => {
    const fixture = TestBed.createComponent(KeanuCarousel);
    fixture.componentRef.setInput('label', 'Projects');
    fixture.componentRef.setInput('slides', [{ title: 'North' }, { title: 'East' }]);
    await fixture.whenStable();
    const slide = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.keanu-carousel-slide')!;
    const touch = (type: 'touchstart' | 'touchend', clientX: number, clientY: number) => {
      const event = new Event(type, { bubbles: true });
      const name = type === 'touchstart' ? 'touches' : 'changedTouches';
      slide.dispatchEvent(Object.assign(event, { [name]: [{ clientX, clientY }] }));
    };
    touch('touchstart', 120, 10);
    touch('touchend', 45, 110);
    expect(fixture.componentInstance.index()).toBe(0);
    touch('touchstart', 120, 10);
    touch('touchend', 45, 15);
    expect(fixture.componentInstance.index()).toBe(1);
  });
});
