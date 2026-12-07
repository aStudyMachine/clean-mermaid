# docs/agent-lessons.md — Agent 经验共识

跨会话、跨 agent 的踩坑记录：每条按**二段式**写——「教训」（含根因 / 证据）与「对策」（含验证方式）。
目的是让下一个会话不用重新踩一遍坑，而不是记录「我们做了什么」——做过什么看 git 历史。

维护规则：

- **何时补录**：会话中踩坑、修正了既有认知、或建立了新的可复用验证方式时，agent 主动提议、
  维护者确认后落档（AGENTS.md 护栏有对应条款）。
- **怎么写**：二段式；与既有文档重复的内容**引用而不复制**（见文末「既有结论索引」）；条目要可复核——
  写清当时怎么发现的、以后拿什么命令 / 页面验证。
- **何时删除**：条目所依据的事实变化（如 Obsidian 升级后规则变了、脚本改名了）时更新或删除。

## 复审与发布

### 复审原文只在登录墙后面，公开渠道没有镜像

**教训**：community.obsidian.md 的评审门户要 Obsidian 账号登录，匿名 WebFetch 只会拿到登录页；
obsidian-releases 的 PR / issue 与论坛都搜不到复审记录，而且 GitHub 搜索对这种超大仓库的 PR 索引
不可靠——「搜不到」不代表不存在。0.1.4 复审处置时在公开渠道反复换关键词搜索全部空手而归。

**对策**：要复审原文，直接读维护者已登录的 Chrome（计算机控制读无障碍树，一次可拿全全部 warning），
或让维护者贴原文；不要在公开渠道反复尝试搜索。

### 复审 warning 逐条用权威工具裁决，不凭感觉判误报、也不凭感觉照修

**教训**：同一轮复审里两种情况都出现过——`src/settings.ts:151` 的「断言不必要」是真问题
（删掉后 tsc 照样通过），而 `obsidianmd/prefer-create-el` 报 `src/livepreview.ts:128` 是误报
（该行早已是 `widget.createEl(...)`）。

**对策**：类型断言类先删掉跑 `npm run build` 让 tsc 裁决；lint 规则类先读被标记行确认实际代码。
修得动的修；修不动或属实误报的，在 `TODO.md` 落档「哪一行、为什么、不改写法」。

### 「不修」项只在 TODO 落档，并写明「复审每轮仍会报」

**教训**：bot 复审是静态规则，合理的不修项（对抗内联样式的 `!important`、external 依赖不列
dependencies、剪贴板访问即功能本身）每轮都会原样重报；不落档的话，下个会话会当成新问题重新纠结一遍。

**对策**：维持 `TODO.md` 第 1 条的对账记录（已修 / 不修 + 理由 + 「0.1.4 复审仍在报，维持」），
处置完的 warning 要能在 TODO 里逐条对上；CHANGELOG 与 Release 说明不写这些（护栏已有此边界）。

### bot 的依赖告警只盯会打进 main.js 的运行时依赖

**教训**：katex（随 mermaid 进产物）被报漏洞公告，而 moment、vitest（dev 依赖树里，
`grep -c moment main.js` 为 0）从未被报。

**对策**：看到依赖告警先 `npm ls <pkg>` 查来源、再 `grep -c <pkg> main.js` 确认是否进产物，
据此决定处置路径；dev 依赖的公告不进产物，不在复审处置范围内。

### Error 级把复审打成 Failed 等于插件在市场搜不到，而同版本重发不重算

**教训**：0.1.5 发完点重扫，条目回 `Failed`，根因是查看器改动（`278a5a9`）引入
`obsidianmd/no-static-styles-assign`（Error 级，静态字面量 `modal.style.left = "0px"`）。改完
`setCssStyles` 后删掉 release 与 tag、用同一版本号 `0.1.5` 重打 —— tag 和产物确实换成了新 commit，
但复审条目**仍报修复前的 `src/viewer.ts:373` 与 `:374`**：新 commit 的 373 是 `setCssStyles(...)`、
374 是 `this.clampPan();`，方法调用不可能被这条规则报。维护者实测确认 Failed 期间插件在社区搜索里
搜不到；抬到 `0.1.6` 重新发布后条目才回到 `Completed`。

**对策**：结论按 `version` 缓存，**要重算必须抬版本号**，原地重发是死路。分辨「新算还是缓存」沿用
本篇「行号位移」思路的反向用法：被报行号与改动前完全一致、且该行语句已不属于该规则，就是缓存。
因果与顺序已写进 AGENTS.md「动手前必知的事实」与护栏，这里不重复。

### 代码侧规则本地跑不到，发版前用 `Review branch` 预览扫描挡一道

**教训**：本地没有任何环节会跑 Obsidian 官方 linter —— `npm test` 是纯模块 vitest，
`npm run build` 是 tsc + esbuild。过去把「CI dry-run 通过」当成发版前最后一道，其实它只验产物哈希，
对源码规则一无所知，所以 Error 级只能在发出去之后才被发现。

**对策**：`community.obsidian.md/account/plugins/<id>/review-branch` 填 branch / tag / SHA 跑一次，
不需要 release。实测 `5cc7539` 的预览 = `Completed`、无 Error，与随后 `0.1.6` 正式复审结论一致，
可当前置门禁。**边界**：预览没有 `Releases` 与 `Build verification` 两节，体积、attestation、
byte-for-byte 复现仍要靠 dry-run + 三方 sha256。`release.yml` 另加「代码侧守卫」步骤，把这次三条
已知规则抄成 grep 做硬失败兜底，但它不能替代预览扫描。

