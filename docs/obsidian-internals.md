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
  `probePele` 因此直接用 `sanitizeHTMLToDom(svg)`。1.15.1 和 1.16.2 都在 `app.js` 内引用同一函数，
  `verify:takeover` 核对该文件里的回调调用与导出名称。当打包改变两处代码的距离时，引用关系仍可核对。
- **宿主自己的 `$$` 支持进不了图片**：官方给 Pele 传一个 `math` 钩子，Pele 遇到公式时调它取
  `{ svg, width, height }`；官方的钩子先放一个 `<g data-diagram-math>` 占位，消毒阶段再换成
  **`<foreignObject>` + MathJax CHTML 元素**。CHTML 靠注入文档的样式表和字体排版，在卡片、查看器与
  导出用的 `<img src="data:…">` 里一概失效；宿主这份 MathJax 也只有 CHTML 输出（asar 里没有
  `tex2svg`）。Pele 图含 `$$` 时插件显示错误卡片，能定位到源码的卡片提供「切换布局」操作
  （[adr/0006](adr/0006-pele-as-optional-layout.md)）。

## mermaid 13 的配置语义

- **版本差是理解渲染差异的前提**：Obsidian 1.14.4 自带 mermaid **11.13.0**（asar 里
  `/lib/mermaid.min.js` 的头一行就写着它的来源 URL），插件自带的是 **13.0.0**。v13 是全量重写：
  DOM-free core + 各 `@mermaid-js/diagram-*` 包，标准 `mermaid` 包按需懒加载 34 个图种，ESM only、
  Node >= 20、ES2022 浏览器。11 的默认布局是 dagre —— 官方 `mermaid.initialize` 不写 `layout`，
  所以 Obsidian 1.14.4 原生图走 dagre；`npm run shots` 的「原生」一侧必须用从 asar 取出的那份 11.13.0
  （`scripts/extract-obsidian-mermaid.mjs`），拿插件自带的 13.0.0 复现会得到两张不一样布局的图。
- **布局**：v13 内置布局是新的 `layered` 引擎（不是 v12 的 dagre 实现），`dagre` 作为它的别名被静默接受；
  插件默认布局 `elk` 必须靠 `@mermaid-js/layout-elk`：它在 v13 是独立依赖，需在首次渲染前
  `await mermaid.registerPlugins([elkLayouts])`，否则 `layout: "elk"` 会静默回落 `layered`，只在
  `result.warnings` 里留 `ELK_NOT_INSTALLED`。插件的 `mermaid-runtime.ts` 在请求 ELK 时检查该警告并抛错，
  防止错误被 `logLevel: "fatal"` 吞掉。`elk.mergeEdges` / `elk.nodePlacementStrategy` 仍是 `elk` 段
  合法键（默认值 `mergeEdges: false`、`nodePlacementStrategy` 未设），设置面板照旧不覆盖官方默认。
- **`%%{init: …}%%` 指令**仍有效，按 JSON 解析，多条深合并、后出现者覆盖先出现者，整体覆盖 frontmatter
  `config:`；插件仍注入在源码最前（frontmatter 之后），用户自己的指令优先级更高。
- **指令键受 schema 过滤**：未知键 `CONFIG_UNKNOWN_KEY`、已移除键 `CONFIG_REMOVED_KEY`、
  只允许 integrator 在 `initialize()` 设的键（`securityLevel`、`suppressErrorRendering`、`limits` 等）
  `CONFIG_SECURE_KEY`；图源码里的指令绕不开过滤。v13 起**移除了 `look`**（报 `LOOK_REMOVED`）和
  **`flowchart.htmlLabels`**（报 `CONFIG_REMOVED_KEY`，标签默认画成 SVG `<text>`）。
- **`themeVariables` 指令值有字符白名单**：只允许 `^[\d "#%(),.;A-Za-z]+$`，不匹配的值会被静默清空
  （带连字符的 `-apple-system, …` 字体栈就在此列，且清空后的空串会覆盖顶层 `fontFamily`）。所以插件
  注入 `themeVariables` 前剥掉 `fontFamily`，字体统一由 `initialize({ fontFamily: SYSTEM_FONT_STACK })`
  提供（v13 会写进 SVG 根节点的 CSS 变量，实测生效）。颜色变量（`primaryColor`、`mainBkg` 等）仍按
  `theme: "base"` 的 v12 兼容派生生效，节点填充取 `mainBkg`。
- **状态图迁移标签与状态节点同形**：v13 的 state 渲染器把连线标签画成 `stateEdgeLabelBackground`
  填充、`transitionColor`（与连线同色）描边的圆角矩形，和状态节点的 `stateBkg` + `nodeBorder` 几乎
  没有区别，在 Clean Light / Neutral Light 这类低对比主题里容易把两者看成同一种节点。主题变量里没有单独
  控制标签边框的键（`transitionColor` 同时决定连线颜色），所以所有内置主题补了
  `stateEdgeLabelBackground`（取与状态节点明显不同的底色，如 Neutral Light 用 `#e4e4e7`）与
  `transitionLabelColor`（弱化文字）；标签保留圆角描边，不做 SVG 后处理，plain 保持原生外观。
- **主题改名**：v13 的 `default` / `dark` 是全新配色；v12 的默认观感改叫 `classic` / `classic-dark`。
  插件 plain 模式因此注入 `classic` / `classic-dark` 才等于「旧版 Obsidian 原生外观」；
  自定义主题继续走 `theme: "base"` + `themeVariables`。
- **节点尺寸配置**：`state` / `flowchart` 的 `minNodeWidth: 0` 与 `wrappingWidth: 400` 仍在 schema 中
  且继续生效（`wrappingWidth` 是 `max-width`，调大只让长标签晚折行、不撑宽短节点）。
