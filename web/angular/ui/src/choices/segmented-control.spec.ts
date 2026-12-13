import { Component, LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuSegmentedControl, type SegmentedOption } from './segmented-control';

const VIEWS: readonly SegmentedOption[] = [
  { value: 'list', label: 'List', count: 12045, icon: 'document' },
  { value: 'board', label: 'Board', count: 7 },
  { value: 'map', label: 'Map', disabled: true },
];

@Component({
  imports: [KeanuSegmentedControl],
  template: `<keanu-segmented-control label="View" [options]="options()" [(value)]="value" [icons]="icons()" [fill]="fill()" [showLabel]="showLabel()" density="compact" />
    <keanu-segmented-control label="Other" [options]="options()" />`,
})
class Host {
  readonly options = signal(VIEWS);
  readonly value = signal('board');
  readonly icons = signal<'none' | 'leading' | undefined>(undefined);
  readonly fill = signal(false);
  readonly showLabel = signal(false);
}

async function render(locale = 'en') {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: locale }] });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLFieldSetElement>('fieldset.keanu-segmented-control')!;
  const inputs = [...root.querySelectorAll<HTMLInputElement>('input.keanu-segmented-control-input')];
  const options = [...root.querySelectorAll<HTMLLabelElement>('label.keanu-segmented-control-option')];
  return { fixture, root, inputs, options, host: fixture.componentInstance };
}

describe('KeanuSegmentedControl', () => {
  it('is a radio group named by its legend, one native radio in a label per option', async () => {
    const { root, inputs, options } = await render();
    expect(root.getAttribute('role')).toBe('radiogroup');
    const legend = root.querySelector('legend.keanu-segmented-control-legend')!;
    expect(legend.textContent?.trim()).toBe('View');
    expect(legend.classList).toContain('keanu-visually-hidden');
    expect(inputs.map((input) => input.type)).toEqual(['radio', 'radio', 'radio']);
    expect(inputs.map((input) => input.value)).toEqual(['list', 'board', 'map']);
    expect(options.map((option) => option.querySelector('.keanu-segmented-control-label')?.textContent?.trim())).toEqual(['List', 'Board', 'Map']);
    expect(options.every((option, index) => option.contains(inputs[index]!))).toBe(true);
  });

  it('checks the option of its value, and follows a choice both ways', async () => {
    const { fixture, inputs, host } = await render();
    expect(inputs.map((input) => input.checked)).toEqual([false, true, false]);
    inputs[0]!.click();
    await fixture.whenStable();
    expect(host.value()).toBe('list');
    expect(inputs.map((input) => input.checked)).toEqual([true, false, false]);
    host.value.set('board');
    await fixture.whenStable();
    expect(inputs[1]!.checked).toBe(true);
  });

  it('gives each group a name of its own, so two groups on a page never share their radios', async () => {
    const { fixture } = await render();
    const groups = [...(fixture.nativeElement as HTMLElement).querySelectorAll('fieldset.keanu-segmented-control')];
    const names = groups.map((group) => new Set([...group.querySelectorAll('input')].map((input) => input.name)));
    expect(names.every((set) => set.size === 1)).toBe(true);
    expect([...names[0]!][0]).not.toBe([...names[1]!][0]);
  });

  it('disables the option that says so', async () => {
    const { inputs } = await render();
    expect(inputs.map((input) => input.disabled)).toEqual([false, false, true]);
  });

  it('shows a count in the language of the page', async () => {
    const english = await render('en');
    expect(english.root.querySelector('.keanu-segmented-control-count')?.textContent?.trim()).toBe('12,045');
    TestBed.resetTestingModule();
    const italian = await render('it');
    expect(italian.root.querySelector('.keanu-segmented-control-count')?.textContent?.trim()).toBe('12.045');
    expect(italian.options[2]!.querySelector('.keanu-segmented-control-count')).toBeNull();
  });

  it('draws the icons with icons="leading", fills its row with fill, and shows its legend with showLabel', async () => {
    const { fixture, root, host } = await render();
    expect(root.querySelector('svg')).toBeNull();
    expect(root.getAttribute('data-keanu-density')).toBe('compact');
    expect(root.hasAttribute('data-fill')).toBe(false);
    host.icons.set('leading');
    host.fill.set(true);
    host.showLabel.set(true);
    await fixture.whenStable();
    expect(root.querySelectorAll('.keanu-segmented-control-option keanu-icon').length).toBe(1);
    expect(root.getAttribute('data-icons')).toBe('leading');
    expect(root.hasAttribute('data-fill')).toBe(true);
    expect(root.querySelector('legend')!.classList).not.toContain('keanu-visually-hidden');
    expect(root.hasAttribute('data-show-label')).toBe(true);
  });
});
