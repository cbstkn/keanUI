# Third-party notices

`@keanui/agent-markdown` depends at run time on the open-source packages below. They are not copied into this repository: an application's bundler takes them from the registry together with this package, and their licences travel with them. All are under the MIT licence, which the licence policy allows.

## The micromark set

| | |
|---|---|
| **Used in** | `src/parse.ts`: the CommonMark parser and the syntax extensions this package turns on, and the builders of the syntax tree it reads |
| **Packages** | `micromark` 4.0.3, `mdast-util-from-markdown` 2.1.0, `micromark-extension-gfm-table` 2.1.2 with `mdast-util-gfm-table` 2.0.1, `micromark-extension-gfm-strikethrough` 2.1.0 with `mdast-util-gfm-strikethrough` 2.0.1, `micromark-extension-gfm-task-list-item` 2.1.0 with `mdast-util-gfm-task-list-item` 2.0.1, `micromark-extension-gfm-autolink-literal` 2.1.0 with `mdast-util-gfm-autolink-literal` 2.1.2, `micromark-extension-math` 3.1.0 with `mdast-util-math` 3.0.0 (https://github.com/micromark, https://github.com/syntax-tree) |
| **Copyright** | Copyright (c) Titus Wormer |
| **Licence** | MIT, reproduced below |
| **Changes** | None: the packages are used as published. What they bring with them is MIT too: the `micromark-*` utilities and factories, `micromark-core-commonmark`, `decode-named-character-reference`, `character-entities`, `devlop`, `ccount`, `escape-string-regexp`, the `unist-util-*` and `mdast-util-*` helpers (bundled), and `katex` with `commander`, installed by `micromark-extension-math` for an HTML output this package does not import (never bundled). |

```text
(The MIT License)

Copyright (c) Titus Wormer <tituswormer@gmail.com>

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
'Software'), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED 'AS IS', WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Development tools

The package uses fast-check and esbuild (both MIT) for property tests and bundle measurement. See the [workspace lockfile](../../../pnpm-lock.yaml) for the resolved versions.
