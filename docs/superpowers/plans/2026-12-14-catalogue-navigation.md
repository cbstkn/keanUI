# Catalogue navigation implementation plan

**Goal** — Keep each component page about the working example, with its own code, variants, properties, relevant guidance and list actions.

**Approved design** — Reuse the static hash router, sidebar, gallery frames, list and bilingual strings. Give setup, practical guides and AI downloads independent destinations. A nested setup tab can show an unrelated example under a component title. Replace it with direct links and resolve old bookmarks in place. Preserve visual styling pending layout feedback.

**Constraints** — Node 24, pnpm 11, no new dependencies. Stay on the current branch. Assemble and test a temporary copy with the compiled galleries. Leave the Angular example generator, list editor and React code to their owners.

## Review focus

- Old component and setup links with a recipe must show the recipe title and survive Back and reload.
- Bad recipe names must never select unrelated code.
- A pasted Angular attribute must find its component without advertising unsupported bindings.
- Long titles, keyboard navigation and list access must work at 320 px in both languages and themes.
- A configured example must retain its settings in each copied file and the full source.

### Task 1: Separate destinations and search

- [x] Reproduce the button/table mismatch and missing destinations in web/catalogue/test/{pages,navigation}.test.mjs. Cover keyboard search, legacy selectors, contextual links, downloads and the list.
- [x] Run the targeted Playwright tests and confirm the old route, tabs and results fail.
- [x] Update web/catalogue/site/{app,navigation,messages}.mjs and site.css. Use #setup, #overview, #guides, #guides?recipe=records and #ai. Keep the existing #styles and #inputs paths. Canonicalize list and inventory links through url().
- [x] Run node --test web/catalogue/test/{navigation,pages}.test.mjs in the assembled copy and commit by path.

### Task 2: Show and copy configured examples

- [x] Add failing browser checks in web/catalogue/test/pages.test.mjs for separate source files, clipboard content, variants and adapter switching.
- [x] Use angularFiles(source) in site/app.mjs for example.html and example.ts with an inline copy action. Keep React TSX and the supported Web Components separate.
- [x] Update web/catalogue/README.md. Assemble again, run pnpm catalogue:test and lint, inspect desktop and mobile, then commit by path and review.

## Verification log

- TDD: pages.test.mjs and navigation.test.mjs failed (button title above table code, unavailable shortcuts, global downloads on components and missing selector searches) -> passes. The two suites passed 54 tests in Chromium, including the new aliases from the Angular adapter.

- TDD: pages.test.mjs failed (one mixed Angular block, an ambiguous React label, narrow screens requiring horizontal scrolling and a demo link dropping appearance) -> passes. The catalogue suite passed 118 tests with two test workers. Additional browser checks covered the active section and the HTML demo URL, both languages, light and dark themes, keyboard input, touch targets and contrast.

- TDD: pages.test.mjs failed (the inventory test waited for a legacy Angular host around an already visible button) -> passes against both element and attribute hosts. Check the interactive controls directly and expand the reasoning details with Enter.
