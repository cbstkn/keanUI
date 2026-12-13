// The variants, ported case by case from web/angular/ui/src/variants/variants.spec.ts: the tooltip of an icon-only
// control, the density of a region, the button of the set and the options of an application. The tooltip's waits
// run on the provider's clock, so the tests move time by hand.
import { act, screen } from '@testing-library/react';
import { tokens } from '@keanui/design';
import { manualClock, type ManualClock, TOOLTIP_TIMES } from '@keanui/ui-core';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { Button } from '../src/button/button.tsx';
import { PageHeader } from '../src/layout/page-header.tsx';
import { clearOverlays, onPhone, renderWithUi } from '../src/testing/index.ts';
import { Density } from '../src/variants/density.tsx';
import { applyDensity } from '../src/variants/sizes.ts';
import { Tooltip } from '../src/variants/tooltip.tsx';
import type { Icons } from '../src/index.ts';

/** What the reader sees of the tooltips: the text of each one shown. */
const tooltips = () => [...document.querySelectorAll<HTMLElement>('.keanu-tooltip')].map((tip) => tip.textContent?.trim());

/** A pointer event of a mouse, which jsdom builds without its pointer type. */
function pointer(type: string, target: Element): void {
  const event = new Event(type);
  Object.assign(event, { pointerType: 'mouse' });
  act(() => void target.dispatchEvent(event));
}

const key = (name: string, target: EventTarget = document.body) =>
  act(() => void target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));

/** Focus as the keyboard gives it: a key pressed first, so the focus is seen as the keyboard's. */
function tabTo(element: HTMLElement): void {
  key('Tab');
  act(() => element.focus());
}

const focus = (element: HTMLElement) => act(() => element.focus());
const blur = (element: HTMLElement) => act(() => element.blur());

afterEach(clearOverlays);

