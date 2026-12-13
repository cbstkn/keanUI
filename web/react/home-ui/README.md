# Home panel for React · `web/react/home-ui/`

![The parts of @keanui/home-ui-react and what it talks to](docs/overview.svg)

The React twin of the home panel, held to its manifest and to parity with the Angular one.

**Status:** empty skeleton, closed until its first release · **Version:** 0.0.0

## The parts

What the first slices will build, one entry for each box of the diagram.

| Part | What it does |
|---|---|
| Panel | Now strip, rooms, energy, activity. |
| Confirmation | Risk badge, countdown, focus on Cancel. |

## Main flows

None yet. Each flow gets its own section and diagram when its code lands.

## Examples

None yet. Every example will be taken from a test, so it cannot go stale.

## Reference

- **Install:** `pnpm add @keanui/home-ui-react` from GitHub Packages once released (how a release works); the first release opens the package by removing `"private": true`.

## Security

Not yet assessed: the security notes of this package arrive with its first slice. It handles no secret and no personal data.

## Working on this package

Today the folder holds `package.json`, a strict TypeScript setup like `design/` (`tsconfig.json`, `tsconfig.build.json`), `src/index.ts` and one test on Node's own runner. `./check homeui` installs with the frozen lockfile and runs lint, type check, tests and build; `pnpm --filter @keanui/home-ui-react test` runs the test alone.

## TODO after the React gallery and parity guard are available

- Implement the panel and dialog against the [Angular package's manifest and data source](../../angular/home-ui/README.md).
- Match the panel sections, the application-owned assistant slot and the home wire contract.
- Match the native modal behavior, Cancel focus and focus restoration, plain-text summary, risk, countdown and step-up decision flow.
- Add the synthetic house to the React gallery and exercise every manifest state with the gallery guards and cross-framework parity checks.
