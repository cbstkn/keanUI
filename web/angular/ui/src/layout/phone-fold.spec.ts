import { BreakpointObserver, type BreakpointState } from '@angular/cdk/layout';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, concat, of } from 'rxjs';

import { KeanuPhoneFold } from './phone-fold';

@Component({
  imports: [KeanuPhoneFold],
  template: `<details keanuPhoneFold><summary>Filters</summary><p>State</p></details>`,
})
class Host {}

function render(phone: boolean) {
  const turns = new Subject<Pick<BreakpointState, 'matches'>>();
  const observe = vi.fn(() => concat(of({ matches: phone }), turns));
  TestBed.configureTestingModule({ providers: [{ provide: BreakpointObserver, useValue: { observe } }] });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const details = (fixture.nativeElement as HTMLElement).querySelector('details')!;
  return { details, observe, turn: (toPhone: boolean) => turns.next({ matches: toPhone }) };
}

describe('keanuPhoneFold', () => {
  it('watches the phone breakpoint, below 600 px', () => {
    expect(render(true).observe).toHaveBeenCalledWith('(max-width: 599.98px)');
  });

  it('starts folded on a phone', () => {
    expect(render(true).details.open).toBe(false);
  });

  it('is open on a wider screen', () => {
    expect(render(false).details.open).toBe(true);
  });

  it('opens when the phone turns on its side, where its summary may not be shown', () => {
    const { details, turn } = render(true);
    turn(false);
    expect(details.open).toBe(true);
  });

  it('never closes what is open: a window narrowed to a phone keeps it', () => {
    const { details, turn } = render(false);
    turn(true);
    expect(details.open).toBe(true);
  });
});
