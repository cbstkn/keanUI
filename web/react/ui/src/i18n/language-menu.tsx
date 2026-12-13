'use client';

import { Menu } from '@base-ui/react/menu';
import { chosenIcons, type Icons } from '@keanui/ui-core';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { watchOutsideTaps } from '../bindings/outside-taps.ts';
import { type DataAttributes, host } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';
import { useTooltip } from '../variants/tooltip.tsx';
import { Flag } from './flag.tsx';
import { KEANU_LANGUAGES, type Language, languageOf } from './languages.ts';

export type LanguageHref = (language: Language, path: string) => string;

export interface LanguageMenuProps extends DataAttributes {
  readonly languages?: readonly Language[] | undefined;
  readonly href?: LanguageHref | undefined;
  readonly icons?: Icons | undefined;
  readonly flags?: boolean | undefined;
  readonly labelled?: boolean | undefined;
}

const localeHref: LanguageHref = (language, path) => `/${language.locale}${path}`;

/**
 * The path of the page under the application's base, as Angular's `Location.path()` gives it: under the HTML base
 * when it has a path (`<base href="/app/en/">`), else under the locale prefix (`/en`), else the whole path.
 */
function pathUnderBase(locale: string): string {
  const { pathname, search, hash } = window.location;
  const under = (base: string): string | null =>
    base && (pathname === base || pathname.startsWith(`${base}/`)) ? pathname.slice(base.length) : null;
  const html = document.querySelector('base[href]') ? new URL(document.baseURI).pathname.replace(/\/$/, '') : '';
  const path = under(html) ?? under(`/${locale}`) ?? pathname;
  return `${path || '/'}${search}${hash}`;
}

/** Offers the same page in every available locale, using the shared trigger and menu parts. */
export function LanguageMenu({
  languages = KEANU_LANGUAGES,
  href = localeHref,
  icons,
  flags = true,
  labelled = false,
  ...data
}: LanguageMenuProps): ReactNode {
  const { locale, options } = useUi();
  const t = useText();
  const label = t('keanu.language.label');
  const current = languageOf(locale, languages);
  const [path, setPath] = useState('/');
  const shown = chosenIcons(icons, options, 'leading');
  // Floating UI's portal makes a hidden element next to the trigger own the open panel (`aria-owns`), which moves
  // the panel into the header for assistive technology; the CDK leaves it at the end of the page. The owner keeps
  // its place for the tab order, without the attribute. Its focus guards, which take the focus for a moment and pass
  // it on, are focusable and aria-hidden at once, which hides a control from assistive technology (axe:
  // aria-hidden-focus): they lose aria-hidden, and having no name and no role they add nothing to the tree. The CDK's
  // menu has neither.
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!element || !open) return;
    const fix = (): void => {
      for (const owner of element.querySelectorAll('[aria-owns]')) owner.removeAttribute('aria-owns');
      for (const guard of document.querySelectorAll('[data-base-ui-focus-guard][aria-hidden]')) {
        const ours = element.contains(guard) || guard.parentElement?.querySelector(':scope > .keanu-language-menu-panel');
        if (ours) guard.removeAttribute('aria-hidden');
      }
    };
    fix();
    const watch = new MutationObserver(fix);
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-owns', 'aria-hidden'] });
    return () => watch.disconnect();
  }, [element, open]);

  // While it is open, a tap outside closes it on iOS too; a menu taken away while open gives the cursor back.
  const taps = useRef<(() => void) | null>(null);
  useEffect(() => () => taps.current?.(), []);
  const { ref: triggerRef, pane } = useTooltip(`${label}: ${current.nativeName}`, shown === 'only');
  // Escape gives the focus back to the trigger within the key's own event, as the CDK menu does. Base UI would give
  // it back once the popup has left, a frame later at least and later still in a page in the background, by when the
  // reader may have moved on; so for that close its own return is turned off.
  const trigger = useRef<HTMLButtonElement | null>(null);
  const escaped = useRef(false);

  return host(
    'keanu-language-menu',
    { ...data, ref: setElement, className: 'keanu-language-menu' },
    <Menu.Root
      modal={false}
      loopFocus
      open={open}
      onOpenChange={(next, details) => {
        if (next === open) return;
        escaped.current = !next && details.reason === 'escape-key';
        taps.current?.();
        taps.current = next ? watchOutsideTaps() : null;
        setOpen(next);
        // The application can update the address without rendering the menu.
        if (next) setPath(pathUnderBase(current.locale));
        if (escaped.current) trigger.current?.focus({ focusVisible: true } as FocusOptions);
      }}
    >
      <Menu.Trigger
        ref={(node: HTMLButtonElement | null) => {
          trigger.current = node;
          triggerRef(node);
        }}
        className="keanu-icon-button keanu-language-trigger"
        // Base UI opens a frame after the press; the CDK menu opens within the click, and so does this one.
        onClick={(event) => {
          if (open || event.detail === 0) return;
          taps.current?.();
          taps.current = watchOutsideTaps();
          escaped.current = false;
          setOpen(true);
          setPath(pathUnderBase(current.locale));
        }}
      >
        <span className="keanu-visually-hidden">{label}</span>{' '}
        {shown !== 'none' ? <Icon name="language" /> : null}
        {shown === 'only' || labelled ? (
          <span className={shown === 'only' ? 'keanu-visually-hidden' : 'keanu-language-value'} translate="no" lang={current.locale}>
            {current.nativeName}
          </span>
        ) : (
          <span className="keanu-language-code">{current.locale.toUpperCase()}</span>
        )}
        {shown !== 'only' && labelled ? <Icon name="chevron-down" /> : null}
      </Menu.Trigger>
      {pane}
      <Menu.Portal>
        <Menu.Positioner align="start" style={{ zIndex: 1000 }} render={(props) => <nav {...props} role={undefined} aria-label={label} />}>
          <Menu.Popup
            finalFocus={() => !escaped.current}
            className="keanu-language-menu-panel"
            render={(props) => <div {...props} aria-labelledby={undefined} />}>
            {languages.map((language) => {
              const checked = language === current;
              const words = (
                <>
                  {flags ? <Flag code={language.flag} /> : null}
                  <span className="keanu-language-name" translate="no" lang={language.locale}>
                    {language.nativeName}
                  </span>
                  {checked ? <Icon className="keanu-language-check" name="check" /> : null}
                </>
              );
              const link = { className: 'keanu-language-option', hrefLang: language.locale, label: language.nativeName };
              return checked ? (
                <Menu.Item key={language.locale} {...link} render={(props) => <a {...props} role="menuitemradio" aria-checked="true" />}>
                  {words}
                </Menu.Item>
              ) : (
                <Menu.LinkItem
                  key={language.locale}
                  {...link}
                  closeOnClick
                  render={(props) => <a {...props} role="menuitemradio" aria-checked="false" />}
                  href={href(language, path)}
                >
                  {words}
                </Menu.LinkItem>
              );
            })}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>,
  );
}
