import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuCard } from './card';

@Component({
  imports: [KeanuCard],
  template: `
    <div keanuCard>North</div>
    <article keanuCard [surface]="surface()" padding="none" role="group" aria-label="Review" class="project" hidden>
      <strong>Project</strong>
    </article>
  `,
})
class Host {
  readonly surface = signal<'glass' | 'raised'>('glass');
}

describe('KeanuCard', () => {
  it('keeps the host, its semantics and content, and updates the chosen surface in place', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('div.keanu-card[data-surface="panel"][data-padding="standard"]')?.textContent).toBe('North');
    const card = host.querySelector('article.keanu-card.project[hidden][role="group"][aria-label="Review"]')!;
    expect(card.getAttribute('data-padding')).toBe('none');
    expect(card.getAttribute('data-surface')).toBe('glass');
    expect(card.querySelector(':scope > strong')?.textContent).toBe('Project');
    fixture.componentInstance.surface.set('raised');
    await fixture.whenStable();
    expect(card.getAttribute('data-surface')).toBe('raised');
  });
});
