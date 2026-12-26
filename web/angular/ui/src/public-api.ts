/**
 * `@keanui/ui`: brandable, mobile-first Angular components. Every colour, size and
 * font comes from the custom properties of `@keanui/design`; every text the reader
 * sees is an Angular i18n message with an Italian and an English translation in `i18n/`.
 */

// Layout
export type { LoginCredentials, LoginPageCopy, CourtesyPageCopy, CourtesyStatus } from '@keanui/ui-core';
export { createConsent, type ConsentController, type ConsentOptions, type ConsentPurpose, type ConsentDecision, type ConsentStorage, type ConsentLabels } from '@keanui/ui-core';
export { KeanuCarousel, type CarouselLayout, type CarouselSlide } from './carousel/carousel';
export { KeanuPasswordField } from './forms/password-field';
export { KeanuLoginPage } from './pages/login-page';
export { KeanuCourtesyPage } from './pages/courtesy-page';
export { KeanuConsent } from './consent/consent';
export { KeanuCard, type CardPadding, type CardSurface } from './card/card';
export { KeanuScene, type SceneLayout } from './scene/scene';
export { KeanuHeadline, type HeadlineAlign, type HeadlineLevel, type HeadlineSize } from './headline/headline';
export { KeanuSteps, type StepItem } from './steps/steps';
export { KeanuAreaChart, type AreaPoint, type AreaShape } from './area-chart/area-chart';
export { KeanuPageHeader, type PageHeaderLayout } from './layout/page-header';
export { KeanuPhoneFold } from './layout/phone-fold';
export { KeanuScrollRow } from './layout/scroll-row';

// Dialogs and sheets
export { KeanuConfirmation, type ConfirmationOptions } from './sheet/confirmation';
export {
  KeanuDialogActions,
  KeanuDialogClose,
  KeanuDialogContent,
  KeanuDialogHeader,
  KeanuDialogTitle,
} from './sheet/dialog-parts';
export { isPhone, KeanuSheets, type SheetConfig } from './sheet/sheets';

// Feedback
export { KeanuCopyFeedback } from './feedback/copy-feedback';
export { KeanuCountdown } from './feedback/countdown';
export {
  KEANU_SUPPORT_CODE_PREFIX,
  KeanuFeedback,
  newSupportCode,
  type FeedbackIncident,
  type FeedbackOutcome,
  type FeedbackQuestion,
  type IncidentTone,
} from './feedback/feedback';
export { KEANU_MESSAGE_TIMES, KeanuMessages, type MessageTimes } from './feedback/messages';
export { KeanuNotice, type NoticeSurface, type NoticeTone } from './feedback/notice';
export { KeanuPreventClickThrough } from './feedback/prevent-click-through';
export { KeanuQuestion } from './feedback/question';
export { KeanuSupportCode } from './feedback/support-code';

// States of a region
export { KeanuEmptyState, type EmptyStateKind } from './states/empty-state';
export { KeanuFieldError } from './states/field-error';
export { KeanuProgress } from './states/progress';
export { KeanuSkeleton } from './states/skeleton';

// Lists, statuses, formats
export { KeanuPager, type ListTop, type PagerLayout } from './pagination/pager';
export { KeanuStatusChip, type StatusTone } from './status/status-chip';
export { KeanuSegmentedControl, type SegmentedOption } from './choices/segmented-control';
export { KeanuKpi, type KpiDelta, type KpiFormat, type KpiState, type KpiTone } from './kpi/kpi';
export { KeanuCell, KeanuTable, type TableState } from './table/table';
export { KeanuCommandPalette, KeanuCommands, KeanuCommandsTrigger, type CommandsOptions } from './commands/commands';
export { KeanuSidebar, type SidebarItem, type SidebarNavigation, type SidebarSection } from './sidebar/sidebar';
export { type Command, type TableColumn, type TableSort } from '@keanui/ui-core';
export { dateFormatter, KEANU_TIME_ZONE, KeanuDatePipe } from './format/date';
export { displayReference, isUuid, KeanuReferencePipe, type KnownPerson } from './format/reference';

// Languages
export { KeanuFlag, type FlagCode } from './i18n/flag';
export { KeanuLanguageMenu, type LanguageHref } from './i18n/language-menu';
export { KEANU_LANGUAGES, languageOf, type Language } from './i18n/languages';

// Icons
export { KeanuIcon } from './icon/icon';

// Variants: the options of every component, a button with an icon, the tooltip of an icon-only control
export { KeanuButton, type ButtonVariant } from './button/button';
export { applyDensity, KeanuDensity } from './variants/density';
export { KeanuTooltip, KeanuTooltipPane } from './variants/tooltip';
export {
  ICONS,
  KEANU_UI_OPTIONS,
  KeanuIconsAround,
  provideKeanuUi,
  WIDTHS,
  type Icons,
  type KeanuUiOptions,
  type Width,
} from './variants/variants';
export type { Density } from '@keanui/design';

// A conversation owned by the application
export { KeanuAssistant } from './assistant/assistant';
export type { AssistantAction, AssistantApproval, AssistantBranch, AssistantDecision, AssistantFeedback, AssistantLayout, AssistantMessage, AssistantSource, AssistantTool } from '@keanui/ui-core';

// Reactive form validation
export { KeanuField } from './forms/field';
export { injectAutocomplete, injectDataTable, injectDragDrop, injectFilters, injectHotkeys, injectPreferences, injectStore, injectTheme, injectUpload } from './bindings/controllers';
export { KeanuDataTable } from './bindings/data-table';
export { KeanuSelect } from './forms/select';
export { KeanuCombobox } from './forms/combobox';
export { KeanuMultiselect } from './forms/multiselect';
export { KeanuTagInput } from './forms/tag-input';
export { KeanuNumberInput } from './forms/number-input';
export { KeanuOtpInput } from './forms/otp-input';
export { KeanuDatePicker } from './forms/date-picker';
export { KeanuDateRangePicker } from './forms/date-range-picker';
export { KeanuTimePicker } from './forms/time-picker';
export { KeanuSlider } from './forms/slider';
export { KeanuRangeSlider } from './forms/range-slider';
export { KeanuToggle } from './forms/toggle';
export { KeanuToggleGroup } from './forms/toggle-group';
export type { InputOption, InputOptions, InputValues } from '@keanui/ui-inputs';
