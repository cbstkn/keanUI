import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Density } from '@keanui/design';

import type { Icons } from '../variants/variants';
import { KeanuFeedback } from './feedback';
import { KeanuMessages } from './messages';
import { KeanuNotice, type NoticeSurface, type NoticeTone } from './notice';

@Component({
  imports: [KeanuNotice],
  template: `<keanu-notice
    [tone]="tone()"
    [surface]="surface()"
    [message]="message()"
    [code]="code()"
    [dismissible]="dismissible()"
    (dismissed)="dismissed = dismissed + 1"
    ><button type="button">Try again</button></keanu-notice
  >`,
})
class Host {
  readonly tone = signal<NoticeTone>('info');
  readonly surface = signal<NoticeSurface>('inline');
  readonly message = signal('The list is up to date.');
  readonly code = signal<string | null>(null);
  readonly dismissible = signal(false);
  dismissed = 0;
}

function render(state: Partial<{ tone: NoticeTone; surface: NoticeSurface; code: string; dismissible: boolean }> = {}) {
  const fixture = TestBed.createComponent(Host);
  const host = fixture.componentInstance;
  if (state.tone) host.tone.set(state.tone);
  if (state.surface) host.surface.set(state.surface);
  if (state.code) host.code.set(state.code);
  if (state.dismissible) host.dismissible.set(true);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, host, root, notice: root.querySelector('keanu-notice')! };
}

describe('KeanuNotice', () => {
  it('exposes its tone and its surface on the host, for the styles', () => {
    const { notice } = render({ tone: 'warning', surface: 'banner' });
    expect([notice.getAttribute('data-tone'), notice.getAttribute('data-surface')]).toEqual(['warning', 'banner']);
  });

  it('says a message politely, and an error at once', () => {
    const polite = render({ tone: 'success' }).notice.querySelector('.keanu-notice-message')!;
    expect([polite.getAttribute('role'), polite.getAttribute('aria-live')]).toEqual(['status', 'polite']);
    expect(polite.textContent?.trim()).toBe('The list is up to date.');
    const urgent = render({ tone: 'error' }).notice.querySelector('.keanu-notice-message')!;
    expect([urgent.getAttribute('role'), urgent.getAttribute('aria-live')]).toEqual(['alert', 'assertive']);
  });

  it('draws an icon for its tone, hidden from assistive technology', () => {
    const icon = render({ tone: 'error' }).notice.querySelector('svg.keanu-notice-icon')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.querySelector('path')?.getAttribute('d')).toBeTruthy();
  });

  it('keeps the actions it is given', () => {
    const { notice } = render();
    expect(notice.querySelector('.keanu-notice-actions button')?.textContent).toBe('Try again');
  });

  it('shows the support code of a failure, with the way to copy it', () => {
    const { notice } = render({ tone: 'error', code: 'S-0123' });
    expect(notice.querySelector('keanu-support-code code')?.textContent).toBe('S-0123');
  });

  it('closes only when it may, and says so to whoever shows it', () => {
    expect(render().notice.querySelector('.keanu-notice-close')).toBeNull();
    const { notice, host } = render({ dismissible: true });
    const close = notice.querySelector<HTMLButtonElement>('.keanu-notice-close')!;
    expect(close.getAttribute('aria-label')).toBe('Close message');
    close.click();
    expect(host.dismissed).toBe(1);
  });

  it('in its page, shows only its actions while a floating message says the same failure', () => {
    TestBed.inject(KeanuFeedback).report('GET /a', {
      kind: 'unavailable',
      code: 'S-1',
      message: 'The list is up to date.',
      deadline: null,
    });
    const { notice } = render({ tone: 'error', code: 'S-1' });
    expect(notice.querySelector('.keanu-notice-message')).toBeNull();
    expect(notice.querySelector('.keanu-notice-actions button')).not.toBeNull();
  });

  it('in its page, stays quiet about a failure a floating message has already said', () => {
    TestBed.inject(KeanuFeedback).markAnnounced('S-1');
    const message = render({ tone: 'error', code: 'S-1' }).notice.querySelector('.keanu-notice-message')!;
    expect(message.textContent?.trim()).toBe('The list is up to date.');
    expect(message.getAttribute('role')).toBeNull();
    expect(message.getAttribute('aria-live')).toBeNull();
  });

  it('in its page, follows the floating message after it rendered: its words come back when the message leaves', async () => {
    const { fixture, notice } = render({ tone: 'error', code: 'S-1' });
    const feedback = TestBed.inject(KeanuFeedback);
    expect(notice.querySelector('.keanu-notice-message')).not.toBeNull();
    feedback.report('GET /a', { kind: 'unavailable', code: 'S-1', message: 'The list is up to date.', deadline: null });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(notice.querySelector('.keanu-notice-message'), 'while the message says it').toBeNull();
    feedback.dismissKind('unavailable');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(notice.querySelector('.keanu-notice-message'), 'after the message left').not.toBeNull();
  });

  it('in its page, stops speaking once a floating message has said the failure after it rendered', async () => {
    const { fixture, notice } = render({ tone: 'error', code: 'S-1' });
    expect(notice.querySelector('.keanu-notice-message')?.getAttribute('role')).toBe('alert');
    TestBed.inject(KeanuFeedback).markAnnounced('S-1');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(notice.querySelector('.keanu-notice-message')?.getAttribute('role')).toBeNull();
  });
});

