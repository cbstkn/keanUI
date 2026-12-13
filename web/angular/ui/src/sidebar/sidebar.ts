import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, input, LOCALE_ID, model, numberAttribute, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { IconName } from '@keanui/design';
import { formatNumber } from '@keanui/ui-core';
import { map } from 'rxjs';

import { KeanuIcon } from '../icon/icon';
import { KeanuTooltip } from '../variants/tooltip';

/** A link of the sidebar. */
export interface SidebarItem {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly href: string;
  /** A count beside the label (new items, open tasks), written in the language of the page. */
  readonly count?: number;
}

/** Links that belong together, under a heading where the section has a label. */
export interface SidebarSection {
  readonly label?: string;
  readonly items: readonly SidebarItem[];
}

/** The item chosen and the click that chose it: a router calls `event.preventDefault()` and navigates itself. */
export interface SidebarNavigation {
  readonly item: SidebarItem;
  readonly event: MouseEvent;
}

/** A name for each sidebar, so that the ids of two on a page never meet. */
let sidebars = 0;
/** Where a phone ends, as the stylesheet draws it: no rail, no toggle. */
const PHONE = '(max-width: 599.98px)';

/**
 * The navigation of an application: `<keanu-sidebar label="Main" [sections]="sections" [current]="route"
 * [(collapsed)]="folded" />`. Links in sections, the current one `aria-current="page"` by its id, a count in the
 * link's name. From 600 px up, `collapsed` folds it to a rail of icons: the words stay for readers and show in the
 * tooltip of the set. On a phone it is the whole width with its words and no toggle. The toggle has one name and is
 * pressed while the labels show. `navigate` tells which item was chosen. Where it sits in a page is the
 * application's (later the shell's).
 */
@Component({
  selector: 'keanu-sidebar',
  imports: [KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
  template: `<nav class="keanu-sidebar" [attr.aria-label]="label()" [attr.data-collapsed]="collapsed() ? '' : null">
    <button
      type="button"
      class="keanu-icon-button keanu-sidebar-toggle"
      [attr.aria-label]="toggleText"
      [attr.aria-pressed]="!collapsed()"
      [keanuTooltip]="''"
      (click)="collapsed.set(!collapsed())"
    >
      <keanu-icon [name]="collapsed() ? 'chevron-right' : 'chevron-left'" />
    </button>
    <div class="keanu-sidebar-sections">
      @for (section of sections(); track $index; let index = $index) {
        <div class="keanu-sidebar-section">
          @if (section.label) {
            @switch (level()) {
              @case (3) {
                <h3 class="keanu-sidebar-heading" [id]="id + '-section-' + index">{{ section.label }}</h3>
              }
              @case (4) {
                <h4 class="keanu-sidebar-heading" [id]="id + '-section-' + index">{{ section.label }}</h4>
              }
              @default {
                <h2 class="keanu-sidebar-heading" [id]="id + '-section-' + index">{{ section.label }}</h2>
              }
            }
          }
          <ul class="keanu-sidebar-list" [attr.aria-labelledby]="section.label ? id + '-section-' + index : null">
            @for (item of section.items; track item.id) {
              <li>
                <a
                  class="keanu-sidebar-item"
                  [href]="item.href"
                  [attr.aria-current]="item.id === current() ? 'page' : null"
                  [keanuTooltip]="rail() ? item.label : null"
                  (click)="navigate.emit({ item, event: $event })"
                >
                  <keanu-icon [name]="item.icon" />
                  <span class="keanu-sidebar-label">{{ item.label }}</span>
                  @if (item.count !== undefined) {
                    <span class="keanu-sidebar-count">{{ count(item.count) }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </div>
  </nav>`,
})
export class KeanuSidebar {
  /** The name of the navigation. */
  readonly label = input.required<string>();
  readonly sections = input.required<readonly SidebarSection[]>();
  /** The id of the current item: only that one is `aria-current="page"`. */
  readonly current = input<string | null | undefined>(undefined);
  /** Folded to a rail of icons, from 600 px up. */
  readonly collapsed = model(false);
  /** The level of the section headings, under the page's: 2 to 4. */
  readonly headingLevel = input(2, { transform: numberAttribute });
  protected readonly level = computed(() => Math.min(4, Math.max(2, Math.round(this.headingLevel()) || 2)));
  readonly navigate = output<SidebarNavigation>();

  protected readonly id = `keanu-sidebar-${++sidebars}`;
  protected readonly toggleText = $localize`:@@keanu.sidebar.labels:Labels of the menu`;
  private readonly locale = inject(LOCALE_ID);
  private readonly phone = toSignal(inject(BreakpointObserver).observe(PHONE).pipe(map((state) => state.matches)), { initialValue: false });

  /** Whether it is drawn as a rail: folded, where a page has room beside it. */
  protected rail(): boolean {
    return this.collapsed() && !this.phone();
  }

  protected count(value: number): string {
    return formatNumber(this.locale, value);
  }
}
