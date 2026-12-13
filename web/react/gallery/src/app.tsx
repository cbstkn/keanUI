/**
 * The frame of every screen: a way to skip to the content, the name and language menu, the screens in a scroll row,
 * and the screen itself. From 600 by 480 px up it is a shell (`app-shell` of @keanui/ui-css): the frame stays and the screen
 * scrolls inside; on a phone the page scrolls. The floating messages are in the frame, as an application places them.
 */
import { LanguageMenu, Messages, ScrollRow, useStore } from '@keanui/ui-react';
import { type MouseEvent, type ReactNode, useRef } from 'react';

import { currentLook, screenHref } from './look.ts';
import { usePhone } from './phone.ts';
import { choice, messagesOf } from './playground/state.ts';
import { CopyScreen } from './screens/copy.tsx';
import { FormatsScreen } from './screens/formats.tsx';
import { IconsScreen } from './screens/icons.tsx';
import { LanguageScreen } from './screens/language.tsx';
import { LayoutScreen } from './screens/layout.tsx';
import { ListsScreen } from './screens/lists.tsx';
import { MessagesScreen } from './screens/messages.tsx';
import { NoticesScreen } from './screens/notices.tsx';
import { PagerScreen } from './screens/pager.tsx';
import { OverviewScreen } from './screens/overview.tsx';
import { PlaygroundScreen } from './screens/playground.tsx';
import { SheetsScreen } from './screens/sheets.tsx';
import { StatusScreen } from './screens/status.tsx';
import { SCREENS } from './screens.ts';
import { t } from './texts.ts';

/** The screen of this address: the first segment of its path under the base. */
export const SLUG = location.pathname.slice(import.meta.env.BASE_URL.length).split('/')[0] ?? '';

/** The screens, by their address; any other address shows the overview, as the Angular gallery does. */
const SHOWN: Readonly<Record<string, () => ReactNode>> = {
  playground: PlaygroundScreen,
  layout: LayoutScreen,
  sheets: SheetsScreen,
  messages: MessagesScreen,
  status: StatusScreen,
  formats: FormatsScreen,
  icons: IconsScreen,
  notices: NoticesScreen,
  lists: ListsScreen,
  pager: PagerScreen,
  copy: CopyScreen,
  language: LanguageScreen,
};

export function App(): ReactNode {
  const look = useStore(currentLook);
  const phone = usePhone();
  // On the playground the floating messages take the width and the density chosen there.
  const messages = messagesOf(useStore(choice));
  const main = useRef<HTMLElement>(null);
  const Screen = SHOWN[SLUG] ?? OverviewScreen;

  /** The base of the build makes `#main` another page: the link moves the focus instead. */
  const skip = (event: MouseEvent): void => {
    event.preventDefault();
    main.current?.focus();
  };

  return (
    <>
      <a className="skip keanu-visually-hidden" href="#main" onClick={skip}>
        {t('gallery.skip')}
      </a>
      <Messages width={messages.width} density={messages.density} />
      <header className="keanu-shell-header">
        <a className="name" href={screenHref('', look)}>
          {t('gallery.name')}
        </a>
        <LanguageMenu labelled={!phone} />
      </header>
      <ScrollRow render={<nav />} className="gallery-screens" aria-label={t('gallery.screens')}>
        {SCREENS.map((screen) => (
          <a key={screen.slug} href={screenHref(screen.slug, look)} aria-current={screen.slug === SLUG ? 'page' : undefined}>
            {screen.name}
          </a>
        ))}
      </ScrollRow>
      <main ref={main} id="main" tabIndex={-1}>
        <Screen />
      </main>
    </>
  );
}
