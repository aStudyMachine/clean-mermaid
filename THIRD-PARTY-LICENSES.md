# Third-party licenses

The plugin's `main.js` is a single bundled file: it contains **mermaid 13.0.0**, the
`@mermaid-js/layout-elk` package it needs for ELK, their transitive runtime packages and the
plugin's own two runtime dependencies (`json5`, `yaml`) — 42 runtime packages in total, all
compiled in. Their licenses are listed here. This plugin's own source is [MIT](LICENSE); nothing
below is re-licensed by it.

## mermaid — MIT

```
The MIT License (MIT)

Copyright (c) 2014 - 2022 Knut Sveidqvist

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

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

Source: <https://github.com/mermaid-js/mermaid>

## ELK — EPL-2.0

`elkjs@0.12.0` (the ELK layout engine this plugin uses by default, pulled in by
`@mermaid-js/layout-elk`) is distributed under **EPL-2.0 OR GPL-3.0-or-later**; this project uses
it under the **Eclipse Public License 2.0**, a weak-copyleft licence that is not the same as MIT:

- The EPL-covered code stays under EPL-2.0 in every copy; its licence text is
  <https://www.eclipse.org/legal/EPL-2.0/> and ships as `LICENSE.md` inside the `elkjs` package.
- Its corresponding source is available from the upstream project:
  <https://github.com/kieler/elkjs> (and from the npm registry for the published `elkjs@0.12.0`).
- Only that library is EPL-licensed. It is used here as an unmodified dependency inside a larger
  work, so the plugin's own code remains MIT and the EPL obligations attach to the EPL-covered
  code itself.

## Everything else bundled

Every package below is compiled into `main.js`. The full licence text for each one ships inside its
own npm tarball (`node_modules/<name>/LICENSE` after `npm install`).

| Package | Version | Licence | Source |
| --- | --- | --- | --- |
| `@mermaid-js/core` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-agentflow` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-architecture` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-block` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-c4` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-class` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-cynefin` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-er` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-eventmodeling` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-flowchart` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-gantt` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-gitgraph` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-info` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-ishikawa` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-journey` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-json` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-kanban` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-mindmap` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-packet` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-pie` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-quadrant` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-radar` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-railroad` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-requirement` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-sankey` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-sequence` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-state` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-timeline` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-treemap` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-treeview` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-usecase` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-venn` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-wardley` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-xychart` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/diagram-zenuml` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/layout-elk` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/mermaid-base` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `@mermaid-js/shared` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `elkjs` | 0.12.0 | **EPL-2.0** (or GPL-3.0-or-later) | <https://github.com/kieler/elkjs> |
| `json5` | 2.2.3 | MIT | <https://github.com/json5/json5> |
| `mermaid` | 13.0.0 | MIT | <https://github.com/mermaid-js/mermaid> |
| `yaml` | 2.9.1 | ISC | <https://github.com/eemeli/yaml> |

## Not distributed with the plugin

`tests/browser/obsidian-mermaid.min.js` is mermaid 11.13.0 extracted from a locally installed
Obsidian by `scripts/extract-obsidian-mermaid.mjs`, purely so the README comparison shows what
Obsidian really renders. It is git-ignored, never shipped, and stays on your machine.

`tests/browser/obsidian-pele.min.js` is Pele extracted the same way from a locally installed
Obsidian 1.15+ by `scripts/extract-obsidian-pele.mjs`, purely for the `pele.html` browser harness.
It is git-ignored and never shipped. The plugin's Pele layout does not bundle Pele either: it calls
the copy built into the user's own Obsidian at runtime.

`dompurify@3.5.1` is a development dependency used only by the browser verification page
(`tests/browser/host-fixture.ts`) to emulate Obsidian's HTML sanitization; it is not bundled into
`main.js`.
