import { ChangeDetectionStrategy, Component, inject, signal, ViewEncapsulation } from '@angular/core';
import {
  type Icons,
  KEANU_LANGUAGES,
  KeanuButton,
  KeanuCard,
  KeanuCell,
  KeanuCommandsTrigger,
  KeanuCopyFeedback,
  KeanuCountdown,
  KeanuDensity,
  KeanuFeedback,
  KeanuFieldError,
  KeanuFlag,
  KeanuIcon,
  KeanuKpi,
  KeanuLanguageMenu,
  KeanuMessages,
  KeanuPasswordField,
  KeanuPhoneFold,
  KeanuProgress,
  KeanuScrollRow,
  KeanuSegmentedControl,
  KeanuSheets,
  KeanuSkeleton,
  KeanuStatusChip,
  KeanuSupportCode,
  KeanuTable,
  KeanuTooltip,
} from '@keanui/ui';

import { TEXTS } from '../playground/code';
import { readChoice, valueOf } from '../playground/options';
import { PlaygroundPreview } from '../playground/preview';
import { PlaygroundState } from '../playground/state';
import { TABS } from '../screens/layout';
import { COLUMNS, PERIODS, PROJECTS, STATES } from '../screens/lists';
import { COMMANDS, RESULTS } from '../screens/sheets';
import { TILES } from '../screens/status';
import { AssistantDemo } from './assistant';
import { languageHref, readExample } from './example';
import { InputsDemo } from './inputs';
import { NavigationDemo } from './navigation';
import { PagesDemo } from './pages';
import { StoryDemo } from './story';

type Project = (typeof PROJECTS)[number];