describe('KeanuNotice variants', () => {
  @Component({
    imports: [KeanuNotice],
    template: `<keanu-notice
      tone="warning"
      surface="banner"
      message="Two rows were not saved."
      [heading]="heading()"
      [icons]="icons()"
      [density]="density()"
      dismissible
    />`,
  })
  class Variants {
    readonly heading = signal('');
    readonly icons = signal<Icons | undefined>(undefined);
    readonly density = signal<Density | undefined>(undefined);
  }

  function variants(state: Partial<{ heading: string; icons: Icons; density: Density }>) {
    const fixture = TestBed.createComponent(Variants);
    if (state.heading) fixture.componentInstance.heading.set(state.heading);
    if (state.icons) fixture.componentInstance.icons.set(state.icons);
    if (state.density) fixture.componentInstance.density.set(state.density);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('keanu-notice')!;
  }

  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((container) => (container.innerHTML = '')));

  it('has no title by default; with a heading it leads the message, and is said with it', () => {
    expect(variants({}).querySelector('.keanu-notice-heading')).toBeNull();
    const message = variants({ heading: 'Import incomplete' }).querySelector('.keanu-notice-message')!;
    expect(message.querySelector('.keanu-notice-heading')?.textContent?.trim()).toBe('Import incomplete');
    expect(message.getAttribute('role')).toBe('status');
    expect(message.textContent?.replace(/\s+/g, ' ').trim()).toBe('Import incomplete Two rows were not saved.');
  });

  it('draws the icon of its tone unless icons="none"', () => {
    expect(variants({}).querySelector('.keanu-notice-icon')).not.toBeNull();
    expect(variants({ icons: 'leading' }).querySelector('.keanu-notice-icon')).not.toBeNull();
    expect(variants({ icons: 'none' }).querySelector('.keanu-notice-icon')).toBeNull();
    // A notice is words: asked for its icon alone, it keeps them.
    const only = variants({ icons: 'only' });
    expect([only.querySelector('.keanu-notice-icon') !== null, only.querySelector('.keanu-notice-message')?.textContent?.trim()]).toEqual([
      true,
      'Two rows were not saved.',
    ]);
  });

  it('takes a density for its padding', () => {
    expect(variants({}).getAttribute('data-keanu-density')).toBeNull();
    expect(variants({ density: 'comfortable' }).getAttribute('data-keanu-density')).toBe('comfortable');
  });

  it('names its close button in a tooltip too, for the pointer and the keyboard', async () => {
    const close = variants({}).querySelector<HTMLButtonElement>('.keanu-notice-close')!;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    close.focus();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Close message');
  });
});

describe('a notice in a page where the messages float', () => {
  @Component({
    imports: [KeanuNotice, KeanuMessages],
    template: `<keanu-messages />
      @if (failed()) {
        <keanu-notice [tone]="tone()" [message]="message()" />
      }
      <div role="dialog">
        @if (failed()) {
          <keanu-notice class="in-dialog" tone="warning" message="Check the dates." />
        }
      </div>`,
  })
  class Page {
    readonly failed = signal(false);
    readonly tone = signal<NoticeTone>('error');
    readonly message = signal('The list could not be saved.');
  }

  const said = (root: HTMLElement, role: 'status' | 'alert') =>
    root.querySelector(`keanu-messages > [role=${role}]`)?.textContent?.replace(/\u200B/g, '').trim();

  it('is said by the live regions of the messages, which are in the page before it, and has none of its own', async () => {
    const fixture = TestBed.createComponent(Page);
    const root = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    fixture.componentInstance.failed.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(said(root, 'alert')).toBe('The list could not be saved.');
    const message = root.querySelector('keanu-notice:not(.in-dialog) .keanu-notice-message')!;
    expect([message.getAttribute('role'), message.getAttribute('aria-live')]).toEqual([null, null]);
    // What it says changes: it is said again, politely for a warning.
    fixture.componentInstance.tone.set('warning');
    fixture.componentInstance.message.set('Two rows were not saved.');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(said(root, 'status')).toBe('Two rows were not saved.');
  });

  it('in a dialog, which hides the messages, keeps its own live region', async () => {
    const fixture = TestBed.createComponent(Page);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.failed.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const message = root.querySelector('.in-dialog .keanu-notice-message')!;
    expect(message.getAttribute('role')).toBe('status');
    expect(said(root, 'status')).not.toContain('Check the dates.');
  });

  it('is not said when it says it should not be', async () => {
    @Component({
      imports: [KeanuNotice, KeanuMessages],
      template: `<keanu-messages /><keanu-notice tone="info" message="The report is prepared every night." [announce]="false" />`,
    })
    class Quiet {}
    const fixture = TestBed.createComponent(Quiet);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(said(fixture.nativeElement as HTMLElement, 'status')).toBe('');
  });
});
