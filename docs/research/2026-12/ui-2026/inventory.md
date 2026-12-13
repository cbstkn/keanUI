# Component inventory for the 2026 catalogue

A coverage matrix of every component the web libraries offer today, against what a 2026 catalogue is expected to have, read from source on `main` (with open branches noted where they add something).
Snapshot of 11 December 2026. Consult the live manifest for current support.
"Mockup" refers to the quiet proposal pages in [`mockups/src`](mockups/src/dashboard.html) (dashboard, projects, controls, overlays, palette, agent, home, composer); no `catalogue-*.html` or other screen pages existed when this was written.

## How to read it

- **Angular** is `@keanui/ui` (`web/angular/ui`), `@keanui/agent-ui` or `@keanui/home-ui`. **React** is `@keanui/ui-react` (`web/react/ui`), and the `agent-ui` and `home-ui` packages under `web/react`. **CSS/core** is an entry in [`ui-core/src/manifest.ts`](../../../../web/core/ui-core/src/manifest.ts) or [`agent-css/src/manifest.ts`](../../../../web/core/agent-css/src/manifest.ts) with its stylesheet in `ui-css` or `agent-css`.
- **CSS only** in the Angular and React columns: no component, the shared stylesheet draws the application's own markup (the manifest marks these `markup: 'application'`).
- The agent set is `preview` in its manifest; on `main`, `web/react/agent-ui` and `web/react/home-ui` export nothing (empty skeletons). A React agent set is in progress on `origin/claude/agent-ui-react-core` (C4a scaffold, not merged).
- `#82` is `origin/codex/modern-ui-research`, 13 commits ahead of `main`, which adds shared CSS for tabs, chips and a segmented track; it is not on `main`, so those rows still read "no".
- **Mockup** names the page(s) that draw the row. **Ticket** is a plan id; "none" means the piece exists in both frameworks and has no ticket of its own beyond the wave A tokens (A1, A2, A7); "new" means no ticket covers it yet.

## Actions

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Button | yes | yes | yes | controls, all pages | none | `button[keanuButton]`, `<Button>`; modifiers primary, danger, link. Busy state with spinner drawn, not built |
| Icon button | yes | yes | yes | controls, all pages | none | Button modifiers `keanu-icon-button`, `keanu-button-icon-only`, with `[keanuTooltip]` |
| Button group | no | no | no | no | new | Header actions are loose buttons |
| Toggle | no | no | no | home (scenes), composer (dictate) | new | `aria-pressed` buttons in the mockups only |
| Toggle group | no | no | no | home (scenes) | new | Scene row is a `role="group"` of pressed buttons |
| Copy feedback | yes | yes | yes | agent (copy button only) | none | `keanu-copy-feedback`, `<CopyFeedback>` |
| Dropdown menu | partial | partial | partial | composer (attach menu) | B8 | Only `keanu-language-menu` uses the CDK menu; B8 generalises it |
| Context menu | no | no | no | no | new | B8 is a menu button, not a right-click menu |

## Inputs

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Field | CSS only | CSS only | yes | controls | none | `keanu-field`, `-label`, `-hint` |
| Text input | CSS only | CSS only | yes | controls | none | `keanu-input` |
| Textarea | CSS only | CSS only | yes | controls | none | `keanu-textarea` |
| Select | CSS only | CSS only | yes | controls | none | `keanu-select` on a native select |
| Number input | no | no | no | controls (affix field) | new | Mockup draws prefix and suffix affixes; no stepper |
| Search field | no | no | no | projects, shell | B9 | With a keycap hint (B6) |
| Combobox / autocomplete | no | no | no | palette (as the palette) | B9 | APG combobox named in B9 |
| Multiselect | no | no | no | no | new | Controls draws a checkbox list instead |
| Tag input | no | no | no | no | new | #82 adds `keanu-chip-remove` for input chips |
| OTP input | no | no | no | no | new | |
| File upload / dropzone | partial | no | partial | composer | C1 | Only inside the composer: `keanu-agent-attachments` with its `drop` part; no generic upload |
| Date picker | no | no | no | no | new | Only formats exist (`keanuDate`, `<DateText>`) |
| Date range picker | no | no | no | no | new | |
| Time picker | no | no | no | no | new | |
| Calendar | no | no | no | no | new | |
| Slider | no | no | no | home (blinds) | C4 | `keanu-home-panel` uses a native range; ui-css has no class for it |
| Range slider | no | no | no | no | new | |
| Form layout and validation | partial | partial | partial | controls | new | Field and field error exist; no form layout or validation summary |
| Field error | yes | yes | yes | controls | none | `[keanuFieldError]`, `<FieldError>` |

## Choice

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Checkbox | CSS only | CSS only | yes | controls, projects, overlays | none | `keanu-choice` with `keanu-checkbox`; mixed state drawn in projects |
| Radio | CSS only | CSS only | yes | controls | none | `keanu-radio` in a `keanu-choices` fieldset |
| Switch | CSS only | CSS only | yes | controls, home | none | `role="switch"` checkbox in a `keanu-choice` |
| Segmented control | no | no | no | dashboard, projects | B1 | #82 adds `keanu-segmented`; B1 answer: radios in `keanu-choices` |

