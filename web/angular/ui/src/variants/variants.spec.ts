import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { KeanuButton } from '../button/button';
import { KeanuPageHeader } from '../layout/page-header';
import { KeanuSheets } from '../sheet/sheets';
import { clearOverlays, onPhone } from '../testing/overlays';
import { KEANU_UI_OPTIONS, provideKeanuUi } from './variants';

const settle = () => TestBed.inject(ApplicationRef).whenStable();

describe('provideKeanuUi', () => {
  @Component({
    imports: [KeanuButton, KeanuPageHeader],
    template: `
      <keanu-page-header title="Projects"><button type="button" keanuButton icon="add">New project</button></keanu-page-header>
      <button type="button" keanuButton icon="filter" icons="leading" density="comfortable">Filters</button>
    `,
  })
  class Host {}

  beforeEach(() => onPhone(false));
  afterEach(clearOverlays);

  it('has no default of its own: every component keeps its own', () => {
    expect(TestBed.inject(KEANU_UI_OPTIONS)).toEqual({});
  });

  it('sets the density, the icons and the width every component takes unless it is given its own', async () => {
    TestBed.configureTestingModule({ providers: [provideKeanuUi({ density: 'compact', icons: 'only', width: 'wide' })] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const [action, own] = [...root.querySelectorAll('button')];
    expect(root.querySelector('keanu-page-header')?.getAttribute('data-keanu-density')).toBe('compact');
    expect(action?.classList).toContain('keanu-button-icon-only');
    expect([own?.classList.contains('keanu-button-icon-only'), own?.getAttribute('data-keanu-density')]).toEqual([false, 'comfortable']);

    TestBed.inject(KeanuSheets).openDialog(Host, {});
    await settle();
    expect(document.querySelector<HTMLElement>('.cdk-overlay-pane.keanu-dialog')?.style.width).toBe('720px');
  });
});

describe('the entry point', () => {
  it('exports the variants, the button, the tooltip and the provider', async () => {
    const api = await import('../public-api');
    expect(Object.keys(api)).toEqual(
      expect.arrayContaining(['KeanuButton', 'KeanuDensity', 'KeanuTooltip', 'KEANU_UI_OPTIONS', 'provideKeanuUi', 'WIDTHS', 'ICONS']),
    );
  });
});
