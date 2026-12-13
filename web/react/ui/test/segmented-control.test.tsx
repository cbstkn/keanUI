// The segmented control, ported from web/angular/ui/src/choices/segmented-control.spec.ts.
import { act } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SegmentedControl, type SegmentedOption } from '../src/index.ts';
import { clearOverlays, renderWithUi } from '../src/testing/index.ts';

afterEach(clearOverlays);

const VIEWS: readonly SegmentedOption[] = [
  { value: 'list', label: 'List', count: 12045, icon: 'document' },
  { value: 'board', label: 'Board', count: 7 },
  { value: 'map', label: 'Map', disabled: true },
];

interface Variants {
  readonly icons?: 'none' | 'leading';
  readonly fill?: boolean;
  readonly showLabel?: boolean;
}

/** An application that keeps the choice, and tells the test of each one. */
function Host({ onChoice = () => undefined, ...variants }: Variants & { readonly onChoice?: (value: string) => void }) {
  const [value, setValue] = useState<string | undefined>('board');
  const choose = (next: string) => {
    setValue(next);
    onChoice(next);
  };
  return (
    <>
      <SegmentedControl label="View" options={VIEWS} value={value} onValueChange={choose} density="compact" {...variants} />
      <SegmentedControl label="Other" options={VIEWS} />
    </>
  );
}

function render(locale = 'en', variants: Variants & { readonly onChoice?: (value: string) => void } = {}) {
  const result = renderWithUi(<Host {...variants} />, { locale });
  const root = result.container.querySelector<HTMLFieldSetElement>('fieldset.keanu-segmented-control')!;
  const inputs = [...root.querySelectorAll<HTMLInputElement>('input.keanu-segmented-control-input')];
  const options = [...root.querySelectorAll<HTMLLabelElement>('label.keanu-segmented-control-option')];
  return { ...result, root, inputs, options };
}

describe('SegmentedControl', () => {
  it('is a radio group named by its legend, one native radio in a label per option', () => {
    const { root, inputs, options } = render();
    expect(root.getAttribute('role')).toBe('radiogroup');
    const legend = root.querySelector('legend.keanu-segmented-control-legend')!;
    expect(legend.textContent?.trim()).toBe('View');
    expect(legend.classList).toContain('keanu-visually-hidden');
    expect(inputs.map((input) => input.type)).toEqual(['radio', 'radio', 'radio']);
    expect(inputs.map((input) => input.value)).toEqual(['list', 'board', 'map']);
    expect(options.map((option) => option.querySelector('.keanu-segmented-control-label')?.textContent?.trim())).toEqual(['List', 'Board', 'Map']);
    expect(options.every((option, index) => option.contains(inputs[index]!))).toBe(true);
  });

  it('renders in the element of the Angular component, which takes no box, with the density on it', () => {
    const { container, root } = render();
    const host = container.querySelector<HTMLElement>('keanu-segmented-control')!;
    expect(host.contains(root)).toBe(true);
    expect(host.style.display).toBe('contents');
    expect(host.getAttribute('data-keanu-density')).toBe('compact');
    expect(host.style.getPropertyValue('--keanu-row-height')).not.toBe('');
  });

  it('checks the option of its value, and follows a choice both ways', () => {
    const onChoice = vi.fn();
    const { inputs } = render('en', { onChoice });
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false]);
    act(() => inputs[0]!.click());
    expect(onChoice).toHaveBeenLastCalledWith('list');
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false]);
  });

  it('shows the value it is given, whatever was pressed, while the application keeps it', () => {
    const onValueChange = vi.fn();
    const { container, rerender } = renderWithUi(<SegmentedControl label="View" options={VIEWS} value="board" onValueChange={onValueChange} />);
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input')];
    act(() => inputs[0]!.click());
    expect(onValueChange).toHaveBeenLastCalledWith('list');
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false]);
    rerender(<SegmentedControl label="View" options={VIEWS} value="list" onValueChange={onValueChange} />);
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false]);
  });

  it('keeps its own choice without a value, from defaultValue', () => {
    const { container } = renderWithUi(<SegmentedControl label="Period" options={VIEWS} defaultValue="list" />);
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input')];
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false]);
    act(() => inputs[1]!.click());
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false]);
  });

  it('gives each group a name of its own, so two groups on a page never share their radios', () => {
    const { container } = render();
    const groups = [...container.querySelectorAll('fieldset.keanu-segmented-control')];
    const names = groups.map((group) => new Set([...group.querySelectorAll('input')].map((input) => input.name)));
    expect(names.every((set) => set.size === 1)).toBe(true);
    expect([...names[0]!][0]).not.toBe([...names[1]!][0]);
    expect([...names[0]!][0]).toMatch(/^keanu-segmented-control-[\w-]+$/);
  });

  it('takes the name it is given', () => {
    const { container } = renderWithUi(<SegmentedControl label="View" options={VIEWS} name="view" />);
    expect([...container.querySelectorAll('input')].map((input) => input.name)).toEqual(['view', 'view', 'view']);
  });

  it('disables the option that says so', () => {
    const { inputs } = render();
    expect(inputs.map((input) => input.disabled)).toEqual([false, false, true]);
  });

  it('shows a count in the language of the page', () => {
    const english = render('en');
    expect(english.root.querySelector('.keanu-segmented-control-count')?.textContent?.trim()).toBe('12,045');
    english.unmount();
    const italian = render('it');
    expect(italian.root.querySelector('.keanu-segmented-control-count')?.textContent?.trim()).toBe('12.045');
    expect(italian.options[2]!.querySelector('.keanu-segmented-control-count')).toBeNull();
  });

  it('has no icons, fill or shown legend by default', () => {
    const { root } = render();
    expect(root.querySelector('svg')).toBeNull();
    expect(root.getAttribute('data-icons')).toBe('none');
    expect(root.getAttribute('data-keanu-density')).toBe('compact');
    expect(root.hasAttribute('data-fill')).toBe(false);
    expect(root.hasAttribute('data-show-label')).toBe(false);
  });

  it('draws the icons with icons="leading", fills its row with fill, and shows its legend with showLabel', () => {
    const { root } = render('en', { icons: 'leading', fill: true, showLabel: true });
    expect(root.querySelectorAll('.keanu-segmented-control-option keanu-icon').length).toBe(1);
    expect(root.getAttribute('data-icons')).toBe('leading');
    expect(root.getAttribute('data-fill')).toBe('');
    expect(root.querySelector('legend')!.classList).not.toContain('keanu-visually-hidden');
    expect(root.getAttribute('data-show-label')).toBe('');
  });
});
