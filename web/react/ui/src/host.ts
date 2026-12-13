/**
 * The elements of the components (D1). An Angular *component* renders in React as the same custom element
 * (`keanu-pager`, `keanu-notice`, …) with the same class, attributes and children, made with `createElement` so that
 * no global JSX declaration leaks to the applications. An Angular *attribute directive* becomes a component that
 * renders the directive's default element, and a `render` prop swaps it (`<Button render={<a href="/x" />}>`), as
 * Base UI's `useRender` does; `renderElement` is its server-safe form for a component with no state at all.
 */
import { cloneElement, createElement, type HTMLAttributes, isValidElement, type ReactElement, type ReactNode } from 'react';

/** The element a directive twin renders in place of its default one, or a function that renders it from its props. */
export type RenderProp = ReactElement | ((props: HTMLAttributes<HTMLElement>) => ReactElement);

/** A custom element of the set with its props (`className` becomes its `class`) and its children, in order. */
export function host(tag: `keanu-${string}`, props: Readonly<Record<string, unknown>>, ...children: ReactNode[]): ReactElement {
  return createElement(tag, props, ...children);
}

/**
 * The data attributes an application puts on an element of the set (`data-first-view`, `data-gallery`), which the
 * Angular element keeps as any element does. The element's own state attributes are written after them, and win.
 */
export type DataAttributes = Readonly<Record<`data-${string}`, string | undefined>>;

/** Class names joined in order, without the empty ones. */
export function classes(...names: readonly (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}

/**
 * A directive's element without state: the default tag, or the element of `render` with these props under its own
 * (its own win, its class comes after ours), or what a function of `render` makes of them.
 */
export function renderElement(render: RenderProp | undefined, tag: string, props: HTMLAttributes<HTMLElement>): ReactElement {
  if (typeof render === 'function') return render(props);
  if (isValidElement<HTMLAttributes<HTMLElement>>(render)) {
    const own = render.props;
    return cloneElement(render, { ...props, ...own, className: classes(props.className, own.className) });
  }
  return createElement(tag, props);
}