describe('Tooltip', () => {
  function Host({ text }: { text: string | null }) {
    return (
      <>
        <Tooltip text="">
          <button type="button" className="keanu-icon-button" aria-label="Close message">
            ×
          </button>
        </Tooltip>
        <Tooltip text={text}>
          <button type="button" className="keanu-icon-button">
            <span className="keanu-visually-hidden">Filters</span>
          </button>
        </Tooltip>
      </>
    );
  }

  let clock: ManualClock;
  function render(text: string | null = '') {
    clock = manualClock(1000);
    const result = renderWithUi(<Host text={text} />, { clock });
    const [named, labelled] = screen.getAllByRole('button');
    return { ...result, named: named!, labelled: labelled! };
  }
  const advance = (ms: number) => act(() => clock.advance(ms));
  /** A mouse pointer resting on a control: longer than the tooltip waits before it shows. */
  const rest = () => advance(TOOLTIP_TIMES.delay + 50);

  it('shows the name of an icon button under it when the keyboard focuses it, and leaves on blur', () => {
    const { named } = render();
    tabTo(named);
    expect(tooltips()).toEqual(['Close message']);
    // The button is named already: the tooltip shows the name and is not read a second time.
    const tip = document.querySelector('.keanu-tooltip')!;
    expect(tip.getAttribute('aria-hidden')).toBe('true');
    expect(tip.tagName).toBe('KEANU-TOOLTIP');
    // In a pane of its own, out of the flow of the page, so no container clips it.
    expect(tip.parentElement?.classList).toContain('keanu-tooltip-pane');
    expect(named.contains(tip)).toBe(false);
    blur(named);
    expect(tooltips()).toEqual([]);
  });

  it('carries none of the attributes of the primitive under it, which no stylesheet reads', () => {
    const { named } = render();
    tabTo(named);
    const tip = document.querySelector('.keanu-tooltip')!;
    const attributes = (element: Element) => [...element.attributes].map((attribute) => attribute.name).sort();
    expect(attributes(tip)).toEqual(['aria-hidden', 'class']);
    expect(attributes(named)).toEqual(['aria-label', 'class', 'type']);
  });

  it('floats as the pane of the Angular tooltip does: a static pane, in a frame placed above what the page stacks', () => {
    const { named } = render();
    tabTo(named);
    const pane = document.querySelector<HTMLElement>('.keanu-tooltip-pane')!;
    // The pane takes no place of its own: it lays its tooltip out, over anything the page raises.
    expect([pane.style.position, pane.style.display, pane.style.zIndex]).toEqual(['static', 'flex', '1000']);
    expect([pane.style.top, pane.style.left, pane.style.transform]).toEqual(['', '', '']);
    expect([...pane.attributes].map((attribute) => attribute.name).sort()).toEqual(['class', 'style']);
    // The frame around it is what the primitive places, and has no name a stylesheet could read.
    const frame = pane.parentElement!;
    expect(frame.style.position).toMatch(/^(absolute|fixed)$/);
    expect(frame.style.zIndex).toBe('1000');
    expect([...frame.attributes].map((attribute) => attribute.name)).toEqual(['style']);
    expect(frame.parentElement?.closest('.keanu-tooltip-pane')).toBeNull();
  });

  it('shows the words the button holds for assistive technology when it has no label of its own', () => {
    const { labelled } = render();
    tabTo(labelled);
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows on a mouse pointer that rests a moment, and goes a moment after the pointer leaves', () => {
    const { named } = render();
    pointer('pointerenter', named);
    // A pointer passing over the control on its way elsewhere shows nothing.
    expect(tooltips()).toEqual([]);
    rest();
    expect(tooltips()).toEqual(['Close message']);
    pointer('pointerleave', named);
    advance(TOOLTIP_TIMES.linger - 20);
    expect(tooltips()).toEqual(['Close message']);
    advance(40);
    expect(tooltips()).toEqual([]);
  });

  it('stays while the pointer moves onto it, so it can be read', () => {
    const { named } = render();
    pointer('pointerenter', named);
    rest();
    pointer('pointerleave', named);
    pointer('pointerenter', document.querySelector('.keanu-tooltip')!);
    advance(250);
    expect(tooltips()).toEqual(['Close message']);
    pointer('pointerleave', document.querySelector('.keanu-tooltip')!);
    advance(250);
    expect(tooltips()).toEqual([]);
  });

  it('shows nothing for a pointer that leaves before it rests, and nothing for a touch', () => {
    const { named } = render();
    pointer('pointerenter', named);
    advance(100);
    pointer('pointerleave', named);
    rest();
    expect(tooltips()).toEqual([]);
    const touch = new Event('pointerenter');
    Object.assign(touch, { pointerType: 'touch' });
    act(() => void named.dispatchEvent(touch));
    rest();
    expect(tooltips()).toEqual([]);
  });

  it('waits only once for a pointer that comes back while it shows', () => {
    const { named } = render();
    pointer('pointerenter', named);
    rest();
    pointer('pointerleave', named);
    pointer('pointerenter', named);
    advance(TOOLTIP_TIMES.linger + 50);
    expect(tooltips()).toEqual(['Close message']);
  });

  it('shows at once on the next control while one is showing, and only that one', () => {
    const { named, labelled } = render();
    pointer('pointerenter', named);
    rest();
    pointer('pointerleave', named);
    pointer('pointerenter', labelled);
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows at once on the next control a moment after one has gone', () => {
    const { named, labelled } = render();
    pointer('pointerenter', named);
    rest();
    pointer('pointerleave', named);
    advance(TOOLTIP_TIMES.linger + 10);
    expect(tooltips()).toEqual([]);
    pointer('pointerenter', labelled);
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows on focus moved with the arrow keys, as in a toolbar or a menu', () => {
    const { named } = render();
    key('ArrowRight');
    focus(named);
    expect(tooltips()).toEqual(['Close message']);
  });

  it('shows nothing when a script gives the focus back after Escape, as a menu or a dialog does as it closes', () => {
    const { named, labelled } = render();
    tabTo(named);
    blur(named);
    key('Escape');
    focus(named);
    expect(tooltips()).toEqual([]);
    // Enter on the button of a dialog that closes it is no move of the focus either.
    blur(named);
    key('Enter');
    focus(named);
    expect(tooltips()).toEqual([]);
    // The next Tab shows it again.
    tabTo(labelled);
    expect(tooltips()).toEqual(['Filters']);
  });

  it('shows nothing when the focus follows a press of a pointer', () => {
    const { named } = render();
    key('Tab');
    act(() => void document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 })));
    focus(named);
    expect(tooltips()).toEqual([]);
  });

  it('is dismissed with Escape without moving the focus', () => {
    const { named } = render();
    tabTo(named);
    key('Escape', document);
    expect(tooltips()).toEqual([]);
    expect(document.activeElement).toBe(named);
    // Escape with nothing shown changes nothing.
    key('Escape', document);
    expect(document.activeElement).toBe(named);
  });

  it('shows nothing when it is turned off with null', () => {
    const { labelled } = render(null);
    tabTo(labelled);
    expect(tooltips()).toEqual([]);
  });

  it('follows at once when its words change while it shows, and goes when turned off', () => {
    clock = manualClock();
    function Switching() {
      const [text, setText] = useState<string | null>('First');
      return (
        <>
          <Tooltip text={text}>
            <button type="button" aria-label="Filters" />
          </Tooltip>
          <button type="button" onClick={() => setText((now) => (now === 'First' ? 'Second' : null))}>
            Change
          </button>
        </>
      );
    }
    renderWithUi(<Switching />, { clock });
    const [control, change] = screen.getAllByRole('button');
    tabTo(control!);
    expect(tooltips()).toEqual(['First']);
    act(() => change!.click());
    expect(tooltips()).toEqual(['Second']);
    act(() => change!.click());
    expect(tooltips()).toEqual([]);
  });

  it("keeps the control's own ref beside its own", () => {
    let element: HTMLButtonElement | null = null;
    renderWithUi(
      <Tooltip>
        <button type="button" aria-label="Filters" ref={(node) => void (element = node)} />
      </Tooltip>,
    );
    expect(element).toBe(screen.getByRole('button', { name: 'Filters' }));
  });

  it('leaves no tooltip and no timer behind when its control goes', () => {
    const { named, unmount } = render();
    pointer('pointerenter', named);
    rest();
    pointer('pointerleave', named);
    expect(clock.pending()).toBeGreaterThan(0);
    unmount();
    expect(tooltips()).toEqual([]);
    expect(clock.pending()).toBe(0);
  });
});

