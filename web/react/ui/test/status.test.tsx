// The status chip, ported from web/angular/ui/src/status/status-chip.spec.ts.
import { act } from '@testing-library/react';
import { manualClock } from '@keanui/ui-core';
import { afterEach, describe, expect, it } from 'vitest';

import type { Icons } from '../src/index.ts';
import { StatusChip, type StatusTone } from '../src/status/status-chip.tsx';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

describe('StatusChip', () => {
  const chip = (tone: StatusTone) => <StatusChip tone={tone}>Waiting</StatusChip>;

  it('shows the label it is given and exposes its tone on the host, for the colours of the brand', () => {
    const { container, rerender } = renderWithUi(chip('attention'));
    const host = container.querySelector('keanu-status-chip')!;
    expect(host.getAttribute('class')).toBe('keanu-status-chip');
    expect(host.getAttribute('data-tone')).toBe('attention');
    expect(host.textContent?.trim()).toBe('Waiting');
    rerender(chip('positive'));
    expect(host.getAttribute('data-tone')).toBe('positive');
  });

  it('is text, not a control: nothing to tab to and no role of its own', () => {
    const { container } = renderWithUi(chip('attention'));
    const host = container.querySelector('keanu-status-chip')!;
    expect(host.querySelector('button, a, [tabindex]')).toBeNull();
    expect(host.hasAttribute('tabindex')).toBe(false);
    expect(host.getAttribute('role')).toBeNull();
  });
});

describe('StatusChip variants', () => {
  function render(icons?: Icons, tone: StatusTone = 'attention') {
    const result = renderWithUi(
      <StatusChip tone={tone} icons={icons} density="compact">
        Waiting
      </StatusChip>,
      { clock: manualClock() },
    );
    const host = result.container.querySelector<HTMLElement>('keanu-status-chip')!;
    return { ...result, host, label: host.querySelector('.keanu-status-label')! };
  }

  it('has no icon by default', () => {
    const { host } = render();
    expect(host.querySelector('svg')).toBeNull();
    expect(host.getAttribute('data-icons')).toBe('none');
    expect(host.getAttribute('data-keanu-density')).toBe('compact');
  });

  it('leads with the icon of its tone, as decoration, with icons="leading"', () => {
    const { host, label, rerender } = render('leading');
    expect(host.querySelector('keanu-icon')?.getAttribute('class')).toBe('keanu-icon-host keanu-status-icon');
    expect(host.querySelector('svg')?.getAttribute('data-icon')).toBe('warning');
    expect(host.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(label.classList.contains('keanu-visually-hidden')).toBe(false);
    rerender(
      <StatusChip tone="positive" icons="leading" density="compact">
        Waiting
      </StatusChip>,
    );
    expect(host.querySelector('svg')?.getAttribute('data-icon')).toBe('check-circle');
  });

  it.each([
    ['critical', 'error'],
    ['info', 'info'],
    ['neutral', 'remove'],
  ] as const)('draws the icon of the tone %s', (tone, icon) => {
    expect(render('leading', tone).host.querySelector('svg')?.getAttribute('data-icon')).toBe(icon);
  });

  it('takes an icon of the design set in place of the one of the tone', () => {
    const { container } = renderWithUi(
      <StatusChip tone="info" icons="leading" icon="lock">
        Locked
      </StatusChip>,
    );
    expect(container.querySelector('svg')?.getAttribute('data-icon')).toBe('lock');
  });

  it('shows only the icon with icons="only": the words stay for assistive technology and show in a tooltip on focus', () => {
    const { host, label } = render('only');
    expect(host.querySelector('svg')?.getAttribute('data-icon')).toBe('warning');
    expect(label.classList.contains('keanu-visually-hidden')).toBe(true);
    expect(label.textContent?.trim()).toBe('Waiting');
    // The keyboard must reach the tooltip: the chip takes the focus only when its words are hidden.
    expect(host.tabIndex).toBe(0);
    expect(host.getAttribute('tabindex')).toBe('0');
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    act(() => host.focus());
    expect(document.querySelector('.keanu-tooltip')?.textContent?.trim()).toBe('Waiting');
  });
});