### 守卫里的计数要按声明行正则，不能全文 grep

**教训**：给 `!important` 写上限守卫时，`grep -c "!important" styles.css` 得 **7**，会当场误报——
其中 5 处是注释里在解释「为什么这里不用 / 刻意保留」（本仓库惯例：每处保留都写理由，见
`styles.css` 注释与 TODO 第 1 条）。真实声明只有 2 处。

**对策**：按声明行计数 `grep -cE '^[[:space:]]*[a-z-]+[[:space:]]*:.*!important' styles.css`
（当前基线 = 2）。任何「数违规」的守卫写完**先在本地跑一遍确认拿到期望基线**，再进 CI；
否则第一条 run 就红，排查成本比省下的时间高。

### gh 的 Actions 写权限会变，先试 CLI 再退浏览器

**教训**：早先一轮 `gh workflow run` 报 `HTTP 403: Resource not accessible by integration`，根因是 gh 挂的
GitHub App 安装没有 Actions 写权限，流程因此改走浏览器触发。2026-11-23 发 0.1.11 时，同一条命令与
`gh release edit --notes-file` 直接可用——权限取决于本机当前凭据，会随环境变化，不能把「必须用浏览器」
当成仓库的固定事实。

**对策**：每次发版先跑一次 `gh workflow run`（失败也无副作用），只有真的 403 才按
`obsidian-plugin-release` 第 5 节走浏览器；`gh release edit` 可用时不必去页面补发布说明。

### Review branch 预览：没有的小节代表「无发现」，Pending 可以拖到 4 分钟

**教训**：0.1.11 的预览结果只出现 `CSS LINT`（2 处已知 `!important` Warning）与 `DEPENDENCIES Pass`，
没有 `SOURCE CODE` 小节，一度怀疑扫描没跑完；实际是「有发现才出小节」。同一轮 2.5 分钟时条目仍是
`Pending`（正文带 "These results are incomplete"），第 4 分钟才转 `Completed`。

**对策**：判据只看条目 group 的 `<Pending|Completed|Failed>` 与正文里的 Error 级条目；缺小节不是失败，
Pending 期间不要提前下结论。轮询间隔 ≥60 秒，至少留 4 分钟。

## 依赖与构建

### 传递依赖的安全公告：用例先行，再 overrides

**教训**：mermaid 版本锁定时，其传递依赖（katex）的公告区间与锁定版本无交集，只能 npm overrides；
但盲改无法判定数学渲染有没有坏——这正是当初推迟跟进的原因。

**对策**：顺序固定——先给 `tests/browser/render-entry.ts` 补对应渲染用例并确认**基线绿** →
`package.json` 加 `overrides` → 重跑两套验证页 + 截图目检 → 记录 main.js 体积变化。
katex 0.16.47 → 0.18.10 即按此完成，升级前后结果逐字节一致。overrides 重装只允许目标依赖子树
重写 lock，其余 resolved 条目不动（镜像源统一迁移是独立事项，见 TODO）。

## 宿主布局与设置面板

### 声明式 `render(setting)` 拿到的是横向 flex 行，画多段块级内容要先压回去

**教训**：`getSettingDefinitions()` 的 `render` 回调给的 `setting.settingEl` 本身就是 Obsidian 的
`.setting-item`（app.css 1.14.4：`display:flex; align-items:flex-start`，且 `.setting-item-info` 带
`min-width:0`）。直接往里画多段块级内容，它们就成了同一行里争宽的 flex 兄弟：长说明段吃掉行宽后，
「新增自定义主题」行的 info 一路缩到约一个汉字宽，而 CJK 文本可在任意字间断行 —— 文案竖排成一字一行。
`fe1f9b7` 把设置面板迁到声明式 API 时 `renderCustomThemes` 一行没改却坏了观感（迁移前它收到的是设置页
的块级容器）。这类回归 tsc、vitest、bot 复审全都看不见，只有真机目视能抓到。

**对策**：往 `settingEl` 画多段块级内容前，先 `setting.setClass("cm-…")`，再用
`flex-direction: column; align-items: stretch` 显式声明堆叠（只压自己这一行，不动全局 `.setting-item`）。
特异性与 app.css 的 `@container (max-width: 400px)` 规则打平时，靠插件 `styles.css` 后加载取胜，
不引入 `!important`。取证同下条「样式竞争规则从 asar 取证」，命令
`node scripts/scan-asar.mjs ".setting-item {"`。改完设置面板要 `npm run deploy -- My-Resume` + 重载插件
目视，且**空列表与已有条目两种状态都看**——同一根因下 `customThemes` 非空时主题编辑器（含
`width:100%` 的 textarea）会被挤成窄条，只看空列表会漏掉这一半。

### 声明式设置没有嵌套分组，组内子级要用 `page`

**教训**：2026-12-07 把两项 ELK 专属设置收进「布局」组时，先给它们单独建了一个 `type: "group"`，
结果与「布局」成了并列的两张同级卡片——维护者要的「小标题下」是视觉从属，不是同级分组。根因在声明式
API：`SettingGroupItem = SettingDefinition | SettingDefinitionPage`（`obsidian.d.ts`，1.13+），
组内不接收 `SettingDefinitionGroup`，所以没有嵌套分组；只有 `SettingDefinitionPage.items` 能继续
放设置、group 或更深一层 page。结构错误 tsc 不会报——平级卡片本身是合法结构，只有真机目视能发现
层级不对。

