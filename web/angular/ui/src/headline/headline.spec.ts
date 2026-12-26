import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuHeadline } from './headline';

@Component({
  imports: [KeanuHeadline],
  template: `
    <div kHeadline [level]="1" heading="Every order in one place." quiet="You always know the next." lead="For small shops."><a href="/start">Start</a></div>
    <div kHeadline heading="The month"></div>
  `,
})
class Host {}

describe('KeanuHeadline', () => {
  it('reads both sentences as one heading of the chosen level and leaves out what it was not given', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [first, second] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.keanu-headline')];
    expect(first!.querySelector('h1')?.textContent).toBe('Every order in one place. You always know the next.');
    expect(first!.querySelector('.keanu-headline-lead')?.textContent).toBe('For small shops.');
    expect(first!.querySelector('.keanu-headline-actions > a')).toBeTruthy();
    expect(second!.querySelector('h2')?.textContent).toBe('The month');
    expect(second!.querySelector('.keanu-headline-lead, .keanu-headline-quiet')).toBeNull();
  });
});
