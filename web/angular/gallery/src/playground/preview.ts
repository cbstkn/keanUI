import { ChangeDetectionStrategy, Component, computed, effect, inject, output, signal } from '@angular/core';
import type { Density } from '@keanui/design';
import {
  type Icons,
  KeanuButton,
  KeanuEmptyState,
  KeanuFeedback,
  KeanuLanguageMenu,
  KeanuNotice,
  KeanuPageHeader,
  KeanuPager,
  KeanuSheets,
  KeanuStatusChip,
  type NoticeSurface,
  type PageHeaderLayout,
  type PagerLayout,
  type Width,
} from '@keanui/ui';

import { PlaceSheet, RenameDialog } from '../screens/sheets';
import { TEXTS } from './code';
import { valueOf } from './options';
import { PlaygroundState } from './state';

/**
 * The component of the playground with the options chosen, live. A dialog, a sheet and the floating messages open
 * from a button, as an application opens them; the others are drawn in place.
 */
@Component({
  selector: 'gallery-preview',
  imports: [KeanuButton, KeanuEmptyState, KeanuLanguageMenu, KeanuNotice, KeanuPageHeader, KeanuPager, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-gallery': 'preview' },
  template: `
    @switch (component()) {
      @case ('button') {
        <div class="gallery-row">
          <button type="button" kButton variant="primary" icon="add" [icons]="icons()" [density]="density()">
            {{ t.newProject }}
          </button>
          <button type="button" kButton icon="filter" [icons]="icons()" [density]="density()">{{ t.filters }}</button>
        </div>
      }
      @case ('page-header') {
        <div kPageHeader
          [title]="t.projects"
          [context]="t.projectsContext"
          [description]="t.projectsDescription"
          [phoneDetails]="value('details') === 'on'"
          [layout]="pageHeaderLayout()"
          [icons]="icons()"
          [density]="density()"
        >
          <button type="button" kButton icon="filter" (click)="action.emit('filter')">{{ t.filters }}</button>
          <button type="button" kButton variant="primary" icon="add" (click)="action.emit('create')">{{ t.newProject }}</button>
        </div>
      }
      @case ('notice') {
        @if (noticeShown()) {
          <div kNotice
            tone="warning"
            [surface]="surface()"
            [heading]="value('heading') === 'on' ? t.noticeHeading : ''"
            [message]="t.noticeMessage"
            [icons]="icons()"
            [density]="density()"
            [dismissible]="surface() === 'toast'"
            (dismissed)="noticeShown.set(false)"
          >
            <button type="button" kButton (click)="noticeShown.set(false)">{{ t.retry }}</button>
          </div>
        } @else {
          <button type="button" kButton (click)="noticeShown.set(true)" i18n="@@gallery.playground.showAgain">Show the notice again</button>
        }
      }
      @case ('empty-state') {
        <div kEmptyState kind="first-use" [icons]="icons()" [density]="density()">
          @if (value('action') === 'on') {
            <button type="button" kButton variant="primary" icon="add" (click)="action.emit('create')">{{ t.addProject }}</button>
          }
        </div>
      }
      @case ('status-chip') {
        <div class="gallery-row">
          <span kStatusChip tone="positive" [icons]="icons()" [density]="density()">{{ t.approved }}</span>
          <span kStatusChip tone="attention" [icons]="icons()" [density]="density()">{{ t.waiting }}</span>
          <span kStatusChip tone="critical" [icons]="icons()" [density]="density()">{{ t.rejected }}</span>
        </div>
      }
      @case ('pager') {
        <p class="gallery-note" #top tabindex="-1" i18n="@@gallery.playground.pagerTop">The list of the projects would be here.</p>
        <div kPager
          [label]="t.pagerLabel"
          [(page)]="page"
          [(size)]="size"
          [total]="143"
          [sizes]="[10, 25, 50]"
          [top]="top"
          [layout]="pagerLayout()"
          [icons]="icons()"
          [density]="density()"></div>
      }
      @case ('language-menu') {
        <span kLanguageMenu [icons]="icons()" [labelled]="value('label') === 'name'" [flags]="value('flags') === 'on'"></span>
      }
      @case ('messages') {
        <!-- The messages float from the frame, where an application places them (keanu-messages in app.ts). -->
        <button type="button" kButton data-gallery-open="preview" (click)="messages()" i18n="@@gallery.playground.showMessages">Show the messages</button>
      }
      @case ('dialog') {
        <button type="button" kButton data-gallery-open="preview" (click)="dialog()" i18n="@@gallery.sheets.rename.open">Rename the project</button>
      }
      @case ('side-sheet') {
        <button type="button" kButton data-gallery-open="preview" (click)="sideSheet()" i18n="@@gallery.sheets.place.open">New place</button>
      }
    }
  `,
})
export class PlaygroundPreview {
  readonly action = output<'create' | 'filter'>();
  private readonly state = inject(PlaygroundState);
  private readonly sheets = inject(KeanuSheets);
  private readonly feedback = inject(KeanuFeedback);
  protected readonly t = TEXTS;
  protected readonly component = computed(() => this.state.choice().component);
  protected readonly icons = computed(() => (this.value('icons') || undefined) as Icons | undefined);
  protected readonly density = computed(() => {
    const density = this.value('density');
    return density && density !== 'brand' ? (density as Density) : undefined;
  });
  protected readonly width = computed(() => (this.value('width') || 'regular') as Width);
  protected readonly surface = computed(() => (this.value('surface') || 'inline') as NoticeSurface);
  protected readonly pageHeaderLayout = computed(() => (this.value('layout') || 'inline') as PageHeaderLayout);
  protected readonly pagerLayout = computed(() => (this.value('layout') || 'full') as PagerLayout);
  protected readonly noticeShown = signal(true);
  protected readonly page = signal(1);
  protected readonly size = signal(25);

  constructor() {
    // A new choice shows the notice again, if it was closed.
    effect(() => {
      this.state.choice();
      this.noticeShown.set(true);
    });
  }

  protected value(key: Parameters<typeof valueOf>[1]): string {
    return valueOf(this.state.choice(), key);
  }

  protected messages(): void {
    this.feedback.success(TEXTS.saved);
    this.feedback.report('GET /projects', { kind: 'unavailable', code: 'GA-7F3A', message: TEXTS.unavailable, deadline: null });
  }

  protected dialog(): void {
    this.sheets.openDialog(RenameDialog, { name: TEXTS.projectName }, { width: this.width(), ...this.densityConfig() });
  }

  protected sideSheet(): void {
    this.sheets.openSideSheet(PlaceSheet, { area: 'north' }, { width: this.width(), ...this.densityConfig() });
  }

  private densityConfig(): { density?: Density } {
    const density = this.density();
    return density ? { density } : {};
  }
}
