import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuFieldError } from './field-error';

describe('keanuFieldError', () => {
  @Component({
    imports: [KeanuFieldError],
    template: `<input aria-describedby="name-error" aria-label="Name" />
      <p id="name-error" keanuFieldError>{{ error() }}</p>`,
  })
  class Host {
    readonly error = signal('Write a name.');
  }

  it('keeps the explanation under the id the field points to, with an icon hidden from assistive technology', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const message = root.querySelector('#name-error')!;
    expect(message.querySelector('.keanu-field-explanation')?.textContent).toBe('Write a name.');
    expect(message.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(message.classList).toContain('keanu-field-error');
  });
});
