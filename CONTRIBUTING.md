# Contributing to Clean Mermaid

[![English](https://img.shields.io/badge/lang-English-blue)](CONTRIBUTING.md) [![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red)](CONTRIBUTING.zh-CN.md)

Thanks for helping! Please keep the plugin's scope small and predictable.

## Requirements

- Node.js 22 or newer (CI runs Node 22; developed with Node 24 / npm 11) and npm
- Obsidian desktop for manual testing — the plugin declares `isDesktopOnly: true`, so mobile is
  neither supported nor tested

## Setup

```bash
npm install
npm run dev        # watch build -> main.js
npm run build      # type-check (tsc --noEmit, src + tests) + production build
npm test           # unit tests (vitest, no Obsidian needed)
npm run test:watch # re-run affected tests on change
```

Browser harnesses (real rendering, needs a browser, not Obsidian): `npm run test:harness` builds
`tests/browser/*.js`, runs the three pages in headless Chrome or Edge and fails on any broken check —
`render.html` (4 themes × 2 layouts + directive precedence, the bundled mermaid path),
`cache.html` (theme/cache invariants) and `pele.html` (the Pele layout; it needs the Pele extracted
from a local Obsidian 1.15+, which `npm run extract-pele` provides and the runner does by itself
when the file is missing). To look at the output by eye, `npm run test:browser` serves the same pages
at `http://localhost:8787/`. Run them before merging a mermaid version bump or any change to
`src/renderer.ts`, `src/pele-*.ts` or `src/mermaid-runtime.ts`. The Pele page uses the extracted
Pele and a DOMPurify stand-in for the host sanitizer; it does not replace desktop acceptance.

One-command deploy: unit tests → build → copy the artifacts into the vaults you name. **Never hardcode
a vault path.** Vault names are resolved through Obsidian's own registry (`%APPDATA%/obsidian/obsidian.json`
and its per-platform equivalents), where the name is simply the last segment of the path:

```bash
npm run deploy -- <vault-name> [<vault-name> …]   # several vaults in one run
npm run deploy -- <vault-name> --no-check         # skip tests and build, just copy
npm run deploy -- <vault-name> --restart          # restart Obsidian afterwards (Windows only)
npm run deploy -- "<path-to-your-vault>"          # vault not opened in Obsidian yet
VAULT="<path-to-your-vault>" npm run deploy
npm run deploy                                    # no arguments: list the available names
```

Every target is resolved before anything is built, so a typo costs nothing. Then reload the plugin in
Obsidian (*Settings → Community plugins → reload*, or `Ctrl+P → Reload plugin without saving`); plugins
are not hot-reloaded.

Keep your machine's own facts — vault paths, Obsidian version, tool locations — in `.local/.env`
(key–value pairs; the whole directory is git-ignored; copy `env.example` to start). Never write them
into a committed file.

## Project layout

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | Plugin entry: registers the `mermaid` code block processor (`sortOrder -100`), the live preview extension, commands, appearance listener; probes the host's Pele in the background after `loadMermaid()` |
| `src/block.ts` | One rendered block: card DOM, zoom/pan state machine, `ResizeObserver`, exports |
| `src/directives.ts` | `%% cm: ... %%` directive parsing (pure string logic, unit-tested) |
| `src/decision-shape.ts` | Decision node diamond geometry (pure math, unit-tested) — the compact diamond that replaces mermaid's square one |
| `src/mermaid-shapes.d.ts` | Ambient types for the hashed mermaid chunk the shape table is imported from; a mermaid upgrade breaks this import on purpose |
| `src/livepreview.ts` | Live preview takeover (Obsidian hard-codes mermaid rendering there, so the rendered widget is replaced) |
| `src/mermaid-runtime.ts` | Bundled mermaid runtime: init config, `%%{init}%%` injection, decision-node shape patch, LRU cache. The **only** file that imports `mermaid` |
| `src/render-engine.ts` | Render-engine contract (types + `RenderEngine` interface). No runtime imports, so pure modules and unit tests can depend on it |
| `src/layout.ts` | Single source of the valid layout values (`elk` / `dagre` / `pele`) and `resolveLayout()`: priority (per-diagram choice > directive > default layout), plain blocks, and the fallback on a host without Pele (pure, unit-tested) |
| `src/renderer.ts` | Composition root: routes each request — `elk` / `dagre` to the bundled mermaid, `pele` to the host Pele. `pele` must never reach mermaid, which only warns and then silently falls back to dagre |
| `src/pele-runtime.ts` | Pele `RenderEngine` for `layout: "pele"`: LRU cache, resolved `--pele-*` variables baked into the SVG root, sanitisation hook and cache invalidation. Imports no Pele package: the host global `pele` is handed in by `main.ts` after `loadMermaid()` |
| `src/pele-theme.ts` | Approximate `themeVariables` → `--pele-*` mapping, including the overrides written in the diagram source (pure, unit-tested) |
| `src/pele-types.ts` | Minimal contract for the host's global Pele — `Window.pele` is not in the `obsidian` typings |
| `src/serial-queue.ts` | Serial promise queue for Mermaid rendering and plugin settings writes (unit-tested) |
| `src/diagram-layout.ts` | Identifies Mermaid fences across Reading view and Live Preview for saved layout preferences (unit-tested) |
| `src/svg-utils.ts` | Engine-agnostic SVG handling: `data:` URL conversion, pixel-size normalisation, `max-width` removal, horizontal re-centring of Pele output |
| `src/themes.ts` | Built-in themes, custom theme parsing/validation, theme resolution for light/dark |
| `src/fit.ts` | Pure auto-fit math (easy to unit test — no Obsidian dependency) |
| `src/viewer.ts` | Expanded modal viewer (viewport-sized, drag-resizable, adaptive fit; zoom, pan, pinch, export) |
| `src/hints.ts` | One-off "double-click to expand" teaching flags in `localStorage` — deliberately not settings — plus the pure `shouldShowViewerHint` predicate |
| `src/export.ts` | PNG rasterisation, SVG output, clipboard |
| `src/i18n.ts` | Language detection (`auto` follows Obsidian) and label selection for English, Simplified Chinese, Japanese and Korean |
| `src/settings.ts` | Settings model + settings tab (custom theme JSON editor, UI language option) |
| `styles.css` | All styles, namespaced with the `cm-` prefix; light/dark via `body.theme-dark` |
| `tests/` | Vitest unit tests for the pure modules (`directives.ts`, `diagram-layout.ts`, `decision-shape.ts`, `fit.ts`, `layout.ts`, `pele-theme.ts`, `themes.ts`, `i18n.ts`, `hints.ts`, `serial-queue.ts`, `scripts/resolve-vault.mjs`) |
| `tests/browser/` | Browser harnesses for real rendering (theme × layout output, theme/cache invariants, the Pele layout), plus the README capture harness (`capture-*`, `native-config.ts`) — maintainer-local asset tooling, not part of the contribution flow |
| `images/` | The README comparison PNGs, generated by that harness. The Chinese README uses the `-zh-` files. The English, Japanese and Korean READMEs use the `-en-` files. Re-run `npm run shots` for **both image sets** when the examples change |
| `scripts/extract-obsidian-mermaid.mjs` | Pulls the mermaid build Obsidian ships out of its asar, for the "native" side of the README comparison — maintainer-local, see `AGENTS.md` |
| `scripts/extract-obsidian-pele.mjs` | Pulls Pele out of the Obsidian 1.15+ asar for the `pele.html` harness page — maintainer-local; the output is git-ignored and never bundled |
| `scripts/run-harness.mjs` | Headless runner for the three harness pages behind `npm run test:harness`: builds them, serves them, reads `window.__cm*Results` back and sets the exit code |
| `scripts/obsidian-asar.mjs` | Shared asar locator for the asar scripts: defaults to the asar the app actually runs and refuses a stale one (`--allow-stale` overrides) |
| `scripts/deploy.mjs` | One-command deploy: tests → build → copy the three artifacts into one or more named vaults (`--no-check`, `--restart`) |
| `scripts/resolve-vault.mjs` | Vault name ↔ path resolution via Obsidian's registry (pure matching kept separate from file reads, so it is unit-testable) |
| `scripts/scan-asar.mjs` | Re-checks the Obsidian internals behind `docs/obsidian-internals.md` after an upgrade |
| `scripts/verify-takeover.mjs` | Asserts, item by item, the Obsidian-side facts the takeover and the Pele layout depend on; run it after an Obsidian upgrade |
| `scripts/import-meta-shim.js` | esbuild `inject` shim that supplies `import.meta.url` when bundling ESM dependencies into the CommonJS `main.js` |
| `env.example` | Template for `.local/.env` — where each machine records its own paths as key–value pairs (never committed) |

## Documentation

- [GLOSSARY.md](GLOSSARY.md) — the shared terms for this project (card, canvas, layout, expanded view, plain block).
- [docs/adr/](docs/adr/) — decisions that are hard to reverse and the reasoning behind them.
- [docs/obsidian-internals.md](docs/obsidian-internals.md) — Obsidian and mermaid internals the takeover, themes and Pele layout rely on; re-check them after an Obsidian upgrade.
- [docs/agent-lessons.md](docs/agent-lessons.md) — pitfalls and checks learned across development sessions.
- [docs/pele-migration.md](docs/pele-migration.md) — measurements behind the shelved full renderer replacement and the optional Pele layout.
- [AGENTS.md](AGENTS.md) — the same map plus guardrails for coding agents.

## Guidelines

- Keep the plugin namespace on every CSS class (`cm-`) and on every directive (`%% cm:... %%`).
- Use `plugin.t(english, chinese, japanese, korean)` for user-facing strings and `pick(language, …)`
  in modules without the plugin instance (`src/i18n.ts`).
- Pure logic belongs in `fit.ts` / `themes.ts` style modules so it stays testable.
- A module that unit tests import must not import the `obsidian` package at runtime: that package
  ships typings only (`"main": ""`), so the import cannot resolve outside Obsidian. Keep pure
  helpers (directive parsing, fit math, theme resolution, i18n) in modules free of it — `block.ts`,
  `main.ts` and `settings.ts` are the ones bound to Obsidian.
- The render cache key and the card signature must cover **every** input that changes the SVG —
  theme *content* (`themeIdentity`, not the theme id), layout, ELK options, the diagram source, and
  the appearance in plain mode. A narrower key silently replays a stale diagram. The Pele engine
  keys on the theme identity (the appearance in plain mode), the source and a revision counter that
  `invalidatePele()` bumps whenever the appearance or the fonts change.
- Do not patch globals (no `window.mermaid` swapping, no global `mermaid.initialize` side effects);
  per-diagram configuration is injected as a directive instead. Pele is only ever read: the plugin
  calls `window.pele.render()` per render and never touches the host's shared config or registries.
- `pele` is a layout value like `elk` and `dagre`, but it must be routed to the Pele engine before it
  can reach mermaid (see `src/renderer.ts`): mermaid warns about an unknown layout name and then
  silently falls back to dagre, and the plugin silences that warning.
- No local machine paths, vault names or personal data in any committed file.

## Commits & pull requests

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/):
  `feat: ...`, `fix: ...`, `docs: ...`, `refactor: ...`, `chore: ...`.
