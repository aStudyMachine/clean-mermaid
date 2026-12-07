# Obsidian / mermaid 逆向结论（动渲染、主题、接管前必读）

结论来源：直接检查本机 Obsidian `app.asar`（`%APPDATA%\obsidian\obsidian-<version>.asar`，取**实际运行**的那份，
见 AGENTS.md「本机运行版本 ≠ 安装目录版本」），按关键词在 asar 内检索并打印命中位置上下文 ——
接管与 Mermaid 配置在 1.14.4 核对，图片灯箱在 1.14.5 核对。1.15.0 和 1.15.1 的共同接管依赖也已用
`npm run verify:takeover` 核对，宿主 Pele 的入口与配色变量在 1.15.1 核对。脚本按宿主版本检查信任键、
内置渲染器与 Pele 入口。升级后先跑它，若有 FAIL，
按对应章节重新检索。再按 [手动验收清单](../CONTRIBUTING.zh-CN.md#手动验收清单) 在新库实测。

## 代码块渲染的三条路径

1. **阅读视图**：官方 mermaid 是一个普通 markdown 后处理器 —— 扫描 `code.language-mermaid`，逐个渲染，
   把 `<pre>` 替换为 `.mermaid` 容器；注册时未指定 sortOrder（视为 0）。
2. **我们的接管**：`registerMarkdownCodeBlockProcessor("mermaid", handler, -100)`，-100 排在官方之前，
   先把 `<pre>` 换成 `.block-language-mermaid` 并渲染自己的卡片；官方后处理器随后扫描时已找不到
   `code.language-mermaid`，因此不会出现两套图。
   注意：同一语言重复注册会抛 `Code block postprocessor for language … is already registered`。
3. **实时预览**：官方硬编码 —— 代码块部件创建
   `div.cm-preview-code-block.cm-embed-block.markdown-rendered.cm-lang-mermaid`，先建 `<pre><code>`，
   随后对 mermaid `detach` 掉 `<pre>` 并直接调官方渲染器；`canRenderLang()` 对 `mermaid` 恒为 true，
   注册表对 mermaid 永远不会被查询。所以编辑视图只能像 `src/livepreview.ts` 那样事后替换部件内容。

## 由上面推出的实现约束

- **保留官方渲染的 DOM**：官方用 recycler 把已渲染的 `.mermaid` 容器与源块对应起来（重渲染时复用）；
  我们只给官方输出加 `.cm-core-hidden` 隐藏，不删除它。
- **隐藏类必须在放手时归还**：复用的是同一份 DOM，`.cm-core-hidden` 会跟着部件回到下一次接管 —— 那时
  部件进场高度是 0（官方撑起来的高度被我们抹掉了），卡片再撑回 1300 就是跨帧跳变。`dispose()` 里
  逐个 `removeClass` 交还，别让路过的代码只记得删 host。
- **接管要发生在 CodeMirror 的重绘阶段**：`docViewUpdate` 是 `@codemirror/view` 的内部钩子，
  `measure()` 里 `(g = this.docView.update(v)) && this.docViewUpdate()` —— 插件值上有这个方法就被调用
  （Obsidian 1.14.4 的 bundle 已核实）。滚动时 `onScrollChanged` 会**同步**跑 `measure()`，它先量部件、
  再重绘；等我们的 rAF 排上去已经慢了一帧：错尺寸被记进高度表，下一帧靠滚动锚点补偿，表现就是抖一下。
  `src/livepreview.ts` 同时实现 `docViewUpdate`（同帧摆好卡片）和 rAF（拿不到钩子时的兜底）。升级
  Obsidian 后若抖动复发或控制台重现 `Measure loop restarted` / `Viewport failed to stabilize`，
  第一件事是确认这个钩子还在、名字没变。
- **官方输出在实时预览里的直接子节点是 `.mermaid`，不是 `.mermaid-wrapper`**（后者只在未信任守卫那条
  分支出现）。部件的另一个直接子节点是 `.embed-actions`（Obsidian 的悬浮操作条），我们一并隐藏：
  卡片自带 `⋯ / ⤢` 工具条，两套并排会打架。`styles.css` 里那条按 `.cm-live-guard` 匹配的规则
  （这个类由 `hideCoreOutput()` 在卡片撑起内容后打在部件上，刻意不用 `:has()` 之类的结构选择器）
  点名的是 `.mermaid-wrapper, .mermaid`。没有写成「除了 host 全隐藏」那种通配，是为了不把这个
  决定变成隐式的：`.embed-actions` 目前由 `hideCoreOutput()` 显式隐藏，改动前先看这条。
- **源码从编辑器状态取**：编辑视图里官方的 `<code>` 元素已被 detach，拿不到文本；`livepreview.ts` 用
  `view.posAtDOM(widget)` 定位，向上找 ```` ```mermaid ```` 围栏、向下找闭合围栏，再从文档里切片取源码，
  并对偏移做边界校验；取不到就放弃接管（保持官方渲染，安全降级）。
- **编辑源码只需移动选区**：Obsidian 1.15.1 实测，CodeMirror 的选区进入 Mermaid 围栏后，
  实时预览会展开原代码块，选区移出后恢复渲染。`livepreview.ts` 在菜单触发时重新定位当前部件，
  只派发光标位置和滚动请求。编辑、自动保存和撤销由原编辑器负责。
- **信任门按宿主版本判断**：Obsidian 1.14.x 渲染前会检查库级键 `mermaid-vault-trust`，未信任时
  显示 `div.mermaid-wrapper.is-guarded` 和「允许」按钮。实时预览等信任键为 `true` 且提示消失后接管。
  [Obsidian 1.15](https://obsidian.md/changelog/2026-11-02-desktop-v1.15.0/) 改用 Pele 后移除了信任提示，
  新建库没有这个键，旧库可能还有旧值。1.15 起接管跳过旧键判断，仍保留宿主实际显示的守卫。
- **设置变更不会产生编辑器事件**：实时预览的重扫只挂在 `docChanged` / `viewportChanged`、`view.dom`
  的 `MutationObserver` 与 `docViewUpdate` 上，设置面板保存三者都不命中；关闭渲染时 `ensureCard()`
  会把卡片卸载、`plugin.blocks` 随之清空，重新开启后没有块能触发下一次接管。因此渲染开关真正变化时，
  `main.ts` 必须显式通知每个编辑器实例重扫（`registerLivePreviewRescan`），阅读视图仍走 `refreshAll()`。

## 阅读视图的图片灯箱（`<img>` 单击 / 右键）

本机 Obsidian 1.14.5 的 `app.asar` 里核实：阅读视图会给**它范围内所有 `<img>`** 挂一个打开灯箱的委托监听。
我们的卡片只要把图做成 `<img>`，单击就会被它劫走。

- 委托点在 `.markdown-preview-sizer` 上：`t.on("click", "img,video", s)` 与
  `t.on("contextmenu", "img,video", s)`（同一批注册里还有 `a.internal-link` / `a.external-link` / `a.tag`）。
- 处理函数 `handleMediaClick(event, target)` 只认 `target.instanceOf(HTMLImageElement)`：命中后遍历
  `this.sections[].el.findAll("img")` 收集**同一视图里的全部图片**，把被点的那张作为初始索引，
  再 `new <灯箱类>(items, index, imgEl, onClose).open()` —— 所以灯箱里可以左右翻到同笔记里其它图片。
- 灯箱本体不是模态框：`createDiv("lightbox")`，内含 `.lightbox-bg` / `.lightbox-content > .lightbox-media` /
  `.lightbox-titlebar`，`position: absolute; inset: 0; z-index: var(--layer-modal)`，`--lightbox-background: black`
  且实例上 `bgOpacity = "0.9"`。→ **黑底 90% 不透明**。（asar 里另有 `.modal.mod-image-lightbox` 一组样式，
  与这条的关系未核实；阅读视图这条路径建的是 `div.lightbox`。）
- `belongsToMe(el, sizer, onDetached)` 沿父链往上找，碰到 `.markdown-preview-view` / `.bases-view` 就返回
  `false` —— 所以模态框里的 `<img>`（例如我们查看器的 `.cm-modal-media`）不会被劫持，只有内联在预览
  sizer 里的图会。
- **让路的口子在处理函数第一句**：`if (event.defaultPrevented) return`。`src/block.ts` 的
  `bindDiagramImage()` 在 `<img>` 上取消 `contextmenu` 默认行为，并调用 `src/main.ts` 的
  `suppressImagePreview()` 取消 `click` 默认行为。监听留在图片上，内联 SVG 的 Mermaid `click`
  链接可以正常导航。

为什么只有本插件会撞上：官方渲染 mermaid 得到的是内联 `<svg>`，不匹配 `img,video` 选择器，单击天然无反应；
我们的「图片化预览」（`imageify`）与 plain 块都产出 `<img src="data:image/svg+xml,…">`。而 mermaid 的 SVG
**不带背景矩形**（卡片/预览的底色一直是外部 CSS 给的），所以灯箱里打开就是「黑底 + 只有亮色节点」，
深色说明文字直接消失。同一张图在卡片里被 90% 黑压过之后，节点填充会从 `#ECECFF` 掉到 `#17–#1F` 一带，
很容易被误读成「浅色配色配了深色底色」（实测 `#ECECFF` → `#171719`）——量像素前先想一下这层遮罩。

- **Obsidian Image Toolkit 1.4.3** 在 `document` 委托 `click`、`mouseover` 和 `mouseout`，默认处理编辑器里的图片。
  打开相应选项后也会处理 `.modal-content img`。图库不检查 `defaultPrevented`，单击会把透明 SVG 放进
  `.oit-img-view`，悬浮时会直接写入 `cursor: zoom-in`。卡片、plain 块和展开查看器的 `<img>` 统一阻止这三种
  事件冒泡。双击和拖拽继续由 Clean Mermaid 处理。

## 宿主内置的 Pele（`pele` 布局依赖的事实）

在 Obsidian 1.15.1 的 `app.asar` 上核对（2026-12-06）；`npm run verify:takeover` 的 Pele 检查组守着其中
入口、加载方式、消毒口径与配色变量各条。插件的用法与取舍见 [adr/0006-pele-as-optional-layout.md](adr/0006-pele-as-optional-layout.md)。

- **入口是 `loadMermaid()`**（公开 API）。1.15.1 里它先等 `/lib/pele.min.js` 这份脚本加载完
  （`await <loader>.promise`），再把 `window.mermaid` 设成一个 Pele 的兼容垫片并返回。脚本顶层是
  `var pele = (() => { … })()`，所以加载后 `window.pele` 就是 Pele 本体（1.15.1 内置 **1.13.0**；
  `lib/mermaid.min.js` 已不在包里）。`obsidian.d.ts` 只声明了 `loadMermaid(): Promise<any>`、没有
  `window.pele`，类型由 `src/pele-types.ts` 自己补。
- **顶层 `var` 能成为全局，前提是宿主按普通脚本加载它**：加载器是
  `function <load>(url, type = "text/javascript")`，建 `<script>` 时写 `el.type = type`。Pele 那次调用
  没传选项，类型取默认的 `text/javascript` 而不是 `module`（同一份包里 `pdf.viewer.min.mjs` 就显式传了
  `{ type: "module" }`）。宿主哪天改成模块加载，顶层 `var` 只留在模块作用域，`window.pele` 变成
  `undefined`、Pele 图整体静默回落 —— 所以这一条与入口一起交给 `verify:takeover` 守着。
- **1.14.x 没有这条入口**：那里的 `loadMermaid()` 加载的是官方 mermaid 11。`main.ts` 因此先用
  `requireApiVersion("1.15.0")` 判断，老版本上不去调用它，免得白白加载官方渲染器。
- **`pele.render(source, options)` 同步返回 `{ svg, width, height }`**：输出是纯 SVG `<text>` / `<tspan>`，
  没有 `<foreignObject>` 和 `<style>` 元素；根节点带 `viewBox` 与像素宽高，`style` 里是一串
  `--_bg:var(--pele-bg,#fff)` 这样的变量引用。解析失败抛 `PeleError`（`code` 为 `syntax` / `semantic` /
  `limit` / `unsupported-diagram`，带 `line` / `column` / `snippet`）。
- **Pele 不认 mermaid 的配置面**：实测 1.13.0 下 `layout: "elk"` / `"dagre"` 输出逐字节不变，
  `themeVariables` 不生效；`flowchart.nodeSpacing` / `rankSpacing` 这类少数键有效，源码里的 frontmatter
  `config:` 与 `%%{init}%%` 由它自己解析合并。主题因此得由 `src/pele-theme.ts` 读出来再映射到 `--pele-*`。
- **配色靠 CSS 变量**：`app.css` 里 `body, .mermaid { --pele-bg: var(--mermaid-background); … ;
  --pele-font: var(--font-mermaid); … }`。卡片是 `<img>`，继承不到，所以 `pele-runtime.ts` 借一个带
  `.mermaid` 类的隐藏元素读计算样式，把变量解析成具体值写到 SVG 根节点上；plain 块继承的
  「Obsidian 自己的外观」也是从它来的。
- **文字宽度有内部缓存**：字体或外观变了要调 `pele.forgetTextWidths()`，否则标签仍按旧字体量尺寸。
- **元素 id 多数是节点名**（`A`、`edge0`…），不带前缀也没有任何引用指向它们；`idPrefix` 只作用于
  `accTitle` 的 `aria-labelledby` 目标。每次渲染仍传唯一前缀；关闭图片化、同页多图时其余 id 只是重名，
  不影响显示。

- **宿主样式表一共定义 25 个 `--pele-*` 变量**：`bg` / `fg` / `muted` / `line` / `surface` /
  `surface-alt` / `border` / `accent` / `critical` / `error` / `font` / `font-mono` / `radius` /
  `title-weight` / `heading-weight` / `bold-weight` / `series-1..8`，外加 `--pele-zoom-cursor`（交互缩放
  用的光标，对 `<img>` 没有意义）。`src/pele-theme.ts` 的 `peleTheme()` 覆盖前 24 个，这份清单与
  `scripts/verify-takeover.mjs` 的 `PELE_HOST_VARIABLES` 由单测锁成一致；宿主改名时 `verify:takeover`
  会 FAIL，而不是颜色悄悄不对。`--pele-fg-on-light` / `--pele-fg-on-dark` 不在这条规则里：它们是 Pele
  脚本内部消费的（`var(--pele-fg-on-light,#1f1f1f)`），宿主不定义，插件按同样的兜底值烘进去。
- **官方也是先消毒再用，用的就是公开的 `sanitizeHTMLToDom`**：官方渲染器把 `pele.render` 返回的
  `svg` 交给一个 `sanitize` 回调，再取结果的根节点；导出表里 `sanitizeHTMLToDom` 指向的正是这个回调
  调用的那个函数（内部是 DOMPurify 加一份配置：`ALLOW_UNKNOWN_PROTOCOLS` / `RETURN_DOM_FRAGMENT` 为真，
  `FORBID_TAGS: ["style"]`，`ADD_TAGS: ["iframe"]`，另放行 `frameborder` 等几个属性）。`main.ts` 的
  `probePele` 因此直接用 `sanitizeHTMLToDom(svg)`，与官方同一口径，不会比官方多剥或少剥东西。
- **宿主自己的 `$$` 支持进不了图片**：官方给 Pele 传一个 `math` 钩子，Pele 遇到公式时调它取
  `{ svg, width, height }`；官方的钩子先放一个 `<g data-diagram-math>` 占位，消毒阶段再换成
  **`<foreignObject>` + MathJax CHTML 元素**。CHTML 靠注入文档的样式表和字体排版，在卡片、查看器与
  导出用的 `<img src="data:…">` 里一概失效；宿主这份 MathJax 也只有 CHTML 输出（asar 里没有
  `tex2svg`）。所以 Pele 图含 `$$` 时插件显示错误卡片并提示切回 ELK / Dagre，不去借宿主的钩子
  （[adr/0006](adr/0006-pele-as-optional-layout.md)）。

## mermaid 12 的配置语义

- **版本差是理解渲染差异的前提**：Obsidian 1.14.4 自带 mermaid **11.13.0**（asar 里
  `/lib/mermaid.min.js` 的头一行就写着它的来源 URL），插件自带的是 12.1.0。mermaid 12 起 flowchart
  的默认布局已是 ELK（实测：不写 `layout` 键的产出与显式 `layout:"elk"` 完全一致，显式 `dagre` 不同），
  11 仍是 dagre —— 官方 `mermaid.initialize` 不写 `layout` 键，所以 Obsidian 里的图走 dagre。
  `npm run shots` 的「原生」一侧因此必须用从 asar 取出的那份 11.13.0
  （`scripts/extract-obsidian-mermaid.mjs`），拿插件自带的 12.1.0 复现会得到两张一模一样的布局。
- ELK 已内置且是本插件的默认布局；`@mermaid-js/layout-elk` 只服务于 tiny 构建 —— 正常依赖 `mermaid`
  即可（重复注册该包反而会多载一份布局代码）。
- `%%{init: …}%%` 指令仍有效（自 10.5 起文档标为 deprecated，推荐 frontmatter `config:`，但功能保留）。
- 指令内容按 **JSON** 解析（解析前会把单引号统一替换成双引号），所以注入的必须是合法 JSON。
- 多条 init 指令会**深合并，后出现者覆盖先出现者**；指令配置整体覆盖 frontmatter 的 `config:`。
  → 插件把配置注在源码最前（源码自带 frontmatter 时插在其后），用户自己写的指令因此天然拥有更高优先级。
- 指令会被白名单清洗：不在默认配置键集合里的键会被丢弃；`theme`、`themeVariables`、`layout`、
  `elk.*` 都在集合内。
- `elk.mergeEdges` 官方默认 `false`，`elk.nodePlacementStrategy` 官方未设默认值 —— 设置面板因此用
  「Mermaid 默认 / 开 / 关」这类三态，避免在用户没要求时覆盖官方默认。
- 流程图节点填充色取的是 `themeVariables.mainBkg`（**不是** `primaryColor`）；调主题色时不能只改
  `primaryColor`，否则节点不会变色。
- **`look` 属于「外观三键」，而它的默认值藏在图种段里**：顶层 `look` 默认 `"classic"`，但 `defaultConfig`
  的每个图种段（`flowchart` / `state` / `class` …）各自带 `look: "neo"`。`resolveAppearance` 按
  「指令 → `initialize` 增量 → defaultConfig」的层序取值，同一层内**段级优先于顶层**，命中后再回写进段里
  （`chunk-VPRB5NB3.mjs:5112-5160`）。neo 与非 neo 的实际差别是节点投影（`[data-look="neo"].node rect
  { filter: … }`，同文件 5641-5681）和被硬编码抬高的内边距（`chunk-XC4XBNZT.mjs:676,1370,1452`），
  以及箭头 marker（`barbNeo` / `barb`）。→ 注入**顶层** `look` 一条就能统一全部图种，只写 `state.look`
  则只有状态图变。
- **节点等宽与长标签折行是两条互不相干的默认值**：`state.minNodeWidth` / `flowchart.minNodeWidth`（均 120）
  经 `labelHelper` 的 `withMinWidth` 把所有节点夹成等宽；`*.wrappingWidth`（均 120）决定折行点。
  `wrappingWidth` 落到 DOM 上是 `max-width` 而非固定宽（`chunk-E2ZNV5FY.mjs:679-682`），所以调大它只会让
  长标签晚一点折、不会把短节点撑宽 —— 想「贴着文字量尺寸」两个键都得动。
- `themeVariables.fontSize` 对状态图标签确实生效（实测 computed 为 14px），于是节点宽度是
  `字数 × 字号 + 2 × padding` 的线性函数。改字号会连带改布局密度，不只是改外观。
- **核对 `look` 别数 SVG 字符串**：`[data-look="neo"]` 作为 CSS 选择器**永远**出现在内嵌 `<style>` 里，
  数它等于零信息量。要看元素的 `data-look` 属性值，或节点 `rect` 的 computed `filter` 是不是 `none`。
- **「自定义键能透传」是错觉，实测只到已知键为止**：往注入指令的 `themeVariables` 或 `flowchart` 段里
  塞一个插件自己的键（`cmDecisionShape`），形状处理器里 `getConfig()` 读回来是 `undefined` ——
  `themeVariables` 一共 270 个键，全是主题类键表里的；同一条指令里的 `primaryColor` 却活得好好的
  （插件主题的 `#f1effc` 读得到）。各主题类的 `calculate` 确实按 `Object.keys(overrides)` 全量拷贝
  （`chunk-VPRB5NB3.mjs:551-558` 等 11 处），但那之后 `getConfig()` 返回的是
  `assignWithDepth({}, currentConfig)`（同文件 5217-5219），自定义键在这条链上被重新生成掉了。
  → 想在渲染期把插件的意图递给 mermaid 内部，**只能用已知配置键当载体**；我们用的是 `theme`
  （非 plain 恒为 `"base"`，plain 为 `"default"` / `"dark"`）。
- **判断节点恒为正方形，且几何不在配置里**：`question` 形状（`chunk-XC4XBNZT.mjs:3980-3993`）算的是
  `w = 文字宽 + padding`、`h = 文字高 + padding`、`s = w + h`，四顶点围成 `s × s` —— 边长是「宽 + 高」，
  所以一行短标签必然被裹进一大片空白，而 `FlowchartDiagramConfig` 全部字段里没有任何形状或宽高比开关。
  `node.padding` 又由 `config.flowchart?.padding || 8` 全局统一赋值（`diagram-2UJZ2QOL.mjs:1559`），
  classDef 覆盖不了。→ 改节点几何的唯一着力点只有形状表 `shapes`。
- **`{}` 走的键名是 `diamond`，不是 `question`**：flowchart 解析器产出 `addVertex(..., "diamond")`
  （`diagram-2UJZ2QOL.mjs:2512`），block 图才用 `"question"`（`blockDiagram-*.mjs:1869`）。
  `diam / diamond / decision / question` 在 `generateShapeMap()` 里是同一个函数引用的四个别名键
  （`chunk-XC4XBNZT.mjs:6371-6375, 6727-6734`）→ 只包 `shapes.question` 对流程图**完全无效**，
  必须按「与原函数是同一引用」把所有别名键一起换掉。
- **`getBBox()` 不含元素自身的 transform**：所以 mermaid 的多边形节点用「局部坐标 `0..宽 × −高..0` +
  `translate(−宽/2, 高/2)`」这套写法，`insertMeasuredNode`（`chunk-FVRAUYC3.mjs:62-67`）随后
  `getBBox()` 量到的正好是画的形状，dagre 与 ELK 都靠这一步定节点尺寸。改几何时要沿用同一约定，
  并同步 `node.calcIntersect`（原闭包把 `bounds.width` 同时当宽高用），否则连边会停在旧边界上。

## 我们的运行时决策（原因，不写在代码里）

- 自带 mermaid 实例（而非沿用 Obsidian 的 `window.mermaid`）：ELK 100% 可用、版本自控，代价是
  `main.js` 数 MB。
- `securityLevel: "strict"`：插件内置的 Mermaid 对标签和最终 SVG 做净化，阅读视图和实时预览共用。
  Mermaid 将 `securityLevel` 列为安全配置，块内指令无法覆盖。净化会按 HTML 序列化输出，遇到
  `<br>` 等 XML 解析不了的标签时，`normalizeSvg()` 改用 HTML 解析，再序列化为可导出的 SVG。
- `suppressErrorRendering: true`：渲染失败时由我们自己的错误卡片接管，避免官方把错误图塞进 DOM。
- **判断节点换几何走「包装 `shapes` 里的菱形处理器」，不换源码也不重写处理器**：
  `installCompactDecisionShape()` 先 `await` 原实现（标签测量、`classDef` 着色、主题变量全部照旧），
  再重写 polygon 的 `points` / `transform` 并同步 `updateNodeBounds` 与 `calcIntersect`。
  代价是这条 import 带 mermaid 构建产物的哈希文件名（`mermaid-shapes.d.ts` 里写了为什么不能改成动态
  require 兜底）：升级 mermaid 时它会**在构建期解析失败**，逼着重新核对几何契约。
  改写只发生在插件自己打包的那份副本上，Obsidian 官方 mermaid 不受影响。

## vault 注册表（`scripts/deploy.mjs` 依赖）

Obsidian 在 `<APPDATA>/obsidian/obsidian.json`（Windows；macOS 是 `~/Library/Application Support/…`，
Linux 是 `~/.config/obsidian/…`）里记着 `{vaults: {<id>: {path, ts, open?}}}`，部署脚本就靠它把「库名」
换算成本机路径，仓库里因此不需要出现任何路径。这文件不是公开契约：升级 Obsidian 后若部署报「不认识库名」
而库里明明有，先用 `node scripts/scan-asar.mjs` 之外的最直接办法 —— 打开它看 `vaults` 字段还在不在、
`path` 是否仍是绝对路径。解析失败时脚本会自动降级成「只接受完整路径 / `VAULT=`」，不会把人堵死。