**对策**：组内子设置统一用 `type: "page"`：入口行显示 `name` / `desc` 与箭头，点进去才是子页，
天然从属于所在组。条件性选项不隐藏，入口 `desc` 写明适用范围（本轮写「仅影响按 ELK 渲染的图」）。
复核方式：`npm run build` 的类型检查保证结构合法；部署后进设置页确认入口出现在目标组内、点入后
两个下拉可正常读写。

### 社区目录那两页是服务端渲染快照，状态不会自己更新

**教训**：2026-10-27 发 0.1.9 时，`review-branch` 点完 `Run preview scan` 会跳到插件详情页；页面上的
条目状态（`Pending` → `Completed`）**不会随扫描完成自动刷新**，反复 `observe` 只会一遍遍读到旧的
`Pending`，看上去像「扫描卡住」。而且 `Pending` 期间 `CSS lint` / `Behavior` 已经先出，
`Source code` / `Dependencies` 后到——缺项容易被当成失败。实测预览约 3 分钟、release 复审 1–2 分钟。

**对策**：每次判定前**先重新导航该页**再读，判据是条目的 group 文本
`Date : … Version／Ref : X Commit : <Pending|Completed|Failed>`，轮询间隔 ≥60 秒。该站点是 Next.js RSC，
没有可直取的 JSON 接口（页面只 hydrate 出导航栏时用 `fetch('/account/plugins/<id>')` + `DOMParser`
取载荷）。流程细节见 [.agents/skills/obsidian-plugin-release/SKILL.md](../.agents/skills/obsidian-plugin-release/SKILL.md)
第 3 / 6 节，这里只记「为什么会误判」。

**补充（2026-12-07，0.3.0）**：bsk 的 `navigate` 到**同一 URL 不会重新加载**，轮询会一直读到旧快照
`Pending`——必须带查询串强制刷新（`…clean-mermaid?t=$(date +%s)`）。同一页还并列着历史条目，判定前
把 group 的 `Ref` 与本次 SHA 对齐：那轮唯一一条 Error 属于旧的 Failed 预览 `e480a4c`，新条目没有
Error，只看「页面上有 Error」会把已通过的扫描误判成失败。

### 代码侧守卫的级别要和复审对齐：只报 Warning 的规则不能写成硬失败

**教训**：2026-12-07 发 0.3.0 时，`release.yml` 的 `document.createElement` 守卫（对齐
`obsidianmd/prefer-create-el`）写成命中即失败，dry-run 当场红；而社区复审对该规则只判 **Warning**，
且两处命中（`src/pele-runtime.ts`、`src/svg-utils.ts` 的测量容器）必须能在无 Obsidian 替身的纯 Chrome
harness 里跑，用不了 `createEl`。守卫比复审更严，等于给发版窗口凭空加一道死路。

**对策**：守卫只把**复审判 Error 的规则**做成硬失败；Warning 级规则用 `echo "::warning::…"` 打印命中，
不置失败标志。规则级别以最近一次预览/复审正文为准，别按规则名猜；降级处写注释说明日期与理由，
防止后人「顺手升回」。

### 插件详情页的介绍区读仓库默认分支 README，但有缓存

**教训**：`community.obsidian.md/plugins/<id>` 的介绍区不存快照，渲染的是仓库默认分支的 README——
改 README 推 main 即会同步，不需要发版或点重扫。但页面自身有缓存：2026-12-07 推完对比区改版后
立刻抓取（`WebFetch`）仍是旧的小标题与说明段，`raw.githubusercontent.com/<repo>/HEAD/README.md`
却已是新版。

**对策**：先对 raw HEAD 确认内容已推，再带 `?t=$(date +%s)` 重取页面核对。实测响应头为
`Cache-Control: private, no-cache`，旧内容来自服务端的数据缓存而非浏览器/CDN（Cloudflare 是
`DYNAMIC`），刷新窗口不可控——0.3.0 推完 7 分钟后仍读到旧版。不要为此发版或重复点
「Check for new releases」；向维护者汇报时区分「已同步到仓库」与「页面缓存已刷新」，后者晚些再核。

## 宿主 UI 与交互

### `aria-label` 就是 Obsidian 的悬浮提示数据源，与 `title` 并存必然双气泡

**教训**：2026-10-26 维护者截图：悬停卡片 `⋯`，同一处叠着两个提示气泡。根因是按钮**同时**写了
`aria-label` 与 `title`——Obsidian 按 `aria-label` 渲染自己的样式气泡，Chromium 又为 `title` 弹一个
原生提示。这个写法从 0.1.x 就存在（`createEl("button", { attr: { "aria-label": …, title: … } })`），
tsc、vitest、bot 复审全都看不见，只有真机悬停才现形。

同一处认知偏差还直接导致过一次文案失误：当轮为了让「双击图表也能展开」挂在 `⤢` 上，把它塞进了
`aria-label`，理由是「只给读屏软件读、鼠标悬停不会弹第二遍」——事实相反，`aria-label` 正是那个
可见气泡的内容，结果是长句与左侧教学标签重复。**`aria-label` 在本宿主里不是纯无障碍属性。**

**对策**：图标按钮的提示只走 `setTooltip(el, 文案)`（Obsidian 官方 API，内部写的就是 `aria-label`），
**不再写 `title`**；多态按钮（查看器的自适应开关）换文案也只改 `aria-label`。复核方式：真机悬停数气泡，
或 `grep -rnE 'attr: \{[^}]*title' src/*.ts` 应为空。护栏见 AGENTS.md「用户可见文案」那条之下，
验收清单见 CONTRIBUTING「图标按钮只出一个气泡」。

