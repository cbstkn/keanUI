import { afterNextRender, ChangeDetectionStrategy, Component, computed, ElementRef, inject, Injector, LOCALE_ID, signal, viewChild } from '@angular/core';
import { KeanuButton, KeanuIcon, KeanuPageHeader, KeanuPhoneFold, KeanuSidebar, KeanuStatusChip, type SidebarNavigation } from '@keanui/ui';

import { TEXTS } from '../playground/code';
import { SIDEBAR } from '../screens/layout';
import { PROJECTS, STATES } from '../screens/lists';
import { cover, draft, rowsFor, workspace } from './workspace';

const items = SIDEBAR.flatMap((section) => section.items);

@Component({
  selector: 'gallery-navigation',
  imports: [KeanuButton, KeanuIcon, KeanuPageHeader, KeanuPhoneFold, KeanuSidebar, KeanuStatusChip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-workspace' },
  template: `
    @if (view.sidebar) {
      <details class="keanu-workspace-menu" keanuPhoneFold>
        <summary><keanu-icon name="menu" /><span i18n="@@gallery.layout.sidebar.work">Work</span><keanu-icon name="chevron-down" /></summary>
        <keanu-sidebar label="Main" i18n-label="@@gallery.layout.sidebar.label" [sections]="sidebar"
          [current]="current()" [(collapsed)]="collapsed" (navigate)="navigate($event)" />
      </details>
    }
    <div class="keanu-workspace-body">
      <keanu-page-header [title]="item()?.label ?? text.projects" [context]="text.projectsContext"
        [description]="current() === 'projects' ? text.projectsDescription : ''" [layout]="view.layout" [icons]="view.icons" [phoneDetails]="view.details">
        @if (current() === 'projects') {
          <button type="button" keanuButton icon="filter" [attr.aria-expanded]="panel() === 'filter'" (click)="toggle('filter')">
            {{ text.filters }}{{ filter() ? ' · 1' : '' }}
          </button>
          <button #add type="button" keanuButton class="keanu-button-primary" icon="add"
            [attr.aria-expanded]="panel() === 'create'" (click)="toggle('create')">{{ text.newProject }}</button>
        }
      </keanu-page-header>
      @if (panel() === 'filter') {
        <label class="keanu-field gallery-workspace-tools">
          <span class="keanu-field-label" i18n="@@gallery.layout.state">State</span>
          <select #status class="keanu-select" (change)="filter.set(status.value)">
            <option value="" [selected]="!filter()" i18n="@@gallery.lists.all">All</option>
            @for (option of options; track option[0]) {
              <option [value]="option[0]" [selected]="filter() === option[0]">{{ option[1] }}</option>
            }
          </select>
        </label>
      } @else if (panel() === 'create') {
        <form class="gallery-workspace-tools" (submit)="$event.preventDefault(); create(name.value)">
          <label class="keanu-field">
            <span class="keanu-field-label" i18n="@@gallery.lists.name">Name of the project</span>
            <input #name class="keanu-input" required pattern=".*\\S.*" maxlength="64" autocomplete="off" />
          </label>
          <button type="button" class="keanu-button" (click)="closeForm()" i18n="@@gallery.cancel">Cancel</button>
          <button type="submit" class="keanu-button keanu-button-primary">{{ text.addProject }}</button>
        </form>
      }
      @if (current() === 'settings') {
        <label class="keanu-choice">
          <input type="checkbox" class="keanu-switch" role="switch" [checked]="notifications()" (change)="notifications.set(!notifications())" />
          <span i18n="@@gallery.lists.push">Notification on the phone</span>
        </label>
      } @else {
        <ul class="keanu-list-panel keanu-records" aria-live="polite">
          @for (row of rows(); track row.reference) {
            <li>
              @if (current() === 'projects' && cover(row.reference); as image) {
                <img class="keanu-record-cover" [src]="image" alt="" />
              } @else {
                <keanu-icon [name]="item()?.icon ?? 'document'" />
              }
              <div><strong>{{ row.name }}</strong><small>{{ row.reference }}</small></div>
              <keanu-status-chip [tone]="row.tone">{{ states[row.tone] }}</keanu-status-chip>
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class NavigationDemo {
  private readonly injector = inject(Injector);
  private readonly heading = viewChild.required(KeanuPageHeader);
  private readonly add = viewChild('add', { read: ElementRef<HTMLButtonElement> });
  private readonly locale = inject(LOCALE_ID);
  protected readonly cover = cover;
  protected readonly text = TEXTS;
  protected readonly sidebar = SIDEBAR;
  protected readonly states = STATES;
  protected readonly options = Object.entries(STATES);
  protected readonly view = workspace(location.search);
  protected readonly current = signal('projects');
  protected readonly collapsed = signal(this.view.collapsed);
  protected readonly notifications = signal(true);
  protected readonly item = computed(() => items.find((item) => item.id === this.current()));
  protected readonly panel = signal<'create' | 'filter' | null>(null);
  protected readonly filter = signal('');
  protected readonly projects = signal(PROJECTS);
  protected readonly rows = computed(() => rowsFor(this.current(), this.projects(), this.filter(), this.locale));

  protected navigate({ item, event }: SidebarNavigation): void {
    event.preventDefault();
    this.current.set(item.id);
    this.panel.set(null);
    afterNextRender(() => this.heading().focus(), { injector: this.injector });
  }

  protected toggle(panel: 'create' | 'filter'): void {
    this.panel.update((open) => open === panel ? null : panel);
  }

  protected create(name: string): void {
    if (!name.trim()) return;
    this.projects.update((rows) => [draft(name, rows.length), ...rows]);
    this.filter.set('');
    this.closeForm();
  }

  protected closeForm(): void {
    this.panel.set(null);
    this.add()?.nativeElement.focus();
  }
}
