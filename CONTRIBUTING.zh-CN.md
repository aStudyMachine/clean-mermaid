# Clean Mermaid 贡献指南

[![English](https://img.shields.io/badge/lang-English-blue)](CONTRIBUTING.md) [![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red)](CONTRIBUTING.zh-CN.md)

感谢参与贡献！请尽量让改动保持在插件既定范围内、行为可预期。

## 环境要求

- Node.js 22 或更高版本，以及 npm（CI 使用 Node 22，开发环境为 Node 24 / npm 11）
- 手动测试需要 Obsidian 桌面端 —— 插件声明 `isDesktopOnly: true`，移动端既不支持也不测

## 本地准备

```bash
npm install
npm run dev        # 监听构建，产出 main.js
npm run build      # 类型检查（tsc --noEmit，覆盖 src 与 tests）+ 生产构建
npm test           # 单元测试（vitest，不需要 Obsidian）
npm run test:watch # 改动后自动重跑相关用例
```

浏览器验证脚本（真实渲染，用浏览器即可，不需要 Obsidian）：`npm run test:harness` 会构建
`tests/browser/*.js`，用无头 Chrome 或 Edge 跑完三张页面，任一检查不过即失败 ——
`render.html`（4 套主题 × 2 种布局 + 指令优先级，自带 mermaid 路径）、`cache.html`（主题与缓存不变量）、
`pele.html`（Pele 布局；需要从本机 Obsidian 1.15+ 提取 Pele，由 `npm run extract-pele` 提供，缺文件时脚本会自动提取）。
想目检观感，用 `npm run test:browser` 在 `http://localhost:8787/` 打开同样的页面。升级 mermaid 版本，
或改动 `src/renderer.ts`、`src/pele-*.ts`、`src/mermaid-runtime.ts` 前必须先跑。Pele 页用的是提取出来的
Pele 和模拟宿主净化的 DOMPurify，代替不了桌面端验收。

一键部署：跑单测 → 构建 → 把产物拷进指定的库。**不要把 vault 路径硬编码进仓库**，库用名字指定，
脚本会去 Obsidian 自己的 vault 注册表（`%APPDATA%/obsidian/obsidian.json` 等）里查，库名就是路径最后一段：

```bash
npm run deploy -- <库名> [<库名> …]        # 一次可以部署多个库
npm run deploy -- <库名> --no-check        # 跳过测试与构建，只拷现有产物
npm run deploy -- <库名> --restart         # 部署完重启 Obsidian（仅 Windows，会关掉所有库）
npm run deploy -- "<你的 Vault 完整路径>"   # 库还没在 Obsidian 里打开过时
VAULT="<你的 Vault 完整路径>" npm run deploy
npm run deploy                             # 不带参数：打印可用库名与用法
```

目标名字全部解析成功才会开始跑测试与构建；之后在 Obsidian 里重载插件（*设置 → 第三方插件 → 重新加载*，
或 `Ctrl+P → Reload plugin without saving`）；插件不支持热更新。

本机自己的信息 —— vault 路径、Obsidian 版本、工具落点 —— 记在 `.local/.env`（键值对，整目录已被
gitignore，照 `env.example` 复制一份填写），不要写进任何入库文件。

## 目录结构

| 路径 | 职责 |
| --- | --- |
| `src/main.ts` | 插件入口：注册 mermaid 代码块处理器（`sortOrder -100`）、实时预览扩展、命令与外观监听；`loadMermaid()` 之后在后台探测宿主 Pele |
| `src/block.ts` | 单个图表：卡片 DOM、缩放平移状态机、`ResizeObserver`、导出 |
| `src/directives.ts` | `%% cm: ... %%` 指令解析（纯字符串逻辑，有单测） |
| `src/decision-shape.ts` | 判断节点菱形的几何（纯计算，有单测）—— 取代 mermaid 正方形菱形的紧凑画法 |
| `src/mermaid-shapes.d.ts` | 形状表所在 mermaid 哈希 chunk 的类型声明；升级 mermaid 时刻意让它解析失败 |
| `src/livepreview.ts` | 实时预览接管（Obsidian 在该视图硬编码渲染 mermaid，因此替换其已渲染部件） |
| `src/mermaid-runtime.ts` | 自带 mermaid 运行时：初始化配置、`%%{init}%%` 指令注入、判断节点形状改写、LRU 缓存。**唯一**直接 import `mermaid` 的文件 |
| `src/render-engine.ts` | 渲染引擎契约（类型 + `RenderEngine` 接口）。无运行时依赖，纯逻辑模块与单测都可引用 |
| `src/layout.ts` | 合法布局值（`elk` / `dagre` / `pele`）的唯一来源，以及 `resolveLayout()`：优先级（单图选择 > 指令 > 默认布局）、plain 块的处理、宿主没有 Pele 时的回落（纯逻辑，有单测） |
| `src/renderer.ts` | 组合根：按请求分流 —— `elk` / `dagre` 给自带 mermaid，`pele` 给宿主 Pele。`pele` 绝不能漏给 mermaid，它只告警一声就静默回落 dagre |
| `src/pele-runtime.ts` | `layout: "pele"` 的 Pele `RenderEngine`：LRU 缓存、把解析后的 `--pele-*` 变量烘进 SVG 根节点、净化钩子与缓存失效。不 import 任何 Pele 包：宿主全局 `pele` 由 `main.ts` 在 `loadMermaid()` 之后交进来 |
| `src/pele-theme.ts` | `themeVariables` → `--pele-*` 的近似映射，含写在图表源码里的覆盖（纯逻辑，有单测） |
| `src/pele-types.ts` | 宿主全局 Pele 的最小契约 —— `Window.pele` 不在 `obsidian` 的类型声明里 |
| `src/serial-queue.ts` | Mermaid 渲染和插件设置写入使用的串行队列（有单测） |
| `src/diagram-layout.ts` | 识别阅读视图和实时预览中的 Mermaid 围栏，用于保存单图布局（有单测） |
| `src/svg-utils.ts` | 与引擎无关的 SVG 处理：`data:` URL 转换、像素尺寸归一化、剥 `max-width`、Pele 输出的水平重新居中 |
| `src/themes.ts` | 内置主题、自定义主题解析与校验、明暗主题选择 |
| `src/fit.ts` | 纯函数自适应计算（不依赖 Obsidian，便于单测） |
| `src/viewer.ts` | 展开查看器（铺满视口、可拖拽调整大小、自适应；缩放、平移、捏合、导出） |
| `src/hints.ts` | 「双击展开」的一次性教学标记（localStorage），不属设置；另含纯函数 `shouldShowViewerHint` |
| `src/export.ts` | PNG 栅格化、SVG 输出、剪贴板 |
| `src/i18n.ts` | 语言检测（`auto` 跟随 Obsidian）与英文、简体中文、日语、韩语文案的选择 |
| `src/settings.ts` | 设置模型与设置面板（含自定义主题 JSON 编辑器与界面语言选项） |
| `styles.css` | 全部样式，类名以 `cm-` 命名空间；明暗通过 `body.theme-dark` 区分 |
| `tests/` | 纯逻辑模块的 vitest 单测（`directives.ts`、`diagram-layout.ts`、`decision-shape.ts`、`fit.ts`、`layout.ts`、`pele-theme.ts`、`themes.ts`、`i18n.ts`、`hints.ts`、`serial-queue.ts`、`scripts/resolve-vault.mjs`） |
| `tests/browser/` | 真实渲染的浏览器验证脚本（主题 × 布局产出、主题与缓存不变量、Pele 布局），以及 README 对比图的捕获链路（`capture-*`、`native-config.ts`）—— 维护者本机的素材工具，不属于贡献流程 |
| `images/` | README 对比图的 PNG，由上面那条链路生成。中文文档使用 `-zh-`，英文、日文和韩文文档使用 `-en-`。示例改动后，重跑 `npm run shots` 生成**两套图** |
| `scripts/extract-obsidian-mermaid.mjs` | 从 Obsidian 的 asar 里取出它自带的 mermaid 构建，供 README 对比图的「原生」一侧使用 —— 维护者本机用，见 `AGENTS.md` |
| `scripts/extract-obsidian-pele.mjs` | 从 Obsidian 1.15+ 的 asar 里取出 Pele，供 `pele.html` 验证页使用 —— 维护者本机用；产物不入库，也绝不打包 |
| `scripts/run-harness.mjs` | `npm run test:harness` 背后的无头跑页脚本：构建、托管三张验证页，读回 `window.__cm*Results` 并给出退出码 |
| `scripts/obsidian-asar.mjs` | 各 asar 脚本共用的定位逻辑：默认取本机**实际运行**的那份，给到更旧的会拦下来（`--allow-stale` 放行） |
| `scripts/deploy.mjs` | 一键部署：单测 → 构建 → 把三个产物拷进指定的一个或多个库（`--no-check` / `--restart`） |
| `scripts/resolve-vault.mjs` | 库名 ↔ 路径的换算（读 Obsidian vault 注册表；纯判定与文件读取分开，便于单测） |
| `scripts/scan-asar.mjs` | Obsidian 升级后重新核对 `docs/obsidian-internals.md` 里的逆向结论 |
| `scripts/verify-takeover.mjs` | 把接管与 Pele 布局依赖的 Obsidian 侧事实逐条断言；升级 Obsidian 后跑它 |
| `scripts/import-meta-shim.js` | esbuild `inject` 垫片：把 ESM 依赖打进 CommonJS 的 `main.js` 时补上 `import.meta.url` |
| `env.example` | `.local/.env` 的模板 —— 各台机器把自己的路径以键值对记在那里，不入库 |

## 文档地图

- [GLOSSARY.md](GLOSSARY.md) —— 项目共用词汇（卡片、画布、布局、展开查看、plain 块等）。
- [docs/adr/](docs/adr/) —— 难反转决策及其理由。
- [docs/obsidian-internals.md](docs/obsidian-internals.md) —— 接管、主题与 Pele 布局依赖的 Obsidian / mermaid 逆向结论；升级 Obsidian 后要重新核对。
- [docs/agent-lessons.md](docs/agent-lessons.md) —— 跨会话沉淀的踩坑经验与核对手段。
- [docs/pele-migration.md](docs/pele-migration.md) —— 整体替换 mermaid 搁置前的调研与实测数据，以及可选 Pele 布局的由来。
- [AGENTS.md](AGENTS.md) —— 同一份文档地图，另含给 coding agent 的护栏。

## 实现约定

- 所有 CSS 类名保持 `cm-` 命名空间，所有指令保持 `%% cm:... %%` 前缀。
- 用户可见文案统一走 `plugin.t(英文, 简体中文, 日语, 韩语)`，无插件实例的模块用 `pick(language, …)`（见 `src/i18n.ts`）。卡片工具条、`⋯` 菜单、错误卡片、
  展开查看器与提示里都不要留下硬编码标签。
- 纯逻辑放到 `fit.ts` / `themes.ts` 这类模块里，保持可测试性。
- 会被单测导入的模块不得在运行时 `import` `obsidian` 包：该包只有类型声明（`"main": ""`），离开
  Obsidian 就无法解析。指令解析、自适应计算、主题选择、i18n 这些纯逻辑要放在不依赖它的模块里 ——
  绑定 Obsidian 的是 `block.ts`、`main.ts`、`settings.ts`。
- 渲染缓存键与卡片 signature 必须覆盖所有会影响 SVG 的输入：主题**内容**（用 `themeIdentity`，不是
  主题 id）、布局、ELK 选项、图表源码，以及 plain 模式下的明暗。少一项就会静默回放旧图。Pele 引擎的
  键是主题身份（plain 模式下是明暗）、图表源码，再加一个版本号 —— 外观或字体每变一次，`invalidatePele()`
  就让它加一。
- 不要改写全局对象（不替换 `window.mermaid`、不产生全局 `mermaid.initialize` 副作用）；
  按图配置一律通过注入指令实现。Pele 只读不写：每次渲染调 `window.pele.render()`，
  不碰宿主共享的配置与注册表。
- `pele` 与 `elk`、`dagre` 一样是布局值，但必须在到达 mermaid 之前被分给 Pele 引擎（见 `src/renderer.ts`）：
  mermaid 对未注册的布局名只告警一声就静默回落 dagre，而插件把那条告警压掉了。
- 任何提交进仓库的文件里都不得出现本机路径、vault 名称或个人信息。

## 提交与 PR

- 提交信息遵循 [Conventional Commits](https://www.conventionalcommits.org/)：`feat: ...`、
  `fix: ...`、`docs: ...`、`refactor: ...`、`chore: ...`。
- PR 保持聚焦，并在描述里说明**为什么**需要这个改动。
- 行为、设置或指令变更时，同步更新四份 README（`README.md`、`README.zh-CN.md`、`README.ja.md`、
  `README.ko.md`）与两份贡献指南（`CONTRIBUTING.md`、`CONTRIBUTING.zh-CN.md`）。
- 仅在发布 PR 里更新 `manifest.json` 与 `versions.json` 的版本号。
- `CHANGELOG.md` 与 GitHub Release 说明面向普通用户，具体说明与用户相关的功能、修复、行为变化、
  兼容性及必要的使用方式。内部维护可以一句概括，不展开实现细节、重构、开发工具、CI / 部署流程、
  元数据清理、品牌措辞调整或社区上架 / 复审内容。复审决定与验证记录留在 `TODO.md`。

## 手动验收清单

先跑自动化检查 —— `npm test` 与 `npm run build` 都必须通过（CI 会在每个 PR 上执行这两步）。
再把 `main.js`、`manifest.json`、`styles.css` 部署到某个 vault 后，逐项验证：

1. 阅读视图：mermaid 代码块渲染为 Clean Mermaid 卡片（白/深底画布、居中、右上角控件），
   而不是 Obsidian 自带渲染效果。
2. 实时预览：编辑代码块后能正确重渲染。设置里关掉再打开「启用 Clean Mermaid 渲染」后，各窗格里的图
   立即切换，不需要滚动或编辑。
3. ELK 生效：复杂流程图与 `%% cm:layout=dagre %%` 的输出可见差异；ELK 设置
   （`mergeEdges`、`nodePlacementStrategy`）能改变渲染结果。
   升级 Obsidian 后及插件发版前，对实际运行版本执行 `npm run verify:takeover`，再用一个
   未迁移设置的新建测试库重跑第 1–3 项。Obsidian 1.15+ 上确认
   `app.loadLocalStorage("mermaid-vault-trust")` 为空，实时预览仍显示使用 ELK 的卡片。
   有 1.14.x 测试环境时，另确认点「允许」前实时预览保留原生信任提示。
4. 切换 Obsidian 明暗外观后，图表按对应主题重绘；`%% cm:plain %%` 的图、以及固定主题（不跟随明暗）
   下的图同样如此。
5. 拖动分栏宽度时图表自动缩放并保持居中；极窄分栏不溢出。手动放大并拖动后，改「PNG 分辨率」
   「界面语言」或「工具条显示方式」保持当前视角；改「自适应方式」「最大放大倍率」会重新适配。
6. `Ctrl/Cmd + 滚轮`以指针为中心缩放；普通滚轮照常滚动笔记；拖拽可平移。**双击图表展开查看**，
   且只有双击落在画布上才生效（点在工具条按钮上不会顺手弹窗）；设置里把「双击操作」改成「复位缩放」
   或「不响应」后行为随之改变，不用重载插件。在阅读视图和实时预览中，单击或右键点击图表图片，
   均不得打开 Obsidian 自带的图片灯箱。同时启用 Obsidian Image Toolkit 时，悬浮或单击卡片、plain 块
   和展开查看器内的图表图片。确认图表上没有图库的放大镜光标和预览，普通笔记图片仍能正常使用这两项功能。
   点击图表图片也应收起已打开的卡片菜单。
7. `⤢`（悬停卡片右上角）与双击打开同一个展开查看器：窗口铺到视口上限、图像自动装进窗口
   （小图会被放大，不再固定 100%）。工具条
   自适应按钮两态正确 —— 开启时高亮，拖四边/四角改窗口大小时图跟着重新装填、且对边保持不动；
   手动缩放或平移后按钮自动取消高亮且不再重装图，点按钮 / 按 `0` 重新开启；到最小尺寸或
   视口上限会停住；缩放/平移/100%/Esc 均正常；**在窗口里双击任意位置直接关闭**（含图像区域），
   但按住拖过一段再松手的那次双击不关窗；关闭后不影响内联图表。
8. `⋯` 菜单：PNG（含背景）、SVG、复制图片、复制源码均可用。把「PNG 背景」改成「透明」后，
   导出的图确实没有底色，但**展开查看器里的画布仍然铺主题色**（预览与导出不再串用同一个设置）。
   打开另一张卡片的 `⋯` 会先关掉上一张；点空白处或再点同一按钮都会关闭。
   在阅读视图里，手动缩放图表后选择「显示为源代码」。确认只有当前卡片切换，
   源码保留缩进和指令，长行可在卡片内滚动，选中并复制文本时不会打开编辑器。
   点击「显示为图表」后，确认恢复此前的缩放。
   在实时预览中，对第二张图选择「显示为源代码」，确认光标进入原编辑器中的第二个 Mermaid 代码块。
   修改标签，确认原生撤销有效，然后把光标移出代码块，确认图表恢复。
   选择「布局 → Dagre」，确认另一视图中的同一张图同步更新，源码相同的另一张图仍用自己的布局。
   重载插件后确认选择仍在，再选「跟随默认」恢复单图指令或默认布局，并核对笔记内容保持原样。
   带缩进的围栏和列表项中的图表也各验收一次。
9. `%% cm:theme=neutral %%`、`%% cm:layout=dagre %%`、`%% cm:layout=pele %%`、`%% cm:plain %%` 行为符合文档，
   且指令行不会出现在渲染结果中。
10. 自定义主题：非法 JSON 被拒绝并保留上一版生效值；合法 JSON 立即生效。删除正在使用的自定义主题后，
    三个主题下拉都回落到内置默认。
11. 语法错误时显示错误卡片（含切换 Dagre 的建议），且不影响笔记其它内容。
12. 禁用插件后恢复 Obsidian 自带的 Mermaid 渲染，无残留 DOM、无控制台报错。
13. 语言设置：在英语、简体中文、日语、韩语之间切换，确认设置、卡片工具条、`⋯` 菜单、错误卡片、展开查看器、
    提示与命令面板即时更新。确认「自动」跟随 Obsidian，Obsidian 使用未支持的语言时回退到英语。
14. 判断节点：flowchart 的 `A{短标签}` 是贴着文字的菱形（宽大于高），文字完整落在菱形内，
    连边收口贴在菱形边上而不悬空，`classDef` 的填充与描边照常生效。*设置 → 渲染 → 判断节点形状*
    可在紧凑菱形与 mermaid 正方形之间切换，且已渲染的卡片会立即重绘；`%% cm:plain %%` 块不受该设置影响，
    恒用 mermaid 的正方形菱形。
15. Pele 布局（需要 Obsidian 1.15+）：对一张流程图选「布局 → Pele」。它按 Pele 自己的排布绘制
    （判断菱形恒为 Pele 的 1.6:1，不受「判断节点形状」影响），缩放、展开查看、PNG/SVG 导出、
    复制图片与复制源码在阅读视图与实时预览里都可用。`%% cm:layout=pele %%` 与在设置里把「默认布局」
    选为 Pele 得到同样的图；切换明暗或主题后颜色跟着变；`$$` 公式显示指向
    ELK / Dagre 的错误卡片，语法错误显示 Pele 的行号。把「默认布局」设为 Pele 后在两个视图里
    新打开一篇笔记：图表直接以 Pele 呈现。重载插件，确认单图的 Pele 选择仍在。
    有不含 Pele 的 Obsidian（1.14.x）环境时，确认设置里不列出 Pele（已保存的默认布局为 Pele 时保留显示）、
    菜单里「Pele」置灰，已保存的 Pele 选择回落到默认布局并提示一次。
16. 发现性：装好插件首次渲染出卡片时弹一次「双击图表即可展开查看」的提示（之后不再弹）；
    还没展开过图表前，悬停卡片可见工具条左侧的「双击图表也能展开」标签（窄分栏下允许截断），展开任意
    一张图后各卡片的标签一并消失；`⤢` 的悬停提示只写「展开图表」，全插件图标按钮只出一个气泡（见下一项）。
    把「双击操作」改成非「展开查看」后标签不再出现；改这一项时，已在屏幕上的卡片标签
    立即更新，无需重载。
17. 图标按钮悬停只出一个提示气泡：`⋯`、`⤢`、右上角缩放徽标、展开查看器工具条上的每个按钮各验一次；
    出现两个叠在一起的气泡说明该元素同时写了 `aria-label` 和 `title`（Obsidian 按前者渲染，浏览器按后者再弹一个）。
18. 内联链接：关掉「图片化渲染」后，带 `click A "https://example.com"` 的节点可以打开链接；卡片
    放大并拖动后再点一次也要生效（指针捕获不能吞掉点击）。单击与右键仍不得弹出 Obsidian 的图片灯箱。
19. `git status` 与全文检索确认没有本机路径、token 或个人信息进入暂存区。

## 反馈问题

请附上：Obsidian 版本、插件版本、操作系统、出问题的 Mermaid 源码（或最小复现），以及控制台报错信息。

---

English version: [CONTRIBUTING.md](CONTRIBUTING.md)