### 截图里「颜色不对」，先排除遮挡层再怀疑配色

**教训**：2026-11-01 维护者贴「阅读视图单击图表出现黑底透明预览」。我按像素量出节点填充 `#ECECFF`、
说明文字 `#333333`（都是浅色主题的值），而页面是深色，于是判成「浅色配色配了深色底、画布没铺上」，
并沿着主题/外观判定查了两轮。真凶是 Obsidian 内置的图片灯箱：`div.lightbox` + `bgOpacity = 0.9` +
`--lightbox-background: black`，90% 黑把 `#ECECFF` 压成 `#171719`，看起来就像另一套深色主题。

**对策**：量像素前先问一句「画面里有没有一层遮罩或浮层」。判据很直接 ——
① 同一张图里出现两个亮度档位（本案例 `#ECECFF` 与 `#171719` 并存）几乎必然是遮罩；
② 查 DOM 有没有 `.lightbox` / `.modal-bg` / `.modal`，或事件是不是被宿主接走了（本例是阅读视图对
`img,video` 的委托 click）；
③ 无法在真机取证时，用插件自己的渲染链路把同一份源码渲染出来做对照（`tests/browser/` 的验证页，
   或临时用 esbuild 打一个只 import `src/renderer.ts` 的最小入口），比继续在截图里猜配色快。
灯箱本身的结论已落 [docs/obsidian-internals.md](obsidian-internals.md)「阅读视图的图片灯箱」一节。

### 灯箱拦截只能挂在 `<img>` 上，否则会吃掉 mermaid 节点链接

**教训**：0.1.11 前我们把 `preventDefault` 挂在卡片画布上拦 Obsidian 的图片灯箱；`imageify: false`
时画布内是内联 SVG，mermaid 的 `click` 链接冒泡到画布被一并取消——而 `securityLevel: "loose"` 的理由里
还写着「保留链接」，行为与文档直接矛盾。

**对策**：拦截只登记在 `<img>` 自己身上（`imageify` 与 plain 两种形态），内联 SVG 不挂。验收时关掉
「图片化渲染」，用 `click A "https://…"` 的节点实测导航，放大拖拽后再点一次。

### 双击防误关要看「这一对按下」的最大位移

**教训**：查看器把「拖拽松手后的连点」误判成双击关窗。原实现每次 `pointerdown` 都把 `dragDistance`
清零，而 `dblclick` 在第二次按下之后才触发，读到的是 0 —— 阈值保护在它本该覆盖的场景里失效。

**对策**：第二次按下时先把上一次按下的位移存进 `previousPressDistance`，判定取两者最大值；双指缩放
开始时两者一起清零。不要为此写死双击间隔的毫秒数。

### 卡片重建会把 document 监听一层层叠上去

**教训**：工具条每次重建都 `registerDomEvent(document, "click", …)`，监听挂在块组件上、直到块卸载才
释放；反复换主题或改设置后，一次点击会跑 N 份「关菜单」。

**对策**：「点外面关闭」在 `onload()` 里只登记一次，重建时只换 `menuEl` 引用；菜单互斥开放在插件级
维护（`claimMenu` / `releaseMenu`），顺带解决两张卡片菜单同时开着的问题。

## 渲染刷新与并发边界

### 设置变更不会产生编辑器事件，实时预览必须显式重扫

**教训**：实时预览的重扫只挂在 `docChanged` / `viewportChanged`、`view.dom` 的 `MutationObserver` 与
`docViewUpdate` 上。设置面板改「启用 Clean Mermaid 渲染」三者都不命中：关闭时扫描会把卡片卸载并从
`plugin.blocks` 清空，重新开启后没有已登记块可刷，于是图停在官方样式，直到滚动才恢复。

**对策**：编辑器实例在构造时把重扫函数登记到插件（`registerLivePreviewRescan`），`destroy()` 注销；
`updateSettings()` 只在开关**真的变化**时统一通知。阅读视图仍走 `refreshAll()`，两条路分开。

### 刷新短路分支不能无条件重新适配

**教训**：`refresh()` 的「签名没变」分支曾无条件 `applyFit()`，而设置面板每个控件都会刷新全部卡片——
改 PNG 倍率、语言、工具条显隐都会把用户的手动缩放和拖拽位置清掉。语言因为在签名里还会走整卡重建，
重建后又 `applyFit()`，同样丢视角。

**对策**：把「几何签名」「适配输入」「纯界面/导出项」分开记录（ADR 0004）。短路分支只在适配输入变化时
重新适配；整卡重建时按旧尺寸恢复 `{zoom, tx, ty}`。新增设置项时先想清楚它属于哪一类。

### 形状门控的模块变量必须与 `render` 同处串行区

**教训**：`decisionShapeSetting` 在 `await mermaid.render()` 之前赋值，并发请求会互相覆盖：先发的请求
可能读到后发的形状，却以旧键入缓存，之后命中该键的图显示错误的菱形。

**对策**：渲染统一进 `createSerialQueue()`，赋值与 `render` 放同一段（ADR 0005）；缓存键在入队前算好。
别用「单次清缓存」或「跳过写入」糊过去——已经返回的错误 SVG 不会被纠正。

### 渲染失败要把观察器和节点引用一起交还

**教训**：`showError()` 曾只清空 `cardEl/canvasEl/mediaEl`，`ResizeObserver` 仍在观察已经脱离文档的
节点，缩放徽标引用也留着，直到块卸载才释放。