/** The catalogue has its own controls outside the frame. Only the live example belongs here. */
@Component({
  selector: 'gallery-root',
  imports: [
    AssistantDemo, KeanuButton, KeanuCard, KeanuCell, KeanuCommandsTrigger, KeanuCopyFeedback, KeanuCountdown, KeanuDensity, KeanuFieldError,
    KeanuFlag, KeanuIcon, KeanuKpi, KeanuLanguageMenu, KeanuMessages, KeanuPasswordField, KeanuPhoneFold, KeanuProgress, KeanuScrollRow,
    KeanuSegmentedControl, KeanuSkeleton, KeanuStatusChip, KeanuSupportCode, KeanuTable, KeanuTooltip,
    InputsDemo, NavigationDemo, PagesDemo, PlaygroundPreview, StoryDemo,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrl: './examples.scss',
  template: `
    <div kMessages [width]="state.messages().width" [density]="example.density"></div>
    <main class="gallery-example" [attr.data-example]="example.name" [kDensity]="example.density">
      <fieldset class="gallery-example-content" [disabled]="example.disabled">
        @switch (example.name) {
          @case ('inputs')
          @case ('select')
          @case ('combobox')
          @case ('multiselect')
          @case ('tag-input')
          @case ('number-input')
          @case ('otp-input')
          @case ('date-picker')
          @case ('date-range-picker')
          @case ('time-picker')
          @case ('slider')
          @case ('range-slider')
          @case ('toggle')
          @case ('toggle-group') { <gallery-inputs /> }
          @case ('assistant') {
            <gallery-assistant [layout]="example.layout" />
          }
          @case ('login-page')
          @case ('courtesy-page')
          @case ('carousel')
          @case ('consent') {
            <gallery-pages />
          }
          @case ('scene')
          @case ('headline')
          @case ('steps')
          @case ('area-chart') { <gallery-story /> }
          @case ('card') {
            <article kCard [surface]="example.surface" [padding]="example.padding">
              <strong i18n="@@gallery.card.name">North</strong>
              <span i18n="@@gallery.card.detail">Project review</span>
            </article>
          }
          @case ('button')
          @case ('density') {
            <button type="button" kButton variant="primary" icon="add" [icons]="icons"
              [attr.aria-expanded]="panel() === 'create'" (click)="toggle('create')">{{ texts.newProject }}</button>
          }
          @case ('tooltip') {
            <button type="button" class="keanu-icon-button" (click)="toggle('search')" kTooltip="Search" i18n-kTooltip="@@gallery.icons.search">
              <span kIcon name="search" label="Search" i18n-label="@@gallery.icons.search"></span>
            </button>
          }
          @case ('icon') {
            <div class="gallery-row">
              @for (icon of iconsShown; track icon) { <span kIcon [name]="icon" [label]="icon"></span> }
            </div>
          }
          @case ('language-menu') {
            <span kLanguageMenu labelled [href]="languageHref"></span>
          }
          @case ('flag') {
            <div class="gallery-row">
              @for (language of languages; track language.locale) {
                <span kFlag [code]="language.flag"></span><span [lang]="language.locale">{{ language.nativeName }}</span>
              }
            </div>
          }
          @case ('scroll-row') {
            <nav kScrollRow class="gallery-tabs" aria-label="Sections of the sample project" i18n-aria-label="@@gallery.layout.row.label">
              @for (tab of tabs; track tab.id) {
                <a [href]="'#' + tab.id" [attr.aria-current]="tab.id === current() ? 'page' : null"
                  (click)="$event.preventDefault(); current.set(tab.id)">{{ tab.name }}</a>
              }
            </nav>
          }
          @case ('page-header')
          @case ('sidebar') {
            <gallery-navigation />
          }
          @case ('phone-fold') {
            <details kPhoneFold class="gallery-fold">
              <summary i18n="@@gallery.layout.filters">Filters</summary>
              <label class="keanu-field">
                <span class="keanu-field-label" i18n="@@gallery.layout.state">State</span>
                <select class="keanu-select">
                  <option i18n="@@gallery.layout.state.any">Any</option>
                  <option i18n="@@gallery.layout.state.open">Open</option>
                  <option i18n="@@gallery.layout.state.closed">Closed</option>
                </select>
              </label>
            </details>
          }
          @case ('command-palette') {
            <button type="button" kButton kCommands [commands]="commands" (chosen)="choose($event)">
              <span kIcon name="search"></span><span i18n="@@gallery.sheets.commands.open">Search the commands</span>
            </button>
          }
          @case ('confirmation') {
            <button type="button" kButton (click)="confirm()" i18n="@@gallery.sheets.archive.open">Archive the project</button>
          }
          @case ('question') {
            <button type="button" kButton (click)="question()" i18n="@@gallery.messages.ask">Ask about a new version</button>
          }
          @case ('support-code') {
            <span kSupportCode code="GA-3C7E19A0B5D2F846"></span>
          }
          @case ('copy-feedback') {
            <div class="gallery-copy">
              <span>ORD-2026-1042</span>
              <span kCopyFeedback value="ORD-2026-1042"
                label="Copy the reference" i18n-label="@@gallery.copy.label"
                copiedMessage="Reference copied" i18n-copiedMessage="@@gallery.copy.copied"
                manualMessage="Select the reference and copy it." i18n-manualMessage="@@gallery.copy.manual"></span>
            </div>
          }
          @case ('countdown') {
            <span kCountdown [deadline]="deadline"></span>
          }
          @case ('skeleton') {
            <div class="gallery-form">
              <div kSkeleton label="Loading the projects" i18n-label="@@gallery.lists.loadingLabel" [rows]="4"></div>
            </div>
          }
          @case ('progress') {
            <div class="gallery-form">
              <div kProgress label="Uploading the file" i18n-label="@@gallery.lists.uploading" [value]="40" percentage></div>
            </div>
          }
          @case ('password-field') {
            <div class="keanu-field gallery-form">
              <label class="keanu-field-label" for="sample-password" i18n="@@gallery.pages.password">Password</label>
              <span kPasswordField showLabel="Show password" i18n-showLabel="@@gallery.pages.showPassword"
                hideLabel="Hide password" i18n-hideLabel="@@gallery.pages.hidePassword" [disabled]="example.disabled">
                <input class="keanu-input" type="password" id="sample-password" autocomplete="new-password"
                  [disabled]="example.disabled" autocapitalize="none" spellcheck="false" />
              </span>
            </div>
          }
          @case ('field')
          @case ('field-error') {
            <div class="keanu-field gallery-form">
              <label class="keanu-field-label" for="project-name" i18n="@@gallery.lists.name">Name of the project</label>
              <input id="project-name" class="keanu-input" autocomplete="off" [attr.aria-invalid]="invalid() || null"
                [attr.aria-describedby]="invalid() ? 'project-error' : null" #name (input)="invalid.set(name.value.trim().length < 3)" />
              @if (invalid()) {
                <p id="project-error" kFieldError i18n="@@gallery.lists.nameError">Write a name of at least three letters.</p>
              }
            </div>
            @if (example.name === 'field') {
              <label class="keanu-field gallery-form">
                <span class="keanu-field-label" i18n="@@gallery.layout.state">State</span>
                <select class="keanu-select">
                  <option i18n="@@gallery.layout.state.open">Open</option>
                  <option i18n="@@gallery.layout.state.closed">Closed</option>
                </select>
              </label>
              <label class="keanu-field gallery-form">
                <span class="keanu-field-label" i18n="@@gallery.sheets.place.notes">Notes</span>
                <textarea class="keanu-textarea" rows="3"></textarea>
              </label>
            }
          }
          @case ('choice') {
            <label class="keanu-choice">
              <input type="checkbox" class="keanu-checkbox" checked />
              <span i18n="@@gallery.lists.push">Notification on the phone</span>
            </label>
          }
          @case ('switch') {
            <label class="keanu-choice">
              <input type="checkbox" role="switch" class="keanu-switch" checked />
              <span i18n="@@gallery.lists.aloud">Read the answers aloud</span>
            </label>
          }
          @case ('choices') {
            <fieldset class="keanu-choices">
              <legend class="keanu-choices-legend" i18n="@@gallery.lists.readers">Who can read the project</legend>
              <label class="keanu-choice">
                <input type="radio" name="readers" class="keanu-radio" checked />
                <span i18n="@@gallery.lists.onlyMe">Only me</span>
              </label>
              <label class="keanu-choice">
                <input type="radio" name="readers" class="keanu-radio" />
                <span i18n="@@gallery.lists.team">My team</span>
              </label>
            </fieldset>
          }
          @case ('segmented-control') {
            <div kSegmentedControl label="Period" i18n-label="@@gallery.lists.period" [options]="periods" value="week"></div>
          }
          @case ('table') {
            <div class="gallery-stack">
              <div kTable label="Projects" i18n-label="@@gallery.lists.tableLabel"
                [rows]="projects" [columns]="columns" [rowKey]="key" [size]="5" [sizes]="[5, 10, 25]">
                <ng-template kCell="tone" let-row>
                  <span kStatusChip [tone]="project(row).tone">{{ states[project(row).tone] }}</span>
                </ng-template>
              </div>
            </div>
          }
          @case ('kpi') {
            @if (tile; as figure) {
              <div class="gallery-form">
                <div kKpi [label]="figure.label" [value]="figure.value" [delta]="figure.delta"
                  period="on last month" i18n-period="@@gallery.kpi.period" [series]="figure.series ?? []"></div>
              </div>
            }
          }
          @default {
            <gallery-preview (action)="toggle($event)" />
          }
        }
        @if (panel() === 'create') {
          <label class="keanu-field gallery-form">
            <span class="keanu-field-label" i18n="@@gallery.lists.name">Name of the project</span>
            <input class="keanu-input" autocomplete="off" />
          </label>
        } @else if (panel() === 'filter') {
          <label class="keanu-field gallery-form">
            <span class="keanu-field-label" i18n="@@gallery.layout.state">State</span>
            <select class="keanu-select">
              <option i18n="@@gallery.layout.state.any">Any</option>
              <option i18n="@@gallery.layout.state.open">Open</option>
              <option i18n="@@gallery.layout.state.closed">Closed</option>
            </select>
          </label>
        } @else if (panel() === 'search') {
          <label class="keanu-field gallery-form">
            <span class="keanu-field-label" i18n="@@gallery.icons.search">Search</span>
            <input type="search" class="keanu-input" />
          </label>
        }
        @if (result()) {
          <p class="gallery-result" role="status">{{ result() }}</p>
        }
      </fieldset>
    </main>
  `,
})
export class Catalogue {
  private readonly feedback = inject(KeanuFeedback);
  private readonly sheets = inject(KeanuSheets);
  protected readonly state = inject(PlaygroundState);
  protected readonly example = readExample(location.search);
  protected readonly choice = readChoice(this.example.playground);
  protected readonly icons = (valueOf(this.choice, 'icons') || undefined) as Icons | undefined;
  protected readonly iconsShown = ['search', 'document', 'person', 'calendar', 'inbox', 'settings'] as const;
  protected readonly languages = KEANU_LANGUAGES;
  protected readonly languageHref = languageHref;
  protected readonly texts = TEXTS;
  protected readonly panel = signal<'create' | 'filter' | 'search' | null>(null);
  protected readonly invalid = signal(this.example.name === 'field-error');
  protected readonly deadline = Date.now() + 90_000;
  protected readonly commands = COMMANDS;
  protected readonly tabs = TABS;
  protected readonly current = signal('summary');
  protected readonly result = signal('');
  protected readonly periods = PERIODS;
  protected readonly tile = TILES[0];
  protected readonly columns = COLUMNS.slice(0, 3);
  protected readonly projects = PROJECTS;
  protected readonly states = STATES;
  protected readonly project = (row: unknown): Project => row as Project;
  protected readonly key = (row: Project): string => row.reference;

  protected toggle(action: 'create' | 'filter' | 'search'): void {
    this.panel.update((open) => open === action ? null : action);
  }

  constructor() {
    this.state.choice.set(this.choice);
  }

  protected choose(id: string): void {
    this.result.set(COMMANDS.find((command) => command.id === id)?.label ?? id);
  }

  protected confirm(): void {
    this.sheets.confirm({
      title: $localize`:@@gallery.sheets.archive.title:Archive the project?`,
      message: $localize`:@@gallery.sheets.archive.message:An archived project stays readable and can be restored.`,
      confirmLabel: $localize`:@@gallery.sheets.archive.confirm:Archive`,
    }).closed.subscribe((ok) => this.result.set(ok ? RESULTS.confirmed : RESULTS.cancelled));
  }

  protected async question(): Promise<void> {
    const accepted = await this.feedback.ask({
      message: $localize`:@@gallery.messages.version:A new version is ready.`,
      accept: $localize`:@@gallery.messages.reload:Reload`,
      decline: $localize`:@@gallery.messages.later:Later`,
    });
    this.result.set(accepted ? $localize`:@@gallery.messages.accepted:Answered: reload.` : $localize`:@@gallery.messages.declined:Answered: later.`);
  }
}
