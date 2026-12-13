'use client';
/**
 * The navigation of an application: `<Sidebar label="Main" sections={sections} current={route} collapsed={folded}
 * onCollapsedChange={setFolded} />`. Links in sections, the current one `aria-current="page"` by its id, a count in
 * the link's name. From 600 px up, `collapsed` folds it to a rail of icons: the words stay for readers and show in the
 * tooltip of the set. On a phone it is the whole width with its words and no toggle. The toggle has one name and is
 * pressed while the labels show. `onNavigate` tells which item was chosen, and `renderLink` draws each link with the
 * application's router element. Where it sits in a page is the application's (later the shell's).
 *
 * The twin of `keanu-sidebar`: the same element, which takes no box, and the same markup. Without `collapsed` it keeps
 * its own fold.
 */
import type { IconName } from '@keanui/design';
import { formatNumber } from '@keanui/ui-core';
import { type AnchorHTMLAttributes, createElement, type MouseEvent, type ReactElement, type ReactNode, type RefCallback, useId, useState } from 'react';

import { usePhone } from '../bindings/media.ts';
import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';
import { useTooltip } from '../variants/tooltip.tsx';

/** A link of the sidebar. */
export interface SidebarItem {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly href: string;
  /** A count beside the label (new items, open tasks), written in the language of the page. */
  readonly count?: number | undefined;
}

/** Links that belong together, under a heading where the section has a label. */
export interface SidebarSection {
  readonly label?: string | undefined;
  readonly items: readonly SidebarItem[];
}

/** The props of a link as the sidebar draws it, for an application's own link element. */
export type SidebarLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { readonly ref?: RefCallback<HTMLElement> | undefined };

export interface SidebarProps extends DataAttributes {
  /** The name of the navigation. */
  readonly label: string;
  readonly sections: readonly SidebarSection[];
  /** The id of the current item: only that one is `aria-current="page"`. */
  readonly current?: string | null | undefined;
  /** Folded to a rail of icons, from 600 px up. Leave it out to let the sidebar keep its own fold. */
  readonly collapsed?: boolean | undefined;
  readonly onCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** The level of the section headings, under the page's: 2 to 4. */
  readonly headingLevel?: number | undefined;
  /** The item chosen and the click that chose it: a router calls `event.preventDefault()` and navigates itself. */
  readonly onNavigate?: ((item: SidebarItem, event: MouseEvent<HTMLAnchorElement>) => void) | undefined;
  /** Draws a link with the application's element (a router's link); a plain `<a>` by default. */
  readonly renderLink?: ((props: SidebarLinkProps, item: SidebarItem) => ReactElement) | undefined;
}

/** One link, with the tooltip of its words while the sidebar is a rail. */
function Item({
  item,
  current,
  rail,
  onNavigate,
  renderLink,
}: {
  readonly item: SidebarItem;
  readonly current: boolean;
  readonly rail: boolean;
  readonly onNavigate: SidebarProps['onNavigate'];
  readonly renderLink: SidebarProps['renderLink'];
}): ReactNode {
  const { locale } = useUi();
  const tooltip = useTooltip(item.label, rail);
  const props: SidebarLinkProps = {
    className: 'keanu-sidebar-item',
    href: item.href,
    'aria-current': current ? 'page' : undefined,
    ref: tooltip.ref,
    onClick: (event) => onNavigate?.(item, event),
    children: (
      <>
        <Icon name={item.icon} />
        <span className="keanu-sidebar-label">{item.label}</span>
        {item.count !== undefined ? <span className="keanu-sidebar-count">{formatNumber(locale, item.count)}</span> : null}
      </>
    ),
  };
  return (
    <li>
      {renderLink ? renderLink(props, item) : createElement('a', props)}
      {tooltip.pane}
    </li>
  );
}

export function Sidebar({ label, sections, current, collapsed, onCollapsedChange, headingLevel = 2, onNavigate, renderLink, ...data }: SidebarProps): ReactNode {
  const t = useText();
  const phone = usePhone();
  const id = `keanu-sidebar-${useId().replace(/[^\w-]/g, '')}`;
  const [own, setOwn] = useState(false);
  const folded = collapsed ?? own;
  const level = Math.min(4, Math.max(2, Math.round(headingLevel) || 2));
  const heading = `h${level}` as 'h2' | 'h3' | 'h4';
  // A rail only where the page has room beside it, as the stylesheet draws it.
  const rail = folded && !phone;
  const { ref: toggleRef, pane: togglePane } = useTooltip('', true);
  const flip = (): void => {
    if (collapsed === undefined) setOwn(!folded);
    onCollapsedChange?.(!folded);
  };

  return host(
    'keanu-sidebar',
    { ...data, style: { display: 'contents' } },
    <nav className="keanu-sidebar" aria-label={label} data-collapsed={folded ? '' : undefined}>
      <button
        type="button"
        className="keanu-icon-button keanu-sidebar-toggle"
        aria-label={t('keanu.sidebar.labels')}
        aria-pressed={!folded}
        ref={toggleRef}
        onClick={flip}
      >
        <Icon name={folded ? 'chevron-right' : 'chevron-left'} />
      </button>
      {togglePane}
      <div className="keanu-sidebar-sections">
        {sections.map((section, index) => (
          <div key={index} className="keanu-sidebar-section">
            {section.label ? createElement(heading, { className: 'keanu-sidebar-heading', id: `${id}-section-${index}` }, section.label) : null}
            <ul className="keanu-sidebar-list" aria-labelledby={section.label ? `${id}-section-${index}` : undefined}>
              {section.items.map((item) => (
                <Item key={item.id} item={item} current={item.id === current} rail={rail} onNavigate={onNavigate} renderLink={renderLink} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>,
  );
}