**对策**：失败分支里 `disconnect()`、置空观察器与徽标/菜单引用，并释放插件级的菜单占用。

## 改第三方打包内部（mermaid 形状表）

### 「自定义配置键能透传」是错觉，mermaid 只把已知键送到渲染期

**教训**：2026-10-12 给判断节点做紧凑菱形时，计划里写「mermaid 对 `themeVariables` 的未知键是透传的」——
读 `Theme.calculate` 源码确实看到 `Object.keys(overrides).forEach(k => this[k] = overrides[k])`，
于是认定可以拿它当门控载体。实测打脸：形状处理器里 `getConfig().themeVariables` 有 270 个键、
全是主题类键表里的，我们那个 `cmDecisionShape` 是 `undefined`；塞进 `flowchart` 段同样被剥掉。
**源码里「看起来会拷贝」的那一步之后还有 `getConfig()` 的 `assignWithDepth({}, currentConfig)` 重新生成**，
只读一个函数就下结论不够。

**对策**：要往 mermaid 内部递插件的意图，只用**已知配置键**当载体（本轮用 `theme`：非 plain 恒 `"base"`）。
判据不是读源码猜，而是在真正消费它的位置实测一条「同指令里的已知键读得到、自定义键读不到」的对照。
本轮对照实验就是 `tests/browser/render-entry.ts` 里那几个 `check` 项。

### 形状处理器能直接拿到本次渲染的 config，不必读弃用的 `mermaidAPI`

**教训**：2026-10-19 处理 0.1.7 复审的 `mermaidAPI is deprecated` Recommendation 时，先想的是按渲染
id 建映射或串行化渲染，把 `theme` 递进 `shapes.question`。实际 mermaid 调形状处理器时传了第三个参数
`renderOptions`：flowchart 的 `insertNode` 经 `createGraphWithElements` 拿到 `{ config, dir }`（Dagre 是
`{ config: siteConfig, dir }`，block 与 C4 也带 `config`），而 `config` 是本次渲染已合并 init 指令的
配置。`parse` 虽然也返回一个 `config`，但那是 frontmatter / 指令层的配置，且要再解析一遍；`render`
只返回 SVG。绕开已弃用的 `mermaidAPI` 不需要 side channel，直接读 `renderOptions?.config?.theme` 就够。

**对策**：改 mermaid 内部前先读形状处理器的签名和所有调用点，优先用 mermaid 已经传进来的上下文；
不要为消弃用警告去深引 `mermaid/dist/config.js`，那只是换成一个更脆的内部依赖。节点形状的
`renderOptions` 由 `insertNode` 统一传入（cluster 的 `insertCluster` 不传，但 cluster 不走 `question`），
缺失时保守关闭紧凑几何、退回原生。门控证据仍是 `tests/browser/render-entry.ts` 的 compact / plain /
native 三项；0.1.8 复审里这条 Recommendation 已经消失。

### 只包 `shapes.question` 对流程图完全无效——别名键要一起换

**教训**：补丁装上去、图照样渲染、菱形尺寸纹丝不动，没有任何报错。查下去是 flowchart 解析器把 `{}`
归到 `addVertex(..., "diamond")`，`diam / diamond / decision / question` 是同一个函数的四个别名键，
`insertNode` 查的是 `shapes.diamond`。

**对策**：按「与原函数是同一引用」遍历整表替换，别按名字点（`for (const k of Object.keys(shapes))
if (shapes[k] === shared) shapes[k] = wrap(shared)`）。更一般地：**给第三方打包内部打补丁，第一步不是写
实现，是写一条「补丁确实改变了输出」的断言**——本轮靠验证页量 polygon 尺寸，才在第一次跑就抓到没生效。

### 验证页量几何别取第一个 polygon，箭头标记就是三点 polygon

**教训**：`querySelector("polygon")` 拿到的是 `0,7 11.5,14 11.5,0` —— 箭头 marker，不是节点形状，
于是断言读出 `null`，看起来像「补丁没生效」，实际是取错了元素。

**对策**：用 mermaid `insertPolygonShape` 打的 `polygon.label-container` 类定位；写量取逻辑时先确认
拿到的点数与顶点序符合预期。

## README 对比图的捕获链路（mermaid 文案与栅格化）

### `mermaid.parse` 通过 ≠ 语义正确——三处标签约束只在渲染结果里现形

**教训**：2026-10-13 给对比图做中英双语时，ER 英文关系标签写成 `tagged with`：`mermaid.parse()`
**返回成功**，但渲染出的图右上角多出一个名为 `with` 的孤立方框——ER 的关系标签与实体名共用同一条
token 规则（`[A-Za-z_\u00C0-\uFFFF][A-Za-z0-9\-_\[\]().,\u00C0-\uFFFF*]*`，不含空白），
多写的那个词被静默当成新实体。同一轮还确认了另两处静默失效：状态图状态名含空格或连字符
（词法 `/^(?:[^:\n\s\-\{]+)/i`）会解析错位；时序图 `actor 用户 as U` 把 `as` 写反，会让消息里引用的
`U` 找不到声明、另立一条生命线（成图 4 条而非 3 条）。三处都不报错，只有看图才现形。

**对策**：改 flowchart / state / er / sequence 四种图的文案后，判据是**渲染出来的图**，不是
`mermaid.parse` 是否通过。逐条词法依据与约束清单写在
[tests/browser/capture-diagrams.ts](../tests/browser/capture-diagrams.ts) 文件头，改文案前先读它；
可复核方式即 `grep -n "只能" tests/browser/capture-diagrams.ts`。