describe('Density', () => {
  function Host({ density }: { density: 'compact' | 'standard' | 'comfortable' | undefined }) {
    return (
      <>
        <Density id="brand" />
        <Density value={density} render={<section />} id="region">
          <Density id="inner" />
          <Density value="comfortable" id="own" />
        </Density>
      </>
    );
  }

  function render(density: 'compact' | 'standard' | 'comfortable' | undefined = 'compact') {
    const result = renderWithUi(<Host density={density} />);
    const read = (id: string) => {
      const element = document.getElementById(id)!;
      return {
        tag: element.tagName,
        density: element.getAttribute('data-keanu-density'),
        block: element.style.getPropertyValue('--keanu-control-padding-block'),
        inline: element.style.getPropertyValue('--keanu-control-padding-inline'),
        gap: element.style.getPropertyValue('--keanu-gap'),
        row: element.style.getPropertyValue('--keanu-row-height'),
      };
    };
    return { ...result, read };
  }

  it('leaves the density of the brand where none is chosen', () => {
    expect(render().read('brand')).toEqual({ tag: 'DIV', density: null, block: '', inline: '', gap: '', row: '' });
  });

  it('sets the sizes of a density of @keanui/design on its region, for the controls inside', () => {
    const compact = tokens.density.compact;
    expect(render().read('region')).toEqual({
      tag: 'SECTION',
      density: 'compact',
      block: `${compact.controlPaddingBlock}px`,
      inline: `${compact.controlPaddingInline}px`,
      gap: `${compact.gap}px`,
      row: `${compact.rowHeight}px`,
    });
  });

  it('passes its density to what is inside, which may choose its own', () => {
    const { read, rerender } = render();
    expect(read('inner').density).toBe('compact');
    expect(read('own').density).toBe('comfortable');
    rerender(<Host density={undefined} />);
    expect([read('region').density, read('inner').density]).toEqual([null, null]);
  });

  it('never makes a target smaller than 44 px: no density has a row under it', () => {
    for (const density of Object.values(tokens.density)) expect(density.rowHeight).toBeGreaterThanOrEqual(tokens.targetSize);
  });

  it('sets the sizes on an element outside any component, as the pane of a dialog', () => {
    const pane = document.createElement('div');
    applyDensity(pane, undefined);
    expect(pane.hasAttribute('data-keanu-density')).toBe(false);
    applyDensity(pane, 'comfortable');
    expect(pane.getAttribute('data-keanu-density')).toBe('comfortable');
    expect(pane.style.getPropertyValue('--keanu-row-height')).toBe(`${tokens.density.comfortable.rowHeight}px`);
  });
});

