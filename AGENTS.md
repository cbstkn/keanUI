# Working on keanUI

- Keep code and documentation in English. Ship Italian and English UI strings together.
- Check the shared manifest before adding a component. Reuse shared CSS and controllers. Keep Angular and React APIs idiomatic and test both. Document the supported HTML subset.
- Use the `@keanui` package scope, `keanu-` selector prefix, `--keanu-` token prefix and `Keanu` Angular class prefix.
- Verify 320 px layouts, keyboard operation, touch targets, contrast, light and dark themes. Prefer synthetic inputs and local assets. Keep credentials and user data out of source, examples and recordings.
- Add a failing test before a behaviour change. Update affected READMEs and examples. Run relevant checks from the root README.
- Use the skills in `skills/` for component selection, visual proposals and complete frontend migrations.