### 两个捕获页各开一次即可；跨加载的字节抖动不是错误

**教训**：同一轮里 `compare-build-pipeline-zh-plugin.png` 被写入两次且字节数不同（81892 → 81895），
旧守卫据此直接判「结果不可复现」并中止整轮（原生的 8 张里只写了 5 张）。根因是**同一个页面被打开
了两次**，而不是图坏了：同一源码跨页面加载本就有极小差异（另一次为 91650 → 91634，肉眼无别；
SVG 字节数每轮都不同，应来自 SVG 里自动生成的 id）。而该守卫在「每页只开一次」的正常流程里
**永远不会触发**——它惩罚的是刷新，不是错误。

**对策**：守卫的职责是**收齐**——按 (slug, 语言) 集合比对，缺一张、多一张都失败；重复写入降级为
留一行警告日志并保留先写入的那份（`tests/browser/capture-server.mjs`）。重跑时两个页面各开一次即可，
刷新不会再废掉整轮。

### 首张图会赶在字体就绪前量尺寸

**教训**：同一源码下 flowchart-zh 的 PNG 前后为 81892 → 91650 字节、尺寸也不同——首屏渲染时字体
尚未落定，mermaid 拿到的是回退字体的度量。非首张图不受影响：同轮 `order-state-zh` 与
`blog-er-zh` 的 PNG 与上一次会话逐字节一致（61871 / 49656）。

**对策**：两个捕获入口在进入渲染循环前 `await document.fonts.ready`（见
`capture-plugin-entry.ts` / `capture-native-entry.ts`）。新增渲染入口或调整渲染顺序时保留这一句。

### `npm run shots` 打印「监听」不等于自己监听到了

**教训**：2026-12 改对比图时 8787 已被本机另一个服务占用（`curl /` 返回
`{"ok":true,"upstream":"https://api.anthropic.com"}`）。`npm run shots` 退出码 0、日志照常打印
「监听 http://localhost:8787」，两个捕获页却全部 404 —— 服务根本没起来，页面打不开，
而日志里没有任何失败迹象。

**对策**：起服务后先 `curl -s http://localhost:<port>/ | head` 核对**内容**是不是我们的页面清单，
不能只看进程是否活着或日志里有没有「监听」。端口被占用时换 `PORT=<空闲端口> npm run shots`，
并同步改驱动脚本里的地址（`capture-server.mjs:17` 读 `process.env.PORT`，默认 8787）。

### README 对比图的选材要靠量长宽比，不能凭观感

**教训**：2026-12 复盘三张对比图时，凭肉眼看只觉得「插件版偏窄偏高」，量出来才知道差多少：
同一张两子图示例插件侧长宽比 0.35、原生 0.63，360px 栏宽下缩略图高度差 447px —— 成了纯负分。
而换横向或换场景后差距可以降到 3–19px。**子图之间的纵向间距是 ELK 的劣势面**（比 Dagre 大），
**判断菱形才是插件唯一明显赢的地方**（原生强制正方形，一行短标签裹进大片空白；我们按文字量等比缩放）。

**对策**：换对比图前先批量量两侧 `viewBox` 长宽比，按「360 / aspect」换算同栏宽下的显示高度、
算差值再决定取舍；判据与实测数据写在
[tests/browser/capture-diagrams.ts](../tests/browser/capture-diagrams.ts) 文件头注释里。

## 测试与验证

### tests/browser 验证页：`test:harness` 给结论，`test:browser` 给观感

**教训**：验证页自己只把结果挂在 `window.__cmResults` / `__cmCacheResults` / `__cmPeleResults`，
没人打开页面就等于没验证 —— 早先 `npm run test:browser` 只是构建加起静态服务，得靠人或浏览器自动化去读。
现在 `npm run test:harness` 用无头 Chrome / Edge 把三页跑完并按退出码给结论，但它有一条命名约定：
**记录里出现 `error` 键就判失败**。Pele 页的明细字段起初叫 `error`（放的是错误类名），19 条全过却退出码 1。

**对策**：改 `src/renderer.ts` / `src/pele-*.ts` / `src/mermaid-runtime.ts` 或升级 mermaid 后跑
`npm run test:harness`。新写检查时：失败用 `pass: false` 或直接 `throw`（页面以 `failed` 收尾），明细里
不要用 `error` 作键名。要目检观感再用 `npm run test:browser` 开页面，`#out` 里留着可视化图例留作截图比对
（换 katex / Pele 版本前后靠它目检）。

### 接入宿主内置能力时，把它「成立的前提」也写成断言

**教训**：`pele` 布局依赖的宿主事实，最初只断言了「官方加载 `lib/pele.min.js`」和「脚本顶层有
`var pele`」，漏掉的恰是让后者成立的前提：宿主用普通 `<script>`（默认 `type="text/javascript"`）
而不是 `module` 加载它。换成模块加载，顶层 `var` 只留在模块作用域，`window.pele` 变成 `undefined`，
Pele 图整体静默回落、没有任何报错。同类的还有「官方用哪个函数给 Pele 输出消毒」「样式表里
`--pele-*` 的变量名」——出错时同样只是口径不一致或颜色悄悄不对，在验证页里永远是绿的。