## Navigation

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Tabs | no | no | no | projects | B7 | Gallery uses `[keanuScrollRow]` as tabs; #82 adds a `tabs()` mixin |
| Breadcrumb | no | no | no | shell bar (one crumb) | new | Shell bar shows the current page only |
| Pagination / pager | yes | yes | yes | projects | none | `keanu-pager`, `<Pager>`; mockup draws numbered pages, which the pager does not offer |
| Navigation menu | no | no | no | no | new | Side navigation counted under sidebar |
| Menubar | no | no | no | no | new | |
| Stepper | no | no | no | no | new | |
| Command palette | no | no | no | palette, shell (trigger) | B9 | |
| Language menu | yes | yes | yes | no | none | `keanu-language-menu`, `<LanguageMenu>` |
| Flag | yes | yes | yes | no | none | `keanu-flag`, `<Flag>` (extra row) |
| Keycap (kbd) | no | no | no | palette, projects, shell | B6 | |

## Overlays

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Dialog | yes | yes | yes | overlays | none | `KeanuSheets` with `[keanuDialogHeader]` and parts; `useSheet`, `<DialogHeader>` |
| Confirmation | yes | yes | yes | overlays | none | `keanu-confirmation`, `<Confirmation>`; alertdialog |
| Drawer / side sheet | yes | yes | yes | no | none | `side-sheet` via `KeanuSheets` / `useSheet` |
| Bottom sheet | yes | yes | yes | overlays (phone), composer (phone) | none | What a dialog becomes on a phone; swipe to close |
| Popover | no | no | no | no | new | |
| Hover card | no | no | no | no | new | |
| Tooltip | yes | yes | yes | no | none | `[keanuTooltip]`, `<Tooltip>` |
| Link dialog (agent) | yes | no | yes | no | C3 | `keanu-agent-link-dialog`: confirms leaving for an external link (extra row) |

## Feedback

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Alert / notice | yes | yes | yes | overlays, home | A3 | `keanu-notice`, `<Notice>`; tones and inline, banner, toast surfaces |
| Toast / floating messages | yes | yes | yes | overlays | none | `keanu-messages`, `<Messages>` holding toast notices; offline and undo states |
| Question | yes | yes | yes | no | none | `keanu-question`, `<Question>`: a question inside the floating messages (extra row) |
| Countdown | yes | yes | yes | no | none | `keanu-countdown`, `<Countdown>` (extra row) |
| Support code | yes | yes | yes | projects, overlays | none | `keanu-support-code`, `<SupportCode>` |
| Incident feedback | yes | yes | yes | no | none | `KeanuFeedback` service, `useFeedback` (extra row) |
| Empty state | yes | yes | yes | projects | none | `keanu-empty-state`, `<EmptyState>`; kinds first-use, filtered-empty, no-permission, no-data |
| Error state | partial | partial | partial | projects | new | No failed kind in the empty state; built today from a notice and a support code |
| Loading / skeleton | yes | yes | yes | projects | A5 | `keanu-skeleton`, `<Skeleton>` |
| Progress bar | yes | yes | yes | projects, composer | none | `keanu-progress`, `<Progress>` |
| Progress ring / spinner | no | no | no | controls, agent, composer | new | Busy button, running tool step, upload ring |

## Data display

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Data table | no | no | partial | projects, dashboard | B2 | Only the `scroll-area()` mixin |
| Stat / KPI tile | no | no | no | dashboard, overlays, palette, home | B3 | |
| Status chip | yes | yes | yes | controls, dashboard, projects, home | none | `keanu-status-chip`, `<StatusChip>` |
| Status dot | no | no | no | home ("Live") | new | `keanu-home-panel` draws its own presence dot |
| Badge | no | no | no | controls, projects (count) | new | Closest is the status chip; #82 adds `keanu-chip-count` |
| Avatar | no | no | no | controls, dashboard, projects, palette, shell | new | |
| Avatar group | no | no | no | controls, shell bar | new | |
| Card | no | no | no | all pages (panels) | new | #82 adds `keanu-list-panel` |
| Accordion | no | no | no | no | new | |
| Collapsible | partial | partial | partial | no | new | `details[keanuPhoneFold]` folds on a phone only; agent reasoning and tool call are disclosures |
| Carousel | no | no | no | no | new | |
| Timeline | no | no | no | no | new | Home activity is a plain list |
| Tree view | no | no | no | no | new | |
| Separator | no | no | no | composer (menu rule) | new | |
| Icon | yes | yes | yes | all pages | none | `keanu-icon`, `<Icon>` (extra row) |
| Date and reference formats | yes | yes | yes | no | none | `keanuDate`, `keanuReference` pipes; `<DateText>`, `<ReferenceText>` (extra row) |

