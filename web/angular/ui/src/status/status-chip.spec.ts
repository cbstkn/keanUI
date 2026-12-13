import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Icons } from '../variants/variants';
import { KeanuStatusChip, type StatusTone } from './status-chip';

@Component({
  imports: [KeanuStatusChip],
  template: `<keanu-status-chip [tone]="tone()">Waiting</keanu-status-chip>`,
})
class Host {
  readonly tone = signal<StatusTone>('attention');
}

describe('KeanuStatusChip', () => {
  it('shows the label it is given and exposes its tone on the host, for the colours of the brand', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const chip = (fixture.nativeElement as HTMLElement).querySelector('keanu-status-chip')!;
    expect(chip.getAttribute('data-tone')).toBe('attention');
    expect(chip.textContent?.trim()).toBe('Waiting');
    fixture.componentInstance.tone.set('positive');
    await fixture.whenStable();
    expect(chip.getAttribute('data-tone')).toBe('positive');
  });

  it('is text, not a control: nothing to tab to and no role of its own', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const chip = (fixture.nativeElement as HTMLElement).querySelector('keanu-status-chip')!;
    expect(chip.querySelector('button, a, [tabindex]')).toBeNull();
    expect(chip.getAttribute('role')).toBeNull();
  });
});

describe('KeanuStatusChip variants', () => {
  @Component({
    imports: [KeanuStatusChip],
    template: `<keanu-status-chip [tone]="tone()" [icons]="icons()" density="compact">Waiting</keanu-status-chip>`,
  })
  class Variants {
    readonly tone = signal<StatusTone>('attention');
    readonly icons = signal<Icons | undefined>(undefined);
  }

  function render(icons?: Icons) {
    const fixture = TestBed.createComponent(Variants);
    if (icons) fixture.componentInstance.icons.set(icons);
    fixture.detectChanges();
    const chip = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('keanu-status-chip')!;
    return { fixture, chip, label: chip.querySelector('.keanu-status-label')! };
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((container) => (container.innerHTML = '')));

  it('has no icon by default', () => {
    const { chip } = render();
    expect(chip.querySelector('svg')).toBeNull();
    expect(chip.getAttribute('data-keanu-density')).toBe('compact');
  });

  it('leads with the icon of its tone, as decoration, with icons="leading"', () => {
    const { fixture, chip, label } = render('leading');
    expect(chip.querySelector('svg')?.getAttribute('data-icon')).toBe('warning');
    expect(chip.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(label.classList.contains('keanu-visually-hidden')).toBe(false);
    fixture.componentInstance.tone.set('positive');
    fixture.detectChanges();
    expect(chip.querySelector('svg')?.getAttribute('data-icon')).toBe('check-circle');
  });

  it('shows only the icon with icons="only": the words stay for assistive technology and show in a tooltip on focus', async () => {
    const { chip, label } = render('only');
    expect(chip.querySelector('svg')?.getAttribute('data-icon')).toBe('warning');
    expect(label.classList.contains('keanu-visually-hidden')).toBe(true);
    expect(label.textContent?.trim()).toBe('Waiting');
    // The keyboard must reach the tooltip: the chip takes the focus only when its words are hidden.
    expect(chip.tabIndex).toBe(0);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    chip.focus();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Waiting');
  });
});
