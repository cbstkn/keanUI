// The icon and the flag, ported from web/angular/ui/src/icon/icon.spec.ts and the flag's template: the same host
// element, the same SVG and the same attributes.
import { render } from '@testing-library/react';
import { iconPath } from '@keanui/design';
import { describe, expect, it } from 'vitest';

import { Flag } from '../src/i18n/flag.tsx';
import { Icon } from '../src/icon/icon.tsx';

describe('Icon', () => {
  it('draws an icon of the design set in the colour of the text, as decoration', () => {
    const { container } = render(<Icon name="close" />);
    const host = container.firstElementChild!;
    expect(host.tagName).toBe('KEANU-ICON');
    expect(host.getAttribute('class')).toBe('keanu-icon-host');
    const svg = host.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 -960 960 960');
    expect(svg.getAttribute('fill')).toBe('currentColor');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('data-icon')).toBe('close');
    expect(svg.classList).toContain('keanu-icon');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.querySelector('path')?.getAttribute('d')).toBe(iconPath('close'));
  });

  it('is an image with a name when it is the only label of what it sits in', () => {
    const { container } = render(<Icon name="close" label="Close" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Close');
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
  });

  it('takes a class of the part it is in, after its own', () => {
    const { container } = render(<Icon name="error" className="keanu-field-error-icon" />);
    expect(container.firstElementChild?.getAttribute('class')).toBe('keanu-icon-host keanu-field-error-icon');
  });
});

describe('Flag', () => {
  it('is a round flag beside the name of a language, hidden from assistive technology', () => {
    const { container } = render(<Flag code="it" />);
    const host = container.firstElementChild!;
    expect(host.tagName).toBe('KEANU-FLAG');
    expect([host.getAttribute('class'), host.getAttribute('aria-hidden'), host.getAttribute('data-flag')]).toEqual(['keanu-flag', 'true', 'it']);
    const svg = host.querySelector('svg')!;
    expect([svg.getAttribute('class'), svg.getAttribute('viewBox'), svg.getAttribute('focusable')]).toEqual(['keanu-flag-image', '0 0 512 512', 'false']);
    expect([...svg.querySelectorAll('path')].map((path) => path.getAttribute('fill'))).toEqual(['#ffffff', '#009246', '#ce2b37']);
  });

  it('draws the flag of the United Kingdom for English', () => {
    const { container } = render(<Flag code="gb" />);
    expect([...container.querySelectorAll('path')].map((path) => path.getAttribute('fill'))).toEqual(['#012169', '#ffffff', '#c8102e', '#ffffff', '#c8102e']);
  });

  it('clips each flag to a circle of its own, so two flags on a page never share an id', () => {
    const { container } = render(
      <>
        <Flag code="it" />
        <Flag code="gb" />
      </>,
    );
    const clips = [...container.querySelectorAll('clipPath')].map((clip) => clip.id);
    expect(new Set(clips).size).toBe(2);
    for (const [index, group] of [...container.querySelectorAll('g')].entries()) {
      expect(group.getAttribute('clip-path')).toBe(`url(#${clips[index]})`);
      expect(clips[index]).toMatch(/^keanu-flag-[\w-]+$/);
    }
  });
});