**对策**：给宿主依赖补 `scripts/verify-takeover.mjs` 断言时，入口之外再写两类：入口能用的条件
（如加载方式），以及我们读的每一个名字（如 `PELE_HOST_VARIABLES`，它与 `peleTheme()` 由
`tests/pele-theme.test.ts` 锁成一致）。正则对着 asar 打印出的原文逐字符写，不凭印象：这次两次
假 FAIL 都是抄错 —— `.firstChild;s.id=` 记成了逗号、消毒对象 `r(n)` 记成了源码 `r(t)`。
验证：`npm run verify:takeover` 在目标 Obsidian 版本上全 PASS（2026-12-06，Obsidian 1.15.1，28 项）。

### 桌面验收前，先用 Obsidian CLI 只读核对宿主层事实

**教训**：浏览器验证页用的是提取出来的宿主脚本加替身（消毒是 DOMPurify、CSS 变量是自己写的），
证明不了真实 Obsidian 里全局在不在、变量有没有值，而这类缺口在验证页里不会报错。2026-12-06
接入 Pele 时，「`window.pele` 能直接 `render`」「`--pele-*` 在 `body` 上有值」「Pele 输出是纯 SVG」
是在维护者已开着的窗口里用一条只读求值查清的：没开新库窗口，没改笔记和设置。

**对策**：`obsidian eval code="…"`（安装目录下的 `Obsidian.com`，`obsidian help` 列全部命令）在
**最近聚焦的库**的渲染进程里执行 JS，可 `await`。四条边界：① 作用域里拿不到插件 API
（`loadMermaid` / `sanitizeHTMLToDom` 是 `ReferenceError`，`require('obsidian')` 找不到模块），
只能用真全局（`app`、`window.pele`、`getComputedStyle`）；② 默认目标可能不是要验收的库，指向
没开着的库会新开窗口抢焦点 —— 先用 `obsidian vault` 与窗口标题确认；③ Windows 上包装脚本经
cmd.exe 透传，代码只用单引号、不放双引号和 `%`，换行用 `String.fromCharCode(10)`，输出带 `=> `
前缀；④ 它只查宿主层，插件层行为（菜单、卡片）仍要在装了新构建的库里按 CONTRIBUTING 的验收清单
实测，并在报告里按「人工验收步骤可用自动化取证替代」明示偏差。`dev:errors` 与
`plugin:reload id=<id>` 可接成「重载 → 查错 → 核对」。

### 改 `globalThis` 前先看单测把替身挂在哪个对象上

**教训**：0.2.0 复审判 `src/i18n.ts` 用了 `globalThis.navigator`（规则要求用 `window` / `activeWindow`
才能兼容 popout 窗口）。把读取改成 `window.navigator` 后 `npm test` 仍 93 项全绿 —— 因为
`tests/i18n.test.ts` 替身的是 `globalThis.navigator`，而运行时代码已经不看它了。这时测试通过
**不代表行为还对**：`window.navigator` 在 node 下不存在，走不到替身，四条「回落到浏览器语言」的
用例会静默退化成「永远返回 en」。改完才发现，是因为核对了 diff 里两侧的对象。

**对策**：运行时读哪个对象，替身就挂在哪个对象上，两者必须同批改。node 环境没有 `window`，
`src/i18n.ts` 的写法是 `typeof window === "undefined" ? "" : window.navigator?.language` ——
新增任何浏览器 API 回落都照此兜底。复审偏好 `window` / `activeWindow` 而非 `globalThis`，
后者取的是主窗口，popout 里会拿错。

### 纯重构的等价性靠 worktree 双构建 + 归一化哈希，不靠肉眼

**教训**：把渲染层抽成接口这种「应该一行行为不变」的改动，`npm test` 只能证明纯模块没坏，
`test:browser` 只能证明渲染没抛错 —— 两者都不能证明产出一样。而 mermaid 的 SVG 里带
`cm-<seq>-<时间戳>` 的 render id（以及引用它的 marker / aria），直接比字符串永远是「不同」。

**对策**：`git worktree add <临时目录> HEAD` 建一份改前基线（`node_modules` 用符号链接借过去），
两侧各构建一个只调 `renderDiagram()` 的浏览器页，跑同一组用例，比对 `width`/`height` 与
**归一化后**的 sha256（归一化只抹 id、`url(#…)`、`href="#…"`、`aria-*by`）。
2026-10 阶段 0 用这套得到 12/14 逐字节相同；不一致的 2 个是 `classDiagram`，而**基线自己
连跑两次也不相同** —— 那是 mermaid 自身的非确定性。附带结论：`classDiagram` 不能进基于
SVG 哈希的断言。验证页是临时产物，比对完即删，不入库。

### 同一文件混行尾（CRLF/LF）会让 diff 假性变大

**教训**：`src/mermaid-runtime.ts` 在工作区是 CRLF（历史遗留），用脚本整段替换后写成 LF，
`git diff` 就把整文件当改写，看不清真实改动量。仓库 `core.autocrlf=input`，提交后会被转回 LF，
但工作区那份仍然脏。

**对策**：用 `grep -qU $'\r' <file>` 逐文件确认行尾再读 diff；发现混行尾先统一成 LF 再比对。

### 样式竞争规则从 asar 取证，不靠 devtools 盲猜

**教训**：摘 `!important` 前需要知道是谁压住了谁；devtools 人工翻查慢且结论不可复核。

