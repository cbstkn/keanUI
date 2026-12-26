/**
 * The contract of the Angular adapter with the component manifest of @keanui/ui-core: every option of a component is
 * an input, its default is the component's, every value it lists is taken and shown on the element as the
 * stylesheet reads it, and the root of each component carries its class. The parts and the texts are held by
 * test/manifest.test.ts, which reads the sources; the tokens by @keanui/ui-css.
 */
import type { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type ComponentManifest, MANIFEST, partClass } from '@keanui/ui-core/manifest';
import { DENSITIES } from '@keanui/design';

import { createConsent } from '@keanui/ui-core';
import { KeanuAreaChart } from './area-chart/area-chart';
import { KeanuScene } from './scene/scene';
import { KeanuHeadline } from './headline/headline';
import { KeanuSteps } from './steps/steps';
import { KeanuCarousel } from './carousel/carousel';
import { KeanuPasswordField } from './forms/password-field';
import { KeanuLoginPage } from './pages/login-page';
import { KeanuCourtesyPage } from './pages/courtesy-page';
import { KeanuConsent } from './consent/consent';
import { KeanuAssistant } from './assistant/assistant';
import { KeanuCopyFeedback } from './feedback/copy-feedback';
import { KeanuMessages } from './feedback/messages';
import { KeanuNotice } from './feedback/notice';
import { KeanuQuestion } from './feedback/question';
import { KeanuSupportCode } from './feedback/support-code';
import { KeanuFlag } from './i18n/flag';
import { KeanuLanguageMenu } from './i18n/language-menu';
import { KeanuIcon } from './icon/icon';
import { KeanuKpi } from './kpi/kpi';
import { KeanuPageHeader } from './layout/page-header';
import { KeanuPager } from './pagination/pager';
import { KeanuEmptyState } from './states/empty-state';
import { KeanuProgress } from './states/progress';
import { KeanuSkeleton } from './states/skeleton';
import { KeanuStatusChip } from './status/status-chip';

/** The components the manifest names that render as an element of their own, with the inputs each requires. */
const COMPONENTS: Record<string, { type: Type<unknown>; required: Record<string, unknown> }> = {
  scene: { type: KeanuScene, required: {} },
  headline: { type: KeanuHeadline, required: { heading: 'Orders' } },
  steps: { type: KeanuSteps, required: { label: 'How it works', items: [{ id: 'gather', title: 'Gather' }] } },
  'area-chart': { type: KeanuAreaChart, required: { label: 'Received', points: [{ label: '1', value: 0 }, { label: '2', value: 4 }] } },
  carousel: { type: KeanuCarousel, required: { label: 'Projects', slides: [{ title: 'North' }, { title: 'West' }] } },
  'password-field': { type: KeanuPasswordField, required: { showLabel: 'Show', hideLabel: 'Hide' } },
  'login-page': { type: KeanuLoginPage, required: { copy: { brand: 'Studio', heading: 'Sign in' } } },
  'courtesy-page': { type: KeanuCourtesyPage, required: { copy: { brand: 'Studio', heading: 'Missing' }, status: 404 } },
  consent: { type: KeanuConsent, required: { controller: createConsent({ version: '1', purposes: ['media'] }), labels: { title: 'Choices' } } },
  assistant: { type: KeanuAssistant, required: { messages: [] } },
  'page-header': { type: KeanuPageHeader, required: { title: 'Projects' } },
  notice: { type: KeanuNotice, required: { message: 'The list is up to date.' } },
  pager: { type: KeanuPager, required: { page: 0, size: 10, total: 95, label: 'Pages of the items' } },
  'status-chip': { type: KeanuStatusChip, required: { tone: 'positive' } },
  'empty-state': { type: KeanuEmptyState, required: {} },
  messages: { type: KeanuMessages, required: {} },
  question: { type: KeanuQuestion, required: {} },
  'language-menu': { type: KeanuLanguageMenu, required: {} },
  'copy-feedback': { type: KeanuCopyFeedback, required: { value: 'R-1', label: 'Copy', copiedMessage: 'Copied', manualMessage: 'By hand' } },
  'support-code': { type: KeanuSupportCode, required: { code: 'S-0123' } },
  progress: { type: KeanuProgress, required: { label: 'Loading' } },
  skeleton: { type: KeanuSkeleton, required: { label: 'Loading' } },
  flag: { type: KeanuFlag, required: { code: 'it' } },
  icon: { type: KeanuIcon, required: { name: 'add' } },
  kpi: { type: KeanuKpi, required: { label: 'Revenue', value: 12045 } },
};


