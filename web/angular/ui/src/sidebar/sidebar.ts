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
 * The navigation of an application: `<div kSidebar label="Main" [sections]="sections" [current]="route"
 * [(collapsed)]="folded"></div>`. Links in sections, the current one `aria-current="page"` by its id, a count in the
 * link's name. From 600 px up, `collapsed` folds it to a rail of icons: the words stay for readers and show in the
 * tooltip of the set. On a phone it is the whole width with its words and no toggle. The toggle has one name and is
 * pressed while the labels show. `navigate` tells which item was chosen. Where it sits in a page is the
 * application's (later the shell's).
 */
@Component({
  selector: 'keanu-sidebar, div[kSidebar]',
  imports: [KeanuIcon, KeanuTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sidebar.scss',
  templateUrl: './sidebar.html',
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