**对策**：`node scripts/scan-asar.mjs "<选择器片段>"` 直接从 app.css 拿权威规则与特异性。
2026-10 结论留档（Obsidian 1.14.4，升级后需重跑）：阅读视图 `.markdown-rendered img`（0,1,1）、
实时预览 `.markdown-source-view.mod-cm6 img`（0,2,1）、Modal 无 img 规则——据此用 ≥(0,3,0) /
(0,2,0) 的自有选择器压制，`!important` 从 7 处降到 2 处（仅剩对抗官方内联输出的两处，styles.css
注释已标明）。

## 流程协作

### 人工验收步骤可用自动化取证替代，但必须明示偏差

**教训**：计划里「真机 devtools 确认」这类步骤，自动化会话做不到或代价极高；默默替换会让维护者
以为计划被原样执行了。

**对策**：替换时选更权威、可复核的手段（如上面的 asar 取证），并在完成报告的「与计划的偏差」一节
明说；真机部分整理成手动验收清单留给维护者。

### 部署边界：只有主要验收库是既定的，换库先问

**教训**：`.local/.env` 的次要验收库标着「未指定……换库前先问」——它不是可自行决定的选项。

**对策**：`npm run deploy -- My-Resume` 之外的任何库（包括临时想找个深色库验外观）先问维护者。

### `.env` 键名避开系统预留环境变量，写完用 `node --env-file` 冒烟验证

**教训**：2026-10-11 把 `.local/env.md` 迁移成 `.local/.env` 时，`OS` 键撞上 Windows 系统预留变量
`OS=Windows_NT`：`node --env-file` 对进程里已存在的变量**不覆盖**（官方语义：环境优先于文件），
读到的会是系统值而非文件值，且全程无报错。这类冲突静默发生，人眼扫键名不可靠。

**对策**：键名用具体前缀名词（`HOST_OS` 而非 `OS`），避开 `OS` / `PATH` / `USER` 等系统预留名；
交付前用 `node --env-file=<文件> -e "…"` 逐键断言非空（Node ≥ 20.6）——本次靠这一步当场抓到
`OS` 被吞。

### 用户手改 Markdown 常被编辑器整份重排，先备份再按 HEAD 重建

**教训**：用户手改 `README.zh-CN.md` 后，保存触发的格式化把整份文件重排：语言徽章的可点击链接被拆、
四反引号嵌套围栏被改成三反引号（内层 mermaid 围栏提前闭合）、表格里的 `\|` 转义被删（单元格拆列）、
列表续行缩进与文末换行也丢了。把差异直接当成「内容改动」提交，会把原文格式一起毁掉。

**对策**：先把用户版本备份到 `.agents/plan/`，`git checkout -- <file>` 回到 HEAD，只把内容改动重新
应用进去；然后核对徽章链接、围栏层数、表格转义与文末换行四项。

### 「发布完成」以目录条目回到 `Completed` 为准

**教训**：0.1.11 发布后点了「Check for new releases」，条目先 `Pending`（正文带 "These results are
incomplete"）约 4 分钟才转 `Completed`；只看到「Checking for releases…」或 `Pending` 就收工，
等于没确认社区目录已经重扫。

**对策**：按 `obsidian-plugin-release` 第 6 节轮询到 `Completed` 再结束；期间只保留一条已知 Warning
（main.js > 5 MB）。`Failed` 会让插件在市场搜不到，必须继续处理。

### 共用标签下的浏览器自动化要先 `cooperate sync`

**教训**：用 bsk 在用户已登录的 Chrome 里操作社区站点时，直接 `fill` / `click` 会报
`shared page control or observation changed`：严格策略下每个动作都要带上一次 `cooperate sync` 返回的
`--context` 与**顶层** `observation_id`，而且每次动作前都要重新 sync；第一次 sync 时 refs 可能整体换号。

**对策**：先 `cooperate sync --json` 取 `context_id` + `observation_id`，再执行单个动作；连续动作之间
重新 sync、重新 `observe` 取 refs。不要在同一份 observation 上连发多个动作。

## 既有结论索引（引用，不在这里重复维护）

- 动渲染接管路径、`docViewUpdate` 时序、`look: "classic"`、判断节点恒为正方形的 `question` 算法、
  形状表别名键、`getBBox()` 不含自身 transform 等逆向结论 →
  [docs/obsidian-internals.md](obsidian-internals.md)
- 壳版本 ≠ 实际运行版本、asar 一律以 Roaming 加载的那份为准 →
  AGENTS.md「动手前必知的事实」与 `.local/.env`（`scripts/obsidian-asar.mjs` 已做防呆校验）
- main.js ~5.1 MiB 的取舍与全部复审「不修」理由 → `TODO.md` 第 1 条
- mermaid 版本锁定与升级验证清单、i18n 文案、`cm-` 命名空间 → AGENTS.md 护栏
- 术语口径（卡片 / 代码块 / 画布 / 展开查看 / plain 块 / 教学提示，含「不要用哪个词」）→
  [GLOSSARY.md](../GLOSSARY.md)
- 双击手势归属、教学提示为何不进设置 → [docs/adr/](adr/)
- 设置刷新如何保留手动视角、渲染为何串行化 → ADR 0004 / 0005
- `pele` 布局的宿主依赖（入口、加载方式、消毒口径、`--pele-*` 变量）与宿主自带 MathJax 的局限 →
  [docs/obsidian-internals.md](obsidian-internals.md)「宿主内置的 Pele」；取舍 → ADR 0006
- 对比图文案的 mermaid 文法三条约束（状态名 / ER 关系标签 / 时序图 `as`）、逐条词法依据，
  以及对比图的选材口径（长宽比量测判据）→ `tests/browser/capture-diagrams.ts` 文件头注释
