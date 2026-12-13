# Third-party notices

`@keanui/ui-react` contains material from the open-source work below. Its licence travels with the package and with every copy made from it. The icons come from `@keanui/design`, whose own notices list their source.

## Dependencies

What the package installs with it, or uses to build and test itself. None of them is copied into the package; each keeps its own licence in its own folder. Every one is MIT, which the licence policy of the repository allows (ADR-0015).

| Package | Version | Licence | Why |
|---|---|---|---|
| `@base-ui/react` | 1.9.0 | MIT | The headless primitives: the tooltip's placement now, the dialog and the menu later; `useRender` for the `render` prop |
| `@base-ui/utils`, `@floating-ui/react-dom`, `@floating-ui/utils`, `use-sync-external-store`, `@babel/runtime` | 0.5.0, 2.1.9, 0.2.12, 1.7.0, 8.1.5 | MIT | What `@base-ui/react` installs with it |
| `react`, `react-dom` | 19.3.1 (peer `^19.2.0`) | MIT | The framework |
| `react-hook-form` | 7.90.0 (peer `^7.90.0`) | MIT | Form state, native field registration, controlled input binding and validation |
| `@testing-library/react` | 16.3.3 (optional peer of `./testing`) | MIT | `renderWithUi` of the testing entry, and the tests |
| `@testing-library/dom`, `@testing-library/user-event` | 10.4.2, 14.6.14 | MIT | The tests: queries and the reader's keys and pointer |
| `@types/react`, `@types/react-dom` | 19.3.3, 19.3.0 | MIT | The types of the framework |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT | The rules of hooks and of the React Compiler |
| `vitest`, `@vitest/coverage-v8` | 5.1.2 | MIT | The tests and their coverage |
| `jsdom` | 31.0.1 | MIT | The page the tests render in |

## flag-icons

| | |
|---|---|
| **Used in** | `src/i18n/flag.tsx`: the flags of Italy and of the United Kingdom, as `@keanui/ui` draws them |
| **Source** | The round (1x1) SVGs `it.svg` and `gb.svg` of `flag-icons` 7.6.0 (https://github.com/lipis/flag-icons) |
| **Copyright** | Copyright (c) 2013 Panayiotis Lipiridis |
| **Licence** | MIT, reproduced below |
| **Changes** | The paths are drawn inline in a component (the same paths as `@keanui/ui`), clipped to a circle; colours written as lower-case hexadecimal. |

```text
The MIT License (MIT)

Copyright (c) 2013 Panayiotis Lipiridis

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