function render(entry: ComponentManifest, inputs: Record<string, unknown> = {}) {
  const component = COMPONENTS[entry.name];
  if (!component) throw new Error(`No Angular component for ${entry.name}`);
  const fixture = TestBed.createComponent(component.type);
  for (const [name, value] of Object.entries({ ...component.required, ...inputs })) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return { fixture, element: fixture.nativeElement as HTMLElement, instance: fixture.componentInstance as Record<string, unknown> };
}

/** How an attribute shows a value: a flag is present (empty) or absent, any other value is written as it is. */
const attributeValue = (value: string): string | null => (value === 'true' ? '' : value === 'false' ? null : value);

/** An option's value as the input takes it: booleans and numbers from their text. */
const typed = (value: string): unknown => (value === 'true' ? true : value === 'false' ? false : /^\d+$/.test(value) ? Number(value) : value);

const rendered = MANIFEST.filter((entry) => entry.name in COMPONENTS);

describe('the manifest of @keanui/ui-core, against the Angular adapter', () => {
  it('names a component of the adapter for every entry it renders, each with its root class', () => {
    expect(rendered.length).toBe(Object.keys(COMPONENTS).length);
    for (const entry of rendered) {
      if (!entry.parts.includes('root')) continue;
      expect(render(entry).element.classList, entry.name).toContain(partClass(entry, 'root'));
    }
  });

  it('has the densities of @keanui/design', () => {
    const densities = MANIFEST.flatMap((entry) => (entry.options['density'] ? [entry.options['density'].values] : []));
    expect(densities.length).toBeGreaterThan(5);
    for (const values of densities) expect([...values]).toEqual([...DENSITIES]);
  });

  for (const entry of rendered) {
    for (const [name, option] of Object.entries(entry.options)) {
      it(`${entry.name}: the option ${name} is an input with the manifest's default, and takes each value`, () => {
        const { element, instance } = render(entry);
        // An option the density directive carries is no property of the component itself.
        if (name !== 'density') expect(typeof instance[name], `${entry.name}.${name}`).toBe('function');
        // The attribute that shows the value, where the stylesheet reads it (the manifest names it).
        const attribute = option.attribute;
        if (option.default === '') {
          if (name === 'density') expect(element.hasAttribute('data-keanu-density')).toBe(false);
        } else if (attribute) {
          expect(element.getAttribute(attribute), `${entry.name}.${name}`).toBe(attributeValue(option.default));
        } else if (name === 'icons') {
          // Where the stylesheet does not read the icons, the input is unset and the component resolves them
          // (chosenIcons of @keanui/ui-core: the input, the region's, the application's, then the manifest's default).
          expect(instance[name], `${entry.name}.${name}`).toBeTypeOf('function');
        } else {
          expect(String((instance[name] as () => unknown)()), `${entry.name}.${name}`).toBe(option.default);
        }
        for (const value of option.values) {
          const shown = render(entry, { [name]: typed(value) });
          if (attribute) expect(shown.element.getAttribute(attribute), `${entry.name}.${name}=${value}`).toBe(attributeValue(value));
          else if (name !== 'density') expect(String((shown.instance[name] as () => unknown)())).toBe(String(typed(value)));
        }
      });
    }
  }
});