- **ELK 走线的 `flowchart.curve`**：v12 的 ELK 渲染器无视 curve，路由点直接画成正交折线 + 半径约
  7px 的 `Q` 圆角；v13 会把同一批路由点再经 `flowchart.curve` 插值器画出来，所以全局 `basis` 会把
  直角拐点抹成大半径 `C` 圆弧。ELK 下插件在注入的 `%%{init}%%` 里单独写 `curve: "rounded"`（v13
  默认值）：正交折线 + 半径 5 的 `A` 圆角，与 v12 ELK 观感一致，且边标签正好落在连线上。别用
  `stepAfter`/`linear`/`step`：它们会重排拐点位置（拐点贴到目标节点上方 12px 处），但 ELK 的标签
  坐标不变，D→E、E→G 等分支的「是/成功/申请售后…」标签会悬空离连线约 48px；`rounded` 保留
  ELK 原始路由点，实测 10 个标签中心到连线最大距离 0.2px（`basis` 约 7.7px）。用户自己的指令排在
  后面仍可覆盖。Dagre 等其它布局继续用 `initialize` 里的全局 `basis`。
- **标签与公式**：v13 默认用 SVG `<text>` / `<tspan>` 画标签（`<br>` 拆成多个 tspan，`<b>`/`<i>` 等
  常见内联标签直接画成 SVG；链接输出 `<a href>` 并过滤自定义协议）。富 HTML 标签要另装
  `@mermaid-js/plugin-html-labels`，而且它只在把 SVG 挂进真实 DOM 后才显示（原始字符串里是占位符，
  卡片与导出走 `<img src="data:image/svg+xml">` 无法使用）。`$$…$$` 公式同样拆到
  `@mermaid-js/plugin-math`（用 MathJax 画 SVG path；全内联约 +1.87 MB），插件**不引这两个插件**：
  含 `$$` 的标签按字面文本显示（`MATH_NOT_RENDERED` 警告不阻断渲染），富 HTML 标签降级为字面文本
  （`HTML_NOT_RENDERED`）。
- **判断节点几何**：v13 的形状是 `@mermaid-js/shared/shapes/basic` 的纯几何对象（`diamond` 等），
  `size(tw, th, pads)` 返回 `{w, h, dy}`；flowchart 的 `{}` 走 `diamond`，默认仍是
  `w = h = tw + th + 2 × pads.pad` 的正方形菱形；`points`/`inset`/连线收尾按最终 W×H 现算，不再有
  D3 处理器与 `getBBox()` 约定。插件覆写 `diamond.size` 返回 `decisionBox(tw, th, pads.pad)` 的宽高，
  连线与内缩自动跟随（实测 128×128 正方形变 177×57 扁菱形）。v13 里 state / block 的图形已不再走
  `diamond`（实测其 SVG 中没有 polygon），补丁只影响 flowchart 等使用 `diamond` 的图种。
- **净化与错误**：v13 默认 `securityLevel: "strict"`，标签文本直接生成 SVG，危险标签按字面文本转义输出；
  `render()` 不再往页面画错误图，失败抛 `MermaidError { code, message, shortMessage, line, column,
  diagnostics }`，`message` 是多行 code frame、`shortMessage` 是单行摘要。`result.warnings` 返回数组
  （结构化 warning 对象）。插件错误卡片用 `shortMessage`，并只把 `ELK_NOT_INSTALLED` 当致命错误。

## 我们的运行时决策（原因，不写在代码里）

- 自带 mermaid 13 实例（而非沿用 Obsidian 的 `window.mermaid`）：ELK 100% 可用、版本自控，代价是
  `main.js` 数 MB（升级后约 4.4 MB，见 TODO）。
- `securityLevel: "strict"`：v13 渲染路径默认即 strict，危险 HTML 不会被当标签生成；插件仍显式保留口径。
  `normalizeSvg()` 仍负责从 viewBox 写像素尺寸、剥 `max-width`、补 xmlns 以便进 `<img>`。
- `suppressErrorRendering: true` 保留为 `initialize` 配置（v13 的 `render()` 本身已不插入错误图）；
  渲染失败由插件错误卡片接管，展示 `shortMessage`。
- **判断节点换几何走「覆写 `diamond.size`」**：只改插件自己打包进 `main.js` 的 mermaid 13 副本
  （`@mermaid-js/layout-elk` 与 `@mermaid-js/shared` 都钉 13.0.0），Obsidian 官方 mermaid 不受影响。
  门控用模块开关 + `renderWithDecisionShape` 串行队列，只在插件主题（非 plain）且
  `decisionShape === "compact"` 时开启；不需要改 polygon 或连线逻辑。
- **ELK 注册是初始化的一部分**：首次渲染前 `await registerPlugins([elkLayouts])`；若以后换/加布局包，
  同样要检查 `result.warnings`，否则会静默回落 `layered`。

## vault 注册表（`scripts/deploy.mjs` 依赖）

Obsidian 在 `<APPDATA>/obsidian/obsidian.json`（Windows；macOS 是 `~/Library/Application Support/…`，
Linux 是 `~/.config/obsidian/…`）里记着 `{vaults: {<id>: {path, ts, open?}}}`，部署脚本就靠它把「库名」
换算成本机路径，仓库里因此不需要出现任何路径。这文件不是公开契约：升级 Obsidian 后若部署报「不认识库名」
而库里明明有，先用 `node scripts/scan-asar.mjs` 之外的最直接办法 —— 打开它看 `vaults` 字段还在不在、
`path` 是否仍是绝对路径。解析失败时脚本会自动降级成「只接受完整路径 / `VAULT=`」，不会把人堵死。