describe('Button', () => {
  function Host({ icons, header }: { icons?: Icons | undefined; header?: Icons | undefined }) {
    return (
      <>
        <Button type="button" id="plain">
          Save
        </Button>
        <Button type="button" id="button" className="keanu-button-primary" icon="add" icons={icons}>
          New project
        </Button>
        <PageHeader title="Projects" icons={header}>
          <Button type="button" id="action" icon="filter">
            Filters
          </Button>
          <Button type="button" id="worded" icon="add" icons="leading">
            Add
          </Button>
        </PageHeader>
      </>
    );
  }

  function render(props: { icons?: Icons; header?: Icons } = {}) {
    const result = renderWithUi(<Host {...props} />, { clock: manualClock() });
    const read = (id: string) => {
      const button = document.getElementById(id) as HTMLButtonElement;
      const label = button.querySelector('.keanu-button-label')!;
      return {
        button,
        icon: button.querySelector('svg')?.getAttribute('data-icon') ?? null,
        hidden: label.classList.contains('keanu-visually-hidden'),
        label: label.textContent?.trim(),
        only: button.classList.contains('keanu-button-icon-only'),
      };
    };
    return { ...result, read };
  }

  it('is a button of the set, with its icon leading its words', () => {
    const { read } = render();
    const button = read('button');
    expect(button.button.tagName).toBe('BUTTON');
    expect([...button.button.classList]).toEqual(['keanu-button', 'keanu-button-host', 'keanu-button-primary']);
    expect(button).toMatchObject({ icon: 'add', hidden: false, label: 'New project', only: false });
    expect(button.button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(read('plain')).toMatchObject({ icon: null, hidden: false, label: 'Save' });
    // The icon, then the words: keanu-icon > svg, span.keanu-button-label.
    expect([...button.button.children].map((child) => child.tagName)).toEqual(['KEANU-ICON', 'SPAN']);
  });

  it('drops its icon with icons="none"', () => {
    const { read } = render({ icons: 'none' });
    expect(read('button')).toMatchObject({ icon: null, hidden: false, only: false });
  });

  it('shows only its icon with icons="only", keeps its words as its name, and shows them in a tooltip on focus', () => {
    const { read } = render({ icons: 'only' });
    const button = read('button');
    expect(button).toMatchObject({ icon: 'add', hidden: true, label: 'New project', only: true });
    tabTo(button.button);
    expect(tooltips()).toEqual(['New project']);
  });

  it('shows no tooltip while its words are shown', () => {
    const { read } = render();
    tabTo(read('button').button);
    expect(tooltips()).toEqual([]);
  });

  it('keeps its words when it has no icon to show in their place', () => {
    const { read } = render({ icons: 'only' });
    expect(read('plain')).toMatchObject({ hidden: false, only: false });
  });

  it('takes the icons of the page header it is an action of, unless it chooses its own', () => {
    const { read } = render({ header: 'only' });
    expect(read('action')).toMatchObject({ icon: 'filter', hidden: true, only: true });
    expect(read('worded')).toMatchObject({ icon: 'add', hidden: false, only: false });
  });

  it('is also a link, or any element given to render', () => {
    renderWithUi(
      <Button render={<a href="/projects" />} icon="add">
        Projects
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Projects' });
    expect(link.getAttribute('href')).toBe('/projects');
    expect(link.classList).toContain('keanu-button-host');
  });

  it('takes a density for its spacing, and hands its element to a ref', () => {
    let element: HTMLElement | null = null;
    renderWithUi(
      <Button type="button" density="compact" ref={(node: HTMLElement | null) => void (element = node)}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.getAttribute('data-keanu-density')).toBe('compact');
    expect(button.style.getPropertyValue('--keanu-gap')).toBe(`${tokens.density.compact.gap}px`);
    expect(element).toBe(button);
  });
});

describe('the options of an application', () => {
  function Host() {
    return (
      <>
        <PageHeader title="Projects">
          <Button type="button" icon="add">
            New project
          </Button>
        </PageHeader>
        <Button type="button" icon="filter" icons="leading" density="comfortable">
          Filters
        </Button>
      </>
    );
  }

  it('set the density and the icons every component takes unless it is given its own', () => {
    onPhone(false);
    const { container } = renderWithUi(<Host />, { options: { density: 'compact', icons: 'only', width: 'wide' } });
    const [action, own] = [...container.querySelectorAll('button')];
    expect(container.querySelector('keanu-page-header')?.getAttribute('data-keanu-density')).toBe('compact');
    expect(action?.classList).toContain('keanu-button-icon-only');
    expect([own?.classList.contains('keanu-button-icon-only'), own?.getAttribute('data-keanu-density')]).toEqual([false, 'comfortable']);
  });
});

describe('the entry point', () => {
  it('exports the variants, the button, the tooltip and the provider', async () => {
    const api = await import('../src/index.ts');
    expect(Object.keys(api)).toEqual(
      expect.arrayContaining(['Button', 'Density', 'Tooltip', 'IconsAround', 'UiProvider', 'applyDensity', 'WIDTHS', 'ICONS']),
    );
  });
});
