# Angular selectors implementation plan

**Goal** — Give authors short, searchable Angular attributes and independently copyable templates and component files.

**Design** — Keep native buttons and links. Use a div for the responsive table because its grid, cards and pager are siblings. Keep legacy selectors, shared styles, controllers and package exports. Use Angular 22, Node 24 and pnpm 11 with no new dependencies.

## Work and checks

- [x] Render the new Button and Table hosts in their specs. Verify typed variants, legacy classes, projected cells and selection actions, then extract the templates and host styles and update the API report.
- [ ] Exercise the other public Angular selectors in the adapter and gallery. Split views into colocated files, keep shared renderers and preserve bound legacy inputs and projection slots. Run Angular builds, contract tests and lint.
- [ ] Test catalogue search, detail, the working list and code generation. Use example.html and example.ts for Angular. Verify both together with strict Angular compilation, and check React and HTML separately.
- [ ] Update conventions, examples, migration and AI guidance. Run repository, package, gallery and parity checks. Review local commits with Claude.

## Review focus

- Variant changes remove stale modifiers without losing the host's own classes.
- Narrow cards and desktop cells show the same projected detail.
- Bound directives, dialogs and projected actions still work with either spelling.
- Copying a configured example preserves the selected options and dependencies.
- Search distinguishes Angular attributes from HTML custom elements, including when a user pastes markup.

## Verification log

- TDD: button/button.spec.ts and table/table.spec.ts failed (NG8002 on variant, rows, columns and rowKey) -> passes. The UI package passed 351 Angular tests, extraction of 100 messages and all seven Node suites.
