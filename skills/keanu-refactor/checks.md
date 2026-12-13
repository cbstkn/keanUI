# Frontend migration review

Record the scope, acceptance criteria, project version, starting local changes, exclusions, assumptions, environment, commands and fixture seed. Keep all data synthetic. Replace every placeholder before review.

## Product coverage

| Route, role and state | Task and invariant | Current control → verified export | Slice and status | Desktop and phone captures | Risks and follow-up |
|---|---|---|---|---|---|
| /orders, editor, empty | Create first order once | button → Button | Shell, proposed | old.png / new.png and phone pair | Recheck read-only role |

Include loading, empty, populated, offline, denied, error, success, dialog and deep-link states where applicable. Explain unchanged routes, custom controls, excluded files and missing adapters. List all users of shared styles. Record why each migration helps.

## Evidence

| Check and command or steps | Before | After | Evidence and remaining risk |
|---|---|---|---|
| Build, lint, types, unit and end-to-end suites | | | |
| Route guards, redirects, back, refresh and unsaved state | | | |
| Data contracts, authorization, telemetry, retries and cancellation | | | |
| Forms, invalid input, server validation and duplicate submissions | | | |
| Keyboard order, focus return, accessible names, live regions and contrast | | | |
| 320 px, 44 px targets, overflow, desktop, zoom and reduced motion | | | |
| Locales, long labels, themes and forced colors | | | |
| Bundle size, network requests and layout stability | | | |
| Dependencies, generated files, secrets and unintended changes | | | |

Distinguish passed, failed, blocked and inapplicable checks. Include known baseline failures and reasons for any skipped coverage.

## Release and recovery

List the proposed files, removed dependencies, migration order, rollback conditions and checks to repeat after application. Record user approval, board digest, revision and final outcomes separately once reviewed so the approved record stays unchanged.
