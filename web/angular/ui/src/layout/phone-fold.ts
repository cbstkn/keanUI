import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Directive, ElementRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';

/**
 * A disclosure that only a phone folds: filters, an explanation, a history that would
 * push the story of a screen out of the first phone view. Under 600 px it starts
 * closed; on a wider screen it is open, and it opens when the screen widens (a phone
 * turned on its side), where the `phone-fold()` mixin may hide its summary. Resizing never
 * closes it. A workspace menu also closes on navigation or Escape on a phone.
 */
@Directive({ selector: 'details[kPhoneFold], details[keanuPhoneFold]' })
export class KeanuPhoneFold {
  constructor() {
    const details = inject<ElementRef<HTMLDetailsElement>>(ElementRef).nativeElement;
    let narrow = false;
    inject(BreakpointObserver)
      .observe(Breakpoints.XSmall)
      .pipe(takeUntilDestroyed())
      .subscribe(({ matches: phone }) => {
        narrow = phone;
        if (!phone) details.open = true;
      });
    if (!details.classList.contains('keanu-workspace-menu')) return;
    fromEvent<KeyboardEvent>(details, 'keydown').pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!narrow || !details.open || event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      details.open = false;
      details.querySelector('summary')?.focus();
    });
    fromEvent<MouseEvent>(details, 'click').pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!narrow || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('.keanu-sidebar-item')) details.open = false;
    });
  }
}
