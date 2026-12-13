import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuCountdown } from './countdown';

@Component({
  imports: [KeanuCountdown],
  template: `<keanu-countdown [deadline]="deadline()" (elapsed)="elapsed = elapsed + 1" />`,
})
class Host {
  readonly deadline = signal(Date.now() + 3000);
  elapsed = 0;
}

describe('KeanuCountdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('counts the seconds left, then says the reader can try again', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const timer = () => root.querySelector('[role=timer]')?.textContent?.trim();
    expect(timer()).toBe('You can try again in 3 s.');
    // A timer is not read aloud each second; the end is.
    expect(root.querySelector('[role=timer]')?.getAttribute('aria-live')).toBe('off');
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(timer()).toBe('You can try again in 2 s.');
    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    expect(timer()).toBeUndefined();
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('You can try again now.');
    expect(fixture.componentInstance.elapsed).toBe(1);
  });

  it('says at once that a deadline already past is over', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.deadline.set(Date.now() - 1000);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role=status]')?.textContent?.trim()).toBe(
      'You can try again now.',
    );
    expect(fixture.componentInstance.elapsed).toBe(1);
  });
});