## Charts

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Chart line | no | no | no | dashboard, palette | B5 | Revenue against last year |
| Chart bar | no | no | no | home, dashboard (ranked bars) | B5 | Energy by hour; dashboard draws a ranked bar list |
| Chart area | no | no | no | dashboard (fill under the line) | new | B5 lists line, bar and stacked bar only |
| Chart share (stacked bar) | no | no | no | no | B5 | No donut, per Hallmark `data-viz.md` |
| Sparkline | no | no | no | dashboard, home | B3 | Inside the stat tile only, per the B3 answer |

## Layout

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Sidebar / app shell | no | no | partial | all pages (shell) | B4 | `app-shell()` and `page-content()` mixins only; B4 waits for its ADR |
| Top bar | no | no | no | all pages (shell) | B4 | #82 adds `keanu-shell-header` |
| Page header | yes | yes | yes | all pages | A4 | `keanu-page-header`, `<PageHeader>` (extra row) |
| Scroll area / scroll row | yes | yes | yes | no | none | `[keanuScrollRow]`, `<ScrollRow>`; `scroll-area()` mixin |
| Phone fold | yes | yes | yes | no | none | `details[keanuPhoneFold]`, `<PhoneFold>` (extra row) |
| Density | yes | yes | yes | no | none | `[keanuDensity]`, `<Density>` (extra row) |
| Resizable panels | no | no | no | no | new | |

## Agent

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Thread | yes | no | yes | agent | none | `keanu-agent-thread`; React on the C4a branch |
| Message list | yes | no | yes | agent | none | `keanu-agent-messages` (extra row) |
| Message | yes | no | yes | agent | none | `keanu-agent-message` |
| Composer | yes | no | yes | agent, composer | C1 | `keanu-agent-composer`; dictation, private mode and attach menu drawn, not built |
| Attachments | yes | no | yes | composer | C1 | `keanu-agent-attachments` |
| Tool call | yes | no | yes | agent | C2 | `keanu-agent-tool-call` |
| Approval | yes | no | yes | agent | C2 | `keanu-agent-approval` |
| Citation | yes | no | yes | agent | C3 | `button.keanu-agent-citation` |
| Sources | yes | no | yes | agent | C3 | `keanu-agent-sources`, `keanu-agent-sources-panel` |
| Markdown | yes | no | yes | agent (paragraphs only) | none | `keanu-agent-markdown` over `@keanui/agent-markdown` |
| Reasoning | yes | no | yes | no | new | `keanu-agent-reasoning` |
| Suggestions | yes | no | yes | no | new | `keanu-agent-suggestions` |
| Activity | yes | no | yes | unclear | C2 | `keanu-agent-activity`; the running step in agent may stand for it |
| Message actions | partial | no | yes | agent (copy, try again) | new | `keanu-agent-actions` offers copy only |

## Home

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Panel | yes | no | partial | home | C4 | `keanu-home-panel`, preview; manifest in `home-ui/src/manifest.ts`, styles inline |
| Room | partial | no | no | home | C4 | An `article` inside the panel, not a component |
| Scene | no | no | no | home | new | |
| Device control | partial | no | no | home (slider, switch) | C4 | Lights button and a native range inside the panel |
| Home confirmation | yes | no | partial | no | new | `keanu-home-confirmation`, preview (extra row) |

## Screens

| Component | Angular | React | CSS/core | Mockup | Ticket | Note |
|---|---|---|---|---|---|---|
| Notifications centre | no | no | no | shell (bell button only) | new | |
| Settings page | no | no | no | controls (notification switches) | new | |
| Sign in | no | no | no | no | new | |
| MFA | no | no | no | no | new | |
| Onboarding | no | no | no | no | new | |
| Search results | no | no | no | palette (grouped results) | B9 | |
| Profile | no | no | no | no | new | Shell footer shows the person only |
| Dashboard | no | no | no | dashboard | D1 | Gallery overview in the shell (extra row) |
| List with filters | no | no | no | projects | B2 | Tabs, segmented filter, search, selection bar (extra row) |

## Totals

"Angular" and "React" count yes and partial; "CSS only" counts rows drawn by the stylesheet alone; "drawn" counts rows any mockup draws, fully or in part (unclear excluded).

| Group | Rows | Angular | React | CSS only | Drawn |
|---|---|---|---|---|---|
| Actions | 8 | 4 | 4 | 0 | 6 |
| Inputs | 19 | 3 | 2 | 4 | 11 |
| Choice | 4 | 0 | 0 | 3 | 4 |
| Navigation | 10 | 3 | 3 | 0 | 5 |
| Overlays | 8 | 6 | 5 | 0 | 3 |
| Feedback | 11 | 10 | 10 | 0 | 8 |
| Data display | 16 | 4 | 4 | 0 | 10 |
| Charts | 5 | 0 | 0 | 0 | 4 |
| Layout | 7 | 4 | 4 | 0 | 3 |
| Agent | 14 | 14 | 0 | 0 | 11 |
| Home | 5 | 4 | 0 | 0 | 4 |
| Screens | 9 | 0 | 0 | 0 | 5 |
| **All** | **116** | **52** | **32** | **7** | **74** |
