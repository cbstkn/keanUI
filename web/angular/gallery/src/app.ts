import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { KeanuLanguageMenu, KeanuMessages, KeanuScrollRow } from '@keanui/ui';
import { map } from 'rxjs';

import { CURRENT_LOOK, screenHref } from './look';
import { PlaygroundState } from './playground/state';
import { AgentUiScreen } from './screens/agent-ui/agent-ui';
import { CopyScreen } from './screens/copy';
import { FormatsScreen } from './screens/formats';
import { HomeUiScreen } from './screens/home-ui/home-ui';
import { IconsScreen } from './screens/icons';
import { LanguageScreen } from './screens/language';
import { LayoutScreen } from './screens/layout';
import { ListsScreen } from './screens/lists';
import { MessagesScreen } from './screens/messages';
import { NoticesScreen } from './screens/notices';
import { OverviewScreen } from './screens/overview';
import { PagerScreen } from './screens/pager';
import { PlaygroundScreen } from './screens/playground';
import { SheetsScreen } from './screens/sheets';
import { StatusScreen } from './screens/status';
import { SCREENS } from './screens';

/**
 * The frame of every screen: a way to skip to the content, the floating messages,
 * the name of the gallery with the language menu, the screens in a scroll row, and
 * the screen itself. From 600 by 480 px up it is a shell (`app-shell` of @keanui/ui):
 * the frame stays and the screen scrolls inside; on a phone the page scrolls.
 */
@Component({
  selector: 'gallery-root',
  imports: [
    KeanuLanguageMenu,
    KeanuMessages,
    KeanuScrollRow,
    AgentUiScreen,
    CopyScreen,
    FormatsScreen,
    HomeUiScreen,
    IconsScreen,
    LanguageScreen,
    LayoutScreen,
    ListsScreen,
    MessagesScreen,
    NoticesScreen,
    OverviewScreen,
    PagerScreen,
    PlaygroundScreen,
    SheetsScreen,
    StatusScreen,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip keanu-visually-hidden" href="#main" (click)="skip($event)" i18n="@@gallery.skip">Skip to the content</a>
    <!-- On the playground the floating messages take the width and the density chosen there. -->
    <div kMessages [width]="playground.messages().width" [density]="playground.messages().density"></div>
    <header class="keanu-shell-header">
      <a class="name" [href]="href('')" i18n="@@gallery.name">Component gallery</a>
      <span kLanguageMenu [labelled]="!phone()"></span>
    </header>
    <nav kScrollRow class="gallery-screens" aria-label="Screens" i18n-aria-label="@@gallery.screens">
      @for (screen of screens; track screen.slug) {
        <a [href]="href(screen.slug)" [attr.aria-current]="screen.slug === slug ? 'page' : null">{{ screen.name }}</a>
      }
    </nav>
    <main #main id="main" tabindex="-1">
      @switch (slug) {
        @case ('playground') {
          <gallery-playground />
        }
        @case ('layout') {
          <gallery-layout />
        }
        @case ('sheets') {
          <gallery-sheets />
        }
        @case ('messages') {
          <gallery-messages />
        }
        @case ('notices') {
          <gallery-notices />
        }
        @case ('lists') {
          <gallery-lists />
        }
        @case ('pager') {
          <gallery-pager />
        }
        @case ('status') {
          <gallery-status />
        }
        @case ('formats') {
          <gallery-formats />
        }
        @case ('language') {
          <gallery-language />
        }
        @case ('copy') {
          <gallery-copy />
        }
        @case ('icons') {
          <gallery-icons />
        }
        @case ('agent-ui') {
          <!-- The agent interface and its markdown load with this screen only, so the other screens stay light. -->
          @defer (on immediate) {
            <gallery-agent-ui />
          }
        }
        @case ('home-ui') {
          @defer (on immediate) {
            <gallery-home-ui />
          }
        }
        @default {
          <gallery-overview />
        }
      }
    </main>
  `,
  styles: `
    .skip:focus-visible {
      position: absolute;
      z-index: 1000;
      inset: var(--keanu-space-2) auto auto var(--keanu-space-2);
      padding: var(--keanu-space-2) var(--keanu-space-3);
      background: var(--keanu-color-surface);
    }
    .name {
      display: inline-flex;
      align-items: center;
      min-height: var(--keanu-target-size);
      color: var(--keanu-color-text);
      font-family: var(--keanu-font-display);
      font-weight: var(--keanu-font-weight-display);
      text-decoration: none;
    }
    main {
      display: block;
      padding: var(--keanu-space-4);
      outline: none;
    }
    @media (min-width: 600px) {
      main {
        padding: var(--keanu-space-6) var(--keanu-space-8);
      }
    }
  `,
  host: { class: 'gallery-shell' },
})
export class GalleryApp {
  protected readonly screens = SCREENS;
  private readonly look = inject(CURRENT_LOOK);
  protected readonly playground = inject(PlaygroundState);
  /** The screen of this address: the first segment of its path under the base. */
  protected readonly slug = inject(Location).path().split('?')[0]?.replace(/^\/+|\/+$/g, '') ?? '';
  protected readonly phone = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.XSmall)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  protected href(slug: string): string {
    return screenHref(slug, this.look());
  }

  /** The base of the build makes `#main` another page: the link moves the focus instead. */
  protected skip(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
