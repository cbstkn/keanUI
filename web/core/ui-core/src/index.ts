/**
 * `@keanui/ui-core`: the framework-free part of the UI components. Plain TypeScript stores and functions, no framework
 * import and no DOM at module load, so the same logic runs under Angular, under React and on a server. The component
 * manifest is its own entry point, `@keanui/ui-core/manifest`.
 */
export { CAROUSEL_LAYOUTS, carouselIndex, carouselKey, carouselSwipe, carouselImage, type CarouselLayout, type CarouselSlide } from './carousel.ts';
export { AREA_CHART_HEIGHT, AREA_CHART_WIDTH, AREA_SHAPES, areaChart, type AreaPoint, type AreaShape } from './area-chart.ts';
export { type StepItem, stepIndex, stepKey } from './steps.ts';
export type { LoginCredentials, LoginPageCopy, CourtesyPageCopy, CourtesyStatus } from './pages.ts';
export { createStore, mapStore, type Store, type WritableStore } from './store.ts';
export { type Clock, type ManualClock, manualClock, systemClock } from './clock.ts';
export {
  CARD_PADDINGS,
  CARD_SURFACES,
  type CardPadding,
  type CardSurface,
  chosenDensity,
  chosenIcons,
  DENSITIES,
  type Density,
  HEADLINE_ALIGNS,
  HEADLINE_LEVELS,
  HEADLINE_SIZES,
  type HeadlineAlign,
  type HeadlineLevel,
  type HeadlineSize,
  ICONS,
  type Icons,
  SCENE_LAYOUTS,
  type SceneLayout,
  type UiOptions,
  type Width,
  WIDTHS,
} from './variants.ts';
export {
  LISTED_PAGES,
  PAGER_LAYOUTS,
  pageAfterResize,
  type PagerInput,
  type PagerLayout,
  type PagerModel,
  pagerModel,
  type PagerRange,
  typedPage,
} from './pager.ts';
export {
  DIALOG_WIDTHS,
  type DragMove,
  PHONE_BELOW,
  PHONE_QUERY,
  releaseSpeed,
  sheetPresentation,
  sheetWidth,
  SIDE_SHEET_WIDTHS,
  SPEED_WINDOW,
  swipeOutcome,
} from './sheets.ts';
export { TOOLTIP_TIMES, type TooltipGroup, tooltipGroup } from './tooltip.ts';
export {
  createFeedback,
  currentOutcome,
  currentQuestion,
  type Feedback,
  type FeedbackIncident,
  type FeedbackOutcome,
  type FeedbackQuestion,
  type FeedbackState,
  type IncidentTone,
  incidentTone,
  isAnnounced,
  isReported,
  newSupportCode,
  shownIncidents,
} from './feedback.ts';
export {
  foldedMessages,
  MESSAGE_TIMES,
  messageOrder,
  type MessageTimers,
  messageTimers,
  type MessageTimes,
  nextWords,
  OPEN_ON_PHONE,
  type TimedMessage,
  timedMessages,
  waitsForCountdown,
} from './messages.ts';
export { type Catalogue, CATALOGUES, catalogueLanguage, message, type MessageId, MESSAGE_IDS } from './catalogue.ts';
export {
  formatDelta,
  formatKpi,
  KPI_SPARKLINE_HEIGHT,
  KPI_SPARKLINE_WIDTH,
  type KpiDelta,
  type KpiDirection,
  kpiDirection,
  type KpiFormat,
  type KpiTone,
  sparkline,
  trendSummary,
} from './kpi.ts';
export { dateFormatter, formatDate, formatNumber, formatReference, isUuid, type KnownPerson, type ReferenceLabel } from './format.ts';
export { createTableStore, formatCell, type PageSelection, type TableColumn, type TableOptions, type TableSort, type TableState, type TableStore } from './table.ts';
export {
  type Command,
  COMMAND_COUNT_DELAY_MS,
  type CommandGroup,
  type CommandState,
  type CommandStore,
  type CommandStoreOptions,
  createCommandStore,
} from './commands.ts';
export { commandShortcut, createShortcutOwner, type ShortcutClaim, type ShortcutOwner } from './shortcuts.ts';
export {
  type AssistantAction,
  type AssistantApproval,
  type AssistantBranch,
  type AssistantFeedback,
  assistantCommands,
  type AssistantDecision,
  type AssistantLayout,
  type AssistantMessage,
  type AssistantSource,
  type AssistantTool,
  assistantSendKey,
} from './assistant.ts';
export * from './interactions.ts';
export * from './data.ts';
export { createConsent, type ConsentController, type ConsentOptions, type ConsentPurpose, type ConsentDecision, type ConsentStorage, type ConsentLabels } from './consent.ts';