- Keep pull requests focused; describe **why** the change is needed.
- Keep the four READMEs (`README.md`, `README.zh-CN.md`, `README.ja.md`, `README.ko.md`) and both
  contribution guides (`CONTRIBUTING.md`, `CONTRIBUTING.zh-CN.md`) in sync when behaviour, settings
  or directives change.
- Bump `manifest.json` + `versions.json` in release PRs only.
- `CHANGELOG.md` and GitHub Release notes are for ordinary users. Describe relevant features,
  fixes, behaviour changes, compatibility and necessary usage instructions. Internal maintenance
  may be summarised in one sentence; do not detail implementation, refactoring, developer tooling,
  CI/deployment workflows, metadata cleanup, branding edits or community submission/review work.
  Review decisions and verification records belong in `TODO.md`.

## Manual acceptance checklist

Automated checks first — `npm test` and `npm run build` must both be green (CI runs them on every
PR). Then run this in a vault with `main.js`, `manifest.json` and `styles.css` deployed, and verify:

1. Reading view: ` ```mermaid ` blocks render as Clean Mermaid cards (white/dark canvas, centred,
   corner controls) — not with Obsidian's built-in renderer.
2. Live preview: editing a block re-renders it correctly. Turning *Rendering → Enable Clean Mermaid
   rendering* off and on again switches every diagram immediately — in every open pane — with no
   scrolling or editing needed.
3. ELK is active: a complex flowchart differs from `%% cm:layout=dagre %%`; the ELK settings
   (`mergeEdges`, `nodePlacementStrategy`) change the output.
   After an Obsidian upgrade and before a plugin release, run `npm run verify:takeover` against
   the running Obsidian build. Repeat checks 1–3 in a new test vault without migrated settings.
   On Obsidian 1.15+, confirm that `app.loadLocalStorage("mermaid-vault-trust")` is empty and that
   Live Preview still shows the card with ELK. Where a 1.14.x test install is available, also check
   that Live Preview leaves the native trust prompt visible until you allow rendering.
4. Switching the Obsidian appearance re-renders diagrams with the matching theme — including
   `%% cm:plain %%` diagrams and ones under a fixed (non-following) theme.
5. Resizing the pane re-fits the diagram and keeps it centred; a very narrow pane does not overflow.
   After zooming and panning by hand, changing *PNG resolution*, the interface language or
   *Toolbar visibility* keeps that view; changing *Auto-fit* or *Maximum upscale* re-fits.
6. `Ctrl/Cmd + scroll` zooms around the pointer; plain scroll still scrolls the note; drag pans.
   **Double-clicking a diagram opens it expanded**, and only a double-click on the canvas counts
   (clicking toolbar buttons must not open the viewer); switching *Interaction → Double-click action*
   to *Reset zoom* or *Do nothing* changes the gesture without a reload. In Reading view and Live
   Preview, verify that single-click and right-click on a diagram image never open the built-in
   image lightbox. With Obsidian Image Toolkit enabled, hover over and single-click a card image,
   a plain image, and an image inside the expanded viewer. Check that the gallery zoom cursor and
   preview stay off the diagrams and still work on ordinary note images. Clicking a diagram image
   also closes any open card menu.
7. `⤢` (hover the card's top-right corner) and a double-click open the same expanded viewer, filling
   the viewport, with the diagram scaled to fit that window
   (small diagrams get enlarged rather than pinned to 100 %). The adaptive-fit button shows both
   states: highlighted while on, and dragging any edge or corner re-fits the diagram as it resizes
   with the opposite side anchored; a manual zoom or pan clears the highlight and stops the
   re-fitting, and clicking the button (or pressing `0`) turns it back on; it stops at the
   minimum/viewport limits; zoom/pan/100 %/Esc all behave; **double-clicking anywhere in the window
   closes it** (the image included), except a double-click that followed a drag; closing it leaves
   the inline diagram untouched.
8. `⋯`: PNG (with background), SVG, copy image and copy source all work. Setting *PNG background*
   to *Transparent* does drop the exporter's backdrop, but **the expanded viewer's canvas still paints
   the theme colour** (preview and export no longer share one setting). Opening another card's `⋯`
   closes the first menu; clicking anywhere else, or the same button again, closes it.
   In Reading view, zoom a diagram by hand and choose *Show as source code*.
   Check that only that card changes, the original indentation and directives are visible, and long
   lines scroll within the card. Select and copy the text without opening the editor, then choose
   *Show as diagram* and verify that the previous zoom is restored.
   In Live Preview, choose *Show as source code* on the second of two diagrams. Verify that the
   cursor enters the second Mermaid block in the original editor. Change a label, verify that the
   native undo works, and move the cursor outside the block to check that the diagram returns.
   Choose *Layout → Dagre* for one diagram and check that its other open view updates. A second
   diagram with identical code must keep its own layout. Reload the plugin and check that the choice
   persists, then choose *Follow default* to restore the directive or default layout. The note must
   retain its original contents. Repeat on an indented fence and on a diagram within a list item.
9. `%% cm:theme=neutral %%`, `%% cm:layout=dagre %%`, `%% cm:layout=pele %%` and `%% cm:plain %%`
   behave as documented and never show up in the rendered diagram.
10. Custom themes: invalid JSON is rejected and keeps the previous value; valid JSON applies
    immediately. Deleting a custom theme that is currently selected makes the three theme dropdowns
    fall back to the built-in default.
11. A syntax error shows the error card (with the Dagre hint) and does not break the rest of the note.
12. Disabling the plugin restores Obsidian's own Mermaid rendering with no leftover DOM or
    console errors.
13. Language setting: switch among English, Simplified Chinese, Japanese and Korean. Settings,
    card toolbars, the `⋯` menu, error cards, the expanded viewer, notices and the command palette
    update immediately. Check that *Auto* follows Obsidian and an unsupported locale uses English.
14. Decision nodes: a flowchart `A{short label}` is a diamond hugging its label (wider than tall),
    the text stays fully inside it, edges meet the diamond's sides rather than floating, and
    `classDef` fill/stroke still applies. *Settings → Rendering → Decision node shape* switches
    between the compact diamond and mermaid's square one and re-renders existing cards; `%% cm:plain %%`
    blocks keep mermaid's square diamond regardless of that setting.
15. Pele layout (needs Obsidian 1.15+): choose *Layout → Pele* for a flowchart. It is drawn with
    Pele's own arrangement — decision diamonds keep Pele's 1.6:1 shape whatever *Decision node
    shape* says — and zoom, the expanded view, PNG/SVG export, copy image and copy source all work
    on it, in Reading view and in Live Preview. `%% cm:layout=pele %%` and picking Pele as *Default
    layout* in settings give the same drawing; switching the appearance or the theme re-colours it; a `$$`
    formula shows an error card pointing to ELK / Dagre, and a syntax error shows Pele's line
    number. With *Default layout* set to Pele, open a note fresh in both views: the diagrams come up
    as Pele straight away. Reload the plugin and check that a per-diagram Pele choice persists.
    Where an Obsidian without Pele is available (1.14.x), check that settings does not list
    *Pele* (a saved Pele default stays visible) and that *Pele* is disabled in the layout menu;
    a saved Pele choice falls back to the default layout with a one-time notice.
16. Discoverability: the very first card rendered after installing shows a one-off notice that a
    double-click opens the diagram expanded (it does not repeat); until a diagram has been expanded,
    hovering a card shows the *Double-click the diagram to expand* label left of the toolbar buttons
    (truncated in a very narrow pane), expanding any diagram removes the label from every card, and
    the `⤢` tooltip stays the plain action name.
    Setting *Double-click action* to anything else stops the label from rendering; changing that
    setting updates the label on cards that are already on screen immediately, without a reload.
17. Icon buttons show exactly one tooltip bubble: check `⋯`, `⤢`, the zoom badge and every button in
    the expanded viewer. Two stacked bubbles mean the element carries both `aria-label` and `title`
    (Obsidian renders the former, the browser adds one for the latter).
18. Inline links: with *Render as image* off, a flowchart node carrying `click A "https://example.com"`
    opens that URL, including after zooming and panning the card (pointer capture must not swallow the
    click). Single-click and right-click still must not open Obsidian's image lightbox.
19. `git status` and a text search confirm no vault paths, tokens or personal data are staged.

## Reporting issues

Please include: Obsidian version, plugin version, OS, the Mermaid source that misbehaved (or a
minimal reproduction), and any console errors.

---

中文版见 [CONTRIBUTING.zh-CN.md](CONTRIBUTING.zh-CN.md)。
