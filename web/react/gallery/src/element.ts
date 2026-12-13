/**
 * The elements of the gallery's own screens and parts (`gallery-overview`, `gallery-preview`, …): the same custom
 * elements the Angular gallery's components are, so that its styles (`main > *`) and the guards find the same page.
 */
import { createElement, type ReactElement, type ReactNode } from 'react';

export function element(tag: `gallery-${string}`, props: Readonly<Record<string, unknown>> | null, ...children: ReactNode[]): ReactElement {
  return createElement(tag, props, ...children);
}
