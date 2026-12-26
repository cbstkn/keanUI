/**
 * `@keanui/ui-react`: the React twin of `@keanui/ui`. The same components without their Angular prefix, the same options,
 * values and defaults, and the same elements, classes and state attributes, drawn by `@keanui/ui-css`; the logic comes
 * from the stores of `@keanui/ui-core`, the texts from its catalogues. Every tree sits in a `UiProvider`. No side effects.
 */

// Bindings and provider
export { useStore } from './bindings/store.ts';
export { isPhone } from './bindings/media.ts';
export { UiProvider, type UiProviderProps } from './provider/provider.tsx';
export { useFeedback, useLocale, useText, type Text } from './provider/texts.ts';
export type { DataAttributes, RenderProp } from './host.ts';

// Variants: the options of every component, the button with an icon, the tooltip of an icon-only control
export { Density, type DensityProps } from './variants/density.tsx';
export { applyDensity } from './variants/sizes.ts';
export { IconsAround } from './variants/icons-around.tsx';
export { Tooltip, type TooltipProps } from './variants/tooltip.tsx';
export { Button, type ButtonProps } from './button/button.tsx';
export { Icon, type IconProps } from './icon/icon.tsx';

// Layout
export type { LoginCredentials, LoginPageCopy, CourtesyPageCopy, CourtesyStatus } from '@keanui/ui-core';
export { createConsent, type ConsentController, type ConsentOptions, type ConsentPurpose, type ConsentDecision, type ConsentStorage, type ConsentLabels } from '@keanui/ui-core';
export { Carousel, type CarouselLayout, type CarouselSlide, type CarouselProps } from './carousel/carousel.tsx';
export { PasswordField, type PasswordFieldProps } from './forms/password-field.tsx';
export { LoginPage, type LoginPageProps } from './pages/login-page.tsx';
export { CourtesyPage, type CourtesyPageProps } from './pages/courtesy-page.tsx';
export { Consent, type ConsentProps } from './consent/consent.tsx';
export { Card, type CardProps, type CardPadding, type CardSurface } from './card/card.tsx';
export { Scene, type SceneLayout, type SceneProps } from './scene/scene.tsx';
export { Headline, type HeadlineAlign, type HeadlineLevel, type HeadlineProps, type HeadlineSize } from './headline/headline.tsx';
export { type StepItem, Steps, type StepsProps } from './steps/steps.tsx';
export { AreaChart, type AreaChartProps, type AreaPoint, type AreaShape } from './area-chart/area-chart.tsx';
export { PageHeader, type PageHeaderHandle, type PageHeaderLayout, type PageHeaderProps } from './layout/page-header.tsx';
export { PhoneFold, type PhoneFoldProps } from './layout/phone-fold.tsx';
export { ScrollRow, type ScrollRowProps } from './layout/scroll-row.tsx';

// States of a region
export { EmptyState, type EmptyStateKind, type EmptyStateProps } from './states/empty-state.tsx';
export { FieldError, type FieldErrorProps } from './states/field-error.tsx';
export { Progress, type ProgressProps } from './states/progress.tsx';
export { Skeleton, type SkeletonProps } from './states/skeleton.tsx';

// Messages in a page, the support code and the copy, the wait before a retry
export { Notice, type NoticeProps, type NoticeSurface, type NoticeTone } from './feedback/notice.tsx';
export { SupportCode, type SupportCodeProps } from './feedback/support-code.tsx';
export { CopyFeedback, type CopyFeedbackProps } from './feedback/copy-feedback.tsx';
export { Countdown, type CountdownProps } from './feedback/countdown.tsx';

// The floating messages of the application and the question they ask
export { Messages, type MessagesProps } from './feedback/messages.tsx';
export { Question, type QuestionProps } from './feedback/question.tsx';
export { PreventClickThrough, type PreventClickThroughProps } from './feedback/prevent-click-through.tsx';

// Dialogs and sheets
export { type AutoFocus, type SheetConfig, type SheetProps, type SheetRef, type Sheets, useSheet } from './sheet/sheets.tsx';
export { type SheetsWithConfirm, useSheets } from './sheet/use-sheets.ts';
export { type Commands, type CommandsOptions, CommandsTrigger, type CommandsTriggerProps, useCommands } from './commands/commands.tsx';
export { DialogActions, DialogClose, type DialogCloseProps, DialogContent, DialogHeader, type DialogPartProps, DialogTitle } from './sheet/dialog-parts.tsx';
export { Confirmation, type ConfirmationOptions } from './sheet/confirmation.tsx';

// The pages of a list
export { type ListTop, Pager, type PagerLayout, type PagerProps } from './pagination/pager.tsx';

// Statuses and formats
export { StatusChip, type StatusChipProps, type StatusTone } from './status/status-chip.tsx';
export { Table, type TableProps, type TableState } from './table/table.tsx';
export { Kpi, type KpiDelta, type KpiFormat, type KpiProps, type KpiState, type KpiTone } from './kpi/kpi.tsx';
export { Sidebar, type SidebarItem, type SidebarLinkProps, type SidebarProps, type SidebarSection } from './sidebar/sidebar.tsx';
export { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './choices/segmented-control.tsx';
export { dateFormatter } from './format/date.ts';
export { DateText, type DateTextProps } from './format/date-text.tsx';
export { displayReference, isUuid, type KnownPerson } from './format/reference.ts';
export { ReferenceText, type ReferenceTextProps } from './format/reference-text.tsx';

// Languages
export { Flag, type FlagCode } from './i18n/flag.tsx';
export { LanguageMenu, type LanguageHref, type LanguageMenuProps } from './i18n/language-menu.tsx';
export { KEANU_LANGUAGES, languageOf, type Language } from './i18n/languages.ts';

// The vocabulary of @keanui/ui-core, as @keanui/ui exports it
export {
  type FeedbackIncident,
  type FeedbackOutcome,
  type FeedbackQuestion,
  ICONS,
  type Icons,
  type IncidentTone,
  type MessageTimes,
  newSupportCode,
  type Command,
  type TableColumn,
  type TableSort,
  type UiOptions,
  type Width,
  WIDTHS,
} from '@keanui/ui-core';

// A conversation owned by the application
export { Assistant, type AssistantProps } from './assistant/assistant.tsx';
export type { AssistantAction, AssistantApproval, AssistantBranch, AssistantDecision, AssistantFeedback, AssistantLayout, AssistantMessage, AssistantSource, AssistantTool } from '@keanui/ui-core';

// Validation and field bindings
export { useForm, useSegmentedField, type FieldBinding, type Form } from './forms/form.tsx';
export { useAutocomplete, useDataTable, useDragDrop, useFilters, useHotkeys, usePreferences, useTheme, useUpload } from './bindings/controllers.ts';
export { useOnline } from './bindings/online.ts';
export { usePhone } from './bindings/media.ts';
export { type InputProps, Select, Combobox, Multiselect, TagInput, NumberInput, OtpInput, DatePicker, DateRangePicker, TimePicker, Slider, RangeSlider, Toggle, ToggleGroup } from './forms/inputs.tsx';
export type { InputOption, InputOptions, InputValues } from '@keanui/ui-inputs';
