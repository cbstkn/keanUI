import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSupportCode } from './support-code';

@Component({ imports: [KeanuSupportCode], template: `<keanu-support-code [code]="code()" />` })
class Host {
  readonly code = signal('GA-7F3A');
}

function render(code: string) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.code.set(code);
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('keanu-support-code code')!;
}

describe('KeanuSupportCode', () => {
  it('shows a short code whole, once, to everyone', () => {
    const code = render('GA-7F3A');
    expect(code.textContent).toBe('GA-7F3A');
    expect(code.getAttribute('aria-hidden')).toBeNull();
    expect(code.parentElement?.querySelector('.keanu-visually-hidden')).toBeNull();
  });

  it('shortens a long code on screen and gives the whole code to assistive technology', () => {
    const code = render('GA-3C7E19A0B5D2F846-0042');
    expect(code.textContent).toBe('GA-3…0042');
    expect(code.getAttribute('aria-hidden')).toBe('true');
    // Read by assistive technology, the reference is its label and the whole code.
    const reference = code.parentElement!;
    const read = Array.from(reference.querySelectorAll(':scope > :not([aria-hidden=true])'), (part) => part.textContent?.trim()).join(' ');
    expect(read).toBe('Support code GA-3C7E19A0B5D2F846-0042');
  });
});
