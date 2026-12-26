# Clean Mermaid

[English](README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

Clean Mermaid renders every ` ```mermaid ` block in Obsidian as a tidy card: white canvas, soft
violet nodes, generous whitespace and a floating toolbar — with **ELK layout**, auto-fit, zoom &
pan, expanded view, PNG/SVG export and themable colours.

## Clean Mermaid vs. Obsidian before Pele

Each pair renders the same Mermaid source. Clean Mermaid uses its default **ELK** layout and
**Clean Light** theme. Obsidian 1.14.4 uses its bundled **Mermaid 11.13.0** with its original
settings, including the **Dagre** layout. [Obsidian switched to Pele in 1.15](https://obsidian.md/changelog/2026-11-02-desktop-v1.15.0/).

| Clean Mermaid (ELK) | Obsidian 1.14.4 (native) |
| --- | --- |
| <img src="images/compare-approval-flow-en-plugin.png" alt="Clean Mermaid approval flow with a decision diamond scaled to its label" width="360" /> | <img src="images/compare-approval-flow-en-native.png" alt="Native Obsidian 1.14.4 approval flow with an oversized square decision diamond" width="360" /> |
| <img src="images/compare-sky-survey-en-plugin.png" alt="Clean Mermaid sky survey flowchart with right-angle connectors and compact decision diamonds" width="360" /> | <img src="images/compare-sky-survey-en-native.png" alt="Native Obsidian 1.14.4 sky survey flowchart with curved branches and larger decision diamonds" width="360" /> |

[Mermaid source for all examples](tests/browser/capture-diagrams.ts)

## Features

- **Every ` ```mermaid ` block is rendered by this plugin** (reading view and live preview) with a
  clean card: centred diagram, auto-fit to the editor width, subtle border, floating controls.
- **ELK layout by default** — complex flowcharts get the nicer layered layout. Switch to
  Dagre or Pele globally or per diagram when you prefer it.
- **Pele, the renderer built into Obsidian 1.15+** — pick it as the layout for any diagram, or for
  all of them, to get the same arrangement Obsidian draws itself. The card keeps every feature;
  theme colours are matched approximately.
- **Auto-fit & centre** — diagrams scale with the pane width and are capped to a share of the
  viewport height, so a huge diagram never takes over the note.
- **Zoom & pan** — `Ctrl/Cmd + scroll` zooms around the pointer (10 %–800 %), drag to pan a
  zoomed-in diagram. Plain scrolling still scrolls the note.
- **Image preview** — diagrams are displayed as images, so Obsidian themes and CSS snippets cannot
  restyle them; what you see is what you export.
- **Export** — download a 2× PNG, an SVG, or copy the image / the Mermaid source from the `⋯` menu.
- **Expanded view** (double-click a diagram, or use `⤢` on the card) — opens filling the viewport
  (92 % × 88 %), with the diagram scaled to fit that window (small diagrams get enlarged, up to
  800 %); drag-resizable from any edge or corner, re-fitting the diagram whenever the window changes.
  The toolbar's adaptive-fit button is a **two-state switch** (on / off): while it is on the diagram
  keeps fitting the window, and any manual zoom or pan flips it off so your zoom is never overwritten;
  press `0` or click the button again to turn it back on, and double-click anywhere inside the viewer
  to close it. Pan, wheel/pinch zoom, export.
- **6 built-in themes** — Clean Light / Clean Dark, Neutral Light / Neutral Dark, GitHub Light / GitHub Dark — plus **custom themes**
  as plain Mermaid `themeVariables` JSON, with validation.
- **Light/dark aware** — follows the Obsidian appearance automatically and re-renders on switch.
- **UI language** — English, Simplified Chinese, Japanese and Korean for the settings, card toolbar,
  menus, viewer and notices. "Auto" follows Obsidian's interface language.
- **Per-diagram directives** — `%% cm:theme=... %%`, `%% cm:layout=dagre %%`, `%% cm:plain %%`.

## Installation

1. Download `main.js`, `manifest.json` and `styles.css` from the
   [latest release](https://github.com/aStudyMachine/clean-mermaid/releases/latest).
2. Put them into `<your-vault>/.obsidian/plugins/clean-mermaid/`.
3. Enable **Clean Mermaid** in *Settings → Community plugins*.

For building from source, local development and tests, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Usage

Write Mermaid as usual:

````markdown
```mermaid
flowchart TD
  A[Start] --> B{Check}
  B -->|yes| C[Ship it]
  B -->|no| D[Fix it]
```
````

### Interactions

| Action | Gesture |
| --- | --- |
| Zoom | `Ctrl`/`Cmd` + scroll (inline), wheel or pinch (expanded view) |
| Pan | Drag with the left mouse button (when zoomed in) |
| Open expanded | Double-click the diagram, or `⤢` in the card corner |
| Close the expanded view | `Esc`, or double-click anywhere inside the viewer |
| Reset to auto-fit | `Reset zoom` in the `⋯` menu, or click the zoom badge in the corner (the gesture can be given back to double-click in the settings) |
| Menu | `⋯` in the card corner — PNG, SVG, copy image, copy source, show as source code, layout, reset |
| Show as source code | In Live Preview, edit the Mermaid block in place. Move the cursor outside the block to see the diagram again. In Reading view, select or copy the source and click **Show as diagram** to return. |
| Layout | See the layout used and where it comes from. Set **ELK**, **Dagre** or **Pele** for this diagram, or choose **Follow directive or default** to clear the saved choice. |

The **Layout** menu is available on fenced Mermaid blocks in notes when their source location can be
identified. Reselect the layout if you rename the note or edit the diagram source.

If a diagram fails to render, the error card lets you retry, view or copy the source, and change the layout when available. Live Preview also offers **Edit source**.

### Directives

Directives must be the first lines of the block and are stripped before rendering:

````markdown
```mermaid
%% cm:theme=neutral %%
%% cm:layout=dagre %%
flowchart LR
  A --> B
```
````

| Directive | Effect |
| --- | --- |
| `%% cm:theme=<id> %%` | Use a built-in or custom theme for this diagram only |
| `%% cm:layout=elk\|dagre\|pele %%` | Override the layout for this diagram only |
| `%% cm:plain %%` | Render this diagram with mermaid's stock look (no card, no toolbar) |

Your own `%%{init: ...}%%` directive always wins over what the plugin injects.

Decision nodes (`A{...}`) are drawn as a diamond sized to their label rather than mermaid's default
**square**. Switch *Settings → Rendering → Decision node shape* back to "mermaid square" if you want
the stock geometry; `%% cm:plain %%` blocks always use it. Diagrams using the Pele layout keep Pele's
own diamond.

## Settings

| Group | Options |
| --- | --- |
| Language (at the top) | Auto (follow Obsidian), English, 简体中文, 日本語, 한국어 |
| Appearance | Theme family (Clean / Neutral / GitHub), follow Obsidian appearance (turn off to set light and dark themes separately) |
| Layout | Default layout (ELK/Dagre/Pele), ELK options, auto-fit (**Fit width and height** or **Natural size**), max upscale, max height |
| Interaction | Ctrl/Cmd + scroll zoom, drag to pan, toolbar visibility, double-click action (open expanded / reset zoom / do nothing) |
| Rendering | Enable Clean Mermaid rendering, render as image, `%% cm: %%` directives, decision node shape (compact diamond / mermaid square) |
| Export | PNG resolution (1×/2×/3×), PNG background (theme/transparent) |
| Custom themes | Add, edit (JSON), delete; invalid JSON is rejected and the last valid version stays |

## Compatibility

- **One mermaid renderer only.** Enable **one** plugin that takes over ` ```mermaid ` blocks.
  If another renderer is detected, Clean Mermaid shows a one-time notice.
- **Scope of the layout engine.** ELK affects diagrams with pluggable layouts (flowchart, state,
  class, ER, …). Sequence, pie, gantt and similar diagrams use their own layout and are unaffected.
- **Desktop only.** Obsidian mobile does not load the plugin; exports always use the browser
  download.
- **Obsidian version.** Requires Obsidian 1.14.4 or newer.
- **Pele needs Obsidian 1.15+.** Pele is the renderer Obsidian started bundling in 1.15. On older
  versions the Pele item is disabled in the layout menu and Pele is not listed in settings (a
  saved Pele default stays visible so you can change it); diagrams that still ask for Pele fall
  back to the default layout (or ELK when the default itself is Pele) with a one-time notice.
  Pele diagrams follow the Pele that ships with your Obsidian, so an app update can change how
  they look. Theme colours are an approximate match.
- **Bundled renderer.** The plugin ships its own renderer (Mermaid 13), so it does not depend on
  the Mermaid version bundled with Obsidian; that makes `main.js` larger than a typical plugin
  (a few MB).
- **Diagram labels.** Labels are drawn as SVG text: common inline formatting and links work, while
  raw HTML blocks such as tables or divs inside labels show as plain text, and `$$...$$` math
  inside diagram labels is shown as source text instead of being typeset. Math in note Markdown is
  unaffected.
- **Disabling** the plugin restores Obsidian's own Mermaid rendering and leaves nothing behind.

## My other plugins

| Plugin | Description |
| --- | --- |
| [**Sub Page**](https://github.com/aStudyMachine/sub-page) | Notion-like nested pages for Obsidian — browse them in the sidebar, and list a note's sub-pages as a list or card grid inside the note. Independent of Clean Mermaid. [Community plugin page](https://community.obsidian.md/plugins/sub-page) |
| [**HTML Frame**](https://github.com/aStudyMachine/obsidian-html-frame) | Embed HTML files from your vault as isolated cards in Reading view and Live Preview — content-measured height and a resizable viewer. Requires Obsidian 1.15.0 or later on desktop. Independent of Clean Mermaid. [Community plugin page](https://community.obsidian.md/plugins/html-frame) |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for conventions, build and test commands, and the manual
acceptance checklist. Report bugs in [GitHub Issues](https://github.com/aStudyMachine/clean-mermaid/issues)
with your Obsidian and plugin versions, steps to reproduce, and a minimal Mermaid source.

## License

[MIT](LICENSE) © Clean Mermaid contributors

`main.js` bundles mermaid and its dependencies — their licences are listed in
[THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).

---

中文文档：[README.zh-CN.md](README.zh-CN.md) · 贡献指南：[CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)
