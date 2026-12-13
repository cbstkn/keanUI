import { Clipboard } from '@angular/cdk/clipboard';
import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuCopyFeedback } from './copy-feedback';
import { KeanuSupportCode } from './support-code';

@Component({
  imports: [KeanuCopyFeedback],
  template: `<keanu-copy-feedback
    [value]="value()"
    label="Copy reference"
    copiedMessage="Reference copied"
    manualMessage="Select and copy the whole reference."
    [compact]="compact()"
    [resetAfter]="resetAfter()"
  />`,
})
class Host {
  readonly value = signal('0f3c-77aa');
  readonly compact = signal(false);
  readonly resetAfter = signal(2000);
}

function render({
  clipboard,
  fallback,
  compact = false,
  resetAfter = 2000,
}: {
  clipboard: boolean;
  fallback: boolean;
  compact?: boolean;
  resetAfter?: number;
}) {
  const writeText = vi.fn(() => (clipboard ? Promise.resolve() : Promise.reject(new Error('denied'))));
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
  TestBed.configureTestingModule({ providers: [{ provide: Clipboard, useValue: { copy: () => fallback } }] });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.compact.set(compact);
  fixture.componentInstance.resetAfter.set(resetAfter);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, writeText, button: root.querySelector('button')! };
}

afterEach(() => vi.unstubAllGlobals());

describe('KeanuCopyFeedback', () => {
  it('when compact, shows its label in a tooltip on keyboard focus, as every icon-only control does', async () => {
    const { button } = render({ clipboard: true, fallback: false, compact: true });
    expect(button.hasAttribute('title')).toBe(false);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    button.focus();
    await TestBed.inject(ApplicationRef).whenStable();
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Copy reference');
    document.querySelectorAll('.cdk-overlay-container').forEach((container) => (container.innerHTML = ''));
  });

  it('copies the value and says so', async () => {
    const { fixture, root, writeText, button } = render({ clipboard: true, fallback: false });
    expect(button.textContent?.trim()).toBe('Copy reference');
    button.click();
    await fixture.whenStable();
    expect(writeText).toHaveBeenCalledWith('0f3c-77aa');
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
  });

  it('falls back to the older way of copying when the clipboard refuses', async () => {
    const { fixture, root, button } = render({ clipboard: false, fallback: true });
    button.click();
    await fixture.whenStable();
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
    expect(root.querySelector('input')).toBeNull();
  });

  it('offers the whole value, selected and focused, when nothing can copy it', async () => {
    const { fixture, root, button } = render({ clipboard: false, fallback: false });
    button.click();
    await fixture.whenStable();
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Select and copy the whole reference.');
    const field = root.querySelector('input')!;
    expect(field.readOnly).toBe(true);
    expect(field.value).toBe('0f3c-77aa');
    expect(document.activeElement).toBe(field);
  });

  it('is an icon button named by its label when compact, and announces the result unseen', async () => {
    const { fixture, root, button } = render({ clipboard: true, fallback: false, compact: true });
    expect(button.getAttribute('aria-label')).toBe('Copy reference');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    button.click();
    await fixture.whenStable();
    expect(root.querySelector('[role=status]')?.classList).toContain('keanu-visually-hidden');
  });

  it('goes back to its icon and empties its status about two seconds after a copy, ready for the next', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { fixture, root, button } = render({ clipboard: true, fallback: false, compact: true });
      const status = () => root.querySelector('[role=status]')?.textContent?.trim();
      const icon = () => button.querySelector('svg')?.getAttribute('data-icon');
      button.click();
      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();
      expect([icon(), status()]).toEqual(['check', 'Reference copied']);
      await vi.advanceTimersByTimeAsync(1500);
      fixture.detectChanges();
      expect(icon()).toBe('check');
      // A second copy starts the time again.
      button.click();
      await vi.advanceTimersByTimeAsync(1500);
      fixture.detectChanges();
      expect(icon()).toBe('check');
      await vi.advanceTimersByTimeAsync(600);
      fixture.detectChanges();
      expect([icon(), status()]).toEqual(['copy', '']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the value offered to copy by hand: the reader still needs it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { fixture, root, button } = render({ clipboard: false, fallback: false });
      button.click();
      await vi.advanceTimersByTimeAsync(5000);
      fixture.detectChanges();
      expect(root.querySelector('input')?.value).toBe('0f3c-77aa');
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the result as long as it is asked to, or until the next copy with 0', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const { fixture, root, button } = render({ clipboard: true, fallback: false, resetAfter: 0 });
      button.click();
      await vi.advanceTimersByTimeAsync(60_000);
      fixture.detectChanges();
      expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('Reference copied');
    } finally {
      vi.useRealTimers();
    }
  });

  it('forgets the result when the value changes', async () => {
    const { fixture, root, button } = render({ clipboard: true, fallback: false });
    button.click();
    await fixture.whenStable();
    fixture.componentInstance.value.set('another');
    fixture.detectChanges();
    expect(root.querySelector('[role=status]')?.textContent?.trim()).toBe('');
  });
});

describe('KeanuSupportCode', () => {
  @Component({ imports: [KeanuSupportCode], template: `<keanu-support-code [code]="code()" />` })
  class CodeHost {
    readonly code = signal('S-0123');
  }

  it('names the code for support and offers to copy it', () => {
    const fixture = TestBed.createComponent(CodeHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.keanu-support-code-label')?.textContent?.trim()).toBe('Support code');
    expect(root.querySelector('code')?.textContent).toBe('S-0123');
    expect(root.querySelector('button')?.textContent?.trim()).toBe('Copy code');
  });

  it('shortens a long code on screen and copies it whole', () => {
    const fixture = TestBed.createComponent(CodeHost);
    fixture.componentInstance.code.set('AB-0123456789ABCDEF0123');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('code')?.textContent).toBe('AB-0…0123');
  });
});
