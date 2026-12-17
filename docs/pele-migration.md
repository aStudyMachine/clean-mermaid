# Pele 迁移调研与实测数据

状态（2026-12-06 更新）：**整体替换搁置**。本文的调研与实测数据保留作为证据链；
「把内置 mermaid 整体换成 Pele」的方案没有动工，也没有排期。

已经落地的是另一条更小的路线：**`pele` 作为第三个布局值**，选它的图交给 Obsidian 1.15+ 内置的 Pele
（宿主全局，不自带），其余图继续走自带的 mermaid，自 0.3.0 起发布。取舍与后果见
[adr/0006-pele-as-optional-layout.md](adr/0006-pele-as-optional-layout.md)，宿主侧事实见
[obsidian-internals.md](obsidian-internals.md)。实验分支 `feature/261112-2224-Pele迁移`
（整体替换，外加让 Pele 借 ELK / Dagre 排布，共两个提交）保留作参考，不合并。

下文第 0 节「建议不做双引擎」评估的是**以减体积为目标**的折中，按图可选 Pele 不以减体积为目标，
不受那条结论约束；文中「未动工」「作为 0.2.0 主线」等说法是调研当时（2026-10-23）的状态。
所有数字均为当时本机实测，复核命令见附录 A。

> 版本注记（2026-12-18）：插件自带 mermaid 已在 0.4.0 升至 13.0.0。本文的数据、结论与
> 「mermaid 12」表述均为调研当时（仍自带 12.1.0）的历史留档；现行 mermaid 13 配置语义见
> [obsidian-internals.md](obsidian-internals.md#mermaid-13-的配置语义)。

---

## 0. 结论摘要

- **技术上可行，且收益明确**：`main.js` 5.11 MiB → 约 1.1 MiB（只留本插件自身代码 + pele），
  单图渲染 45 ms → 0.35 ms，同时消掉三条长期痛点（5 MiB 复审 Warning、mermaid chunk 哈希的构建期
  硬依赖、实时预览同帧补偿的抖动隐患）。
- **但它不是「换一个依赖」，是换渲染层 + 重做主题体系**。主题从「Mermaid `themeVariables`」变成
  「11 个 `--pele-*` CSS 变量」，布局引擎、判断节点几何补丁、flowchart 配置项全部失去着力点。
- **有一条决定性外部事实**：Obsidian **1.15.0（2026-10-22，catalyst 早期访问）已把官方 mermaid 换成
  Pele**。本机 `obsidian-1.14.5.asar` 里已经躺着 `lib/pele.min.js`（Pele **1.8.0**，699,670 B），
  1.14.4 里没有。也就是说官方正在分批落地，1.15 正式版发布后「自带 mermaid 12」这件事本身会从
  卖点变成负担（更慢、观感更旧、多 5 MB）。
- **建议不做的折中**：双引擎（默认 Pele + `%% cm:engine=mermaid %%` 回退）。代价是 5.11 MiB 仍在包里，
  5 MiB 复审 Warning 不会消失，只买到一半收益。

## 1. 调研范围与一手来源

- 仓库源码：`obsidianmd/pele` main 分支（`src/` 全量目录树、`package.json`、`AGENTS.md`、`LICENSE`）。
- 官方文档：`pele.run` 的 `api` / `compatibility` / `theming` 四篇（对应 `website/src/content/docs/`）。
- npm 产物：`pele@1.9.0` 实装到临时目录后直接 `import` 跑断言与基准。
- Obsidian 官方 changelog：`obsidian.md/changelog/2026-10-22-desktop-v1.15.0/`。
- 本机 asar：`%APPDATA%\obsidian\obsidian-1.14.4.asar` / `obsidian-1.14.5.asar`（用本仓库
  `scripts/scan-asar.mjs` 扫，遵守 AGENTS.md 里「本机运行版本 ≠ 安装目录版本」的口径）。
- 真实语料：从主库 `My-Resume/agent-output` 抽出 66 个 mermaid 代码块做批量渲染回归。

## 2. Pele 是什么

- `obsidianmd/pele`，作者 kepano（Obsidian CEO），**MIT**，调研时 1.9.0，约 3000 星。
- 读 **Mermaid 12.1.0 语法**（调研时插件自带的版本），但**自己实现解析器 + 布局引擎 + 渲染器**，
  不复用 mermaid 的任何代码路径；`tests/compat/` 里移植了 mermaid 的 parser specs 做差分模糊测试。
- 输出 SVG 字符串，**同步**返回，**零运行时依赖**，无 DOM 依赖（Node 里可直接跑）。
- 用 CSS 自定义属性着色，主题切换不需要重渲染。
- 支持的图种：Mermaid 12.1.0 内置的全部（flowchart / sequence / class / state / er / gantt / gitGraph /
  pie / mindmap / kanban / timeline / journey / quadrant / xychart / requirement / sankey / architecture /
  C4 / block / railroad / treeview / cynefin / wardley / eventmodeling / usecase / venn / ishikawa /
  packet / radar / treemap / info …）。**不支持** ZenUML 与第三方 mermaid 插件。

### 2.1 决定性外部事实：Obsidian 1.15 已内置 Pele

1.15.0 Desktop changelog 原文要点：Mermaid 图与图表改用 Pele 渲染（兼容 Mermaid 12.1.0 语法）；
更快并使用主题的颜色与字体；响应笔记宽度、缩小后可缩放平移；**因为 Pele 不能执行代码，图表不再先询问**，
`Show Mermaid diagrams in notes` 设置被移除。

本机 asar 交叉验证：

| asar | `lib/pele.min.js` | Pele 版本 | `lib/mermaid.min.js` |
| --- | --- | --- | --- |
| `obsidian-1.14.4.asar` | 不存在 | — | 存在（mermaid 11.13.0） |
| `obsidian-1.14.5.asar` | **699,670 B** | **1.8.0**（bundle banner 自带版本号） | 仍存在 |

即官方 Pele 代码已随 1.14.5 分发但尚未启用。

## 3. 实测数据

### 3.1 体积

| 产物 | 原始 | gzip |
| --- | --- | --- |
| 调研时 `main.js`（v0.1.8） | 5,367,227 B ≈ 5.11 MiB | 1,531,439 B |
| └ 其中 mermaid 12.1.0 单独打包 | 5,312,542 B | 1,514,237 B |
| pele 全量（32 个图种，CJS minified） | 718,731 B | 267,673 B |
| pele 仅 flowchart（`pele/core` + `pele/diagrams/flowchart`） | 133,926 B | 52,185 B |

→ 全量换 Pele 后插件产物预计落在 **0.9–1.2 MiB** 区间；这也是复审里 `main.js > 5 MiB` 那条 Warning
会消失的原因。

### 3.2 速度（headless Chrome，同一份源码，20 次平均，含 warmup）

| 场景 | mermaid 12.1.0 | pele 1.9.0 | 倍数 |
| --- | --- | --- | --- |
| 小图（6 节点含判断/分支/数据库/通知） | 44.95 ms | **0.35 ms** | ≈ 128× |
| 60 节点链式图 | 114.1 ms | **1.5 ms** | ≈ 76× |
| 同一小图的 SVG 输出 | 59,319 B | **3,704 B** | ≈ 1/16 |

### 3.3 语法覆盖（真实语料回归）

主库 66 个 mermaid 块：flowchart 36 / state 16 / sequence 13 / er 1 → **66 成功、0 失败**。
覆盖到 `subgraph`（含内部 `direction`）、`<br/>`（4 处）、判断节点 `{}`（24 处）、
边标签 `-->|x|`（18 处）、状态 `[*]`（15 处）、时序 `alt/loop/opt/par`（8 处）、时序 `Note`（5 处）。

补充探针（单条语法，全部通过）：`classDef` / `style` / `linkStyle` / `accTitle` / `accDescr` /
frontmatter `title` / `config:` / markdown 字符串标签 `` "`**bold**`" `` / `<font color>` / 图标
`@{ icon: "fa:fa-car" }` / `flowchart-elk` 关键字 / class / state / er / timeline / gitGraph / kanban /
journey / xychart / mindmap / pie / gantt。

### 3.4 输出安全性

| 检查 | Pele 输出 |
| --- | --- |
| `<style>` 内嵌样式表 | 无 |
| `<script>` | 无 |
| `<foreignObject>`（HTML label 载体） | 无 |
| 外部 `href` | 无（链接只出现在 `links[]` 元信息里） |
| 是否自包含可进 `<img src="data:...">` | **是**（实测栅格化取色正确） |

Pele 自带 `limit`（源码 50,000 字符）、`outputLimit`（SVG 4,000,000 字符）、`maxEdges`（5,000）
三道限制，并过滤 link/style 白名单。对本插件「图片化预览」是净收益：mermaid 的 `htmlLabels: true`
会产出 `foreignObject`，转 data URL 后在部分环境不稳定。

## 4. 能力对照：本插件现状 vs Pele

### 4.1 能直接对应的

| 能力 | 现在 | Pele 对应 |
| --- | --- | --- |
| 同步取 SVG 字符串 | `await mermaid.render(id, code)` | `render(source)` **同步** |
| 尺寸 | 从 SVG `viewBox` 解析 | `RenderResult.width/height` 直接给 |
| 错误信息 | mermaid 抛 Error（位置信息弱） | `PeleError`：`code` / `line` / `column` / `snippet` |
| 图类型识别 | — | `detectType()` / `supports()` / `mermaidType` |
| 确定性（可缓存） | 是 | 是（实测同输入同输出） |
| 无全局主题状态串味 | 需要小心（全局 `initialize` 一次） | 是（实测同进程内多次 `render` 互不影响） |

`PeleError.code` 有四个值：`unsupported-diagram` / `syntax` / `semantic` / `limit`，可直接用来把
「语法错误」与「超出限制」分成两种错误卡片文案。

### 4.2 会失去的（破坏性）

| 能力 | 现状实现 | Pele 下的结果 |
| --- | --- | --- |
| **ELK 布局**（默认卖点） | `init.layout = "elk"` | **不存在**。`layout:"elk"` 与 `"dagre"` 输出逐字节相同；Pele 只有自家分层布局 |
| ELK 合并连线 / 节点排布策略 | `elkMergeEdges` / `elkNodePlacement` | 无对应开关 |
| **主题 = Mermaid `themeVariables`** | 4 套内置主题、42 个唯一键、126 条键值 | **完全不生效**。实测 `primaryColor:"#ff0000"` 输出与不写一模一样 |
| 自定义主题（用户填 themeVariables JSON） | 设置面板 JSON 编辑器 + 校验 | 需改为填 `--pele-*` 变量，是**不兼容的格式变更** |
| **判断节点扁菱形补丁** | `decision-shape.ts` + 形状表包装 | 补丁整体作废。Pele 自带菱形**固定宽高比 1.6** |
| flowchart 细粒度配置 | `nodeSpacing` / `wrappingWidth` / `minNodeWidth` / `look` | 只有 `rankSpacing` 生效，其余无效（`look` 无效反而无害，Pele 无 neo 观感） |
| `%% cm:layout=elk\|dagre %%` 指令 | 有 | 无意义，需降级为「已忽略」或移除 |
| 数学公式 | katex 由 mermaid 内部调用 | **需自己接**：不传 `math` resolver 就直接显示 TeX 源码 |
| HTML 标签（`<b>` 部分可用、`<br/>` 可用、`<font color>` 被剥） | `htmlLabels: true` 完整 HTML | 仅 SVG `<text>` + 有限标记；任意 HTML label 不支持 |
| `click` 链接 | SVG 内嵌 `<a>` | 只返回 `links[]`，需自己绑事件（本插件默认 `<img>` 展示，本来就不支持点击，**无回归**） |

判断节点菱形的具体差异（同一标签文字量下）：

| 标签文字框 | Pele（固定 1.6） | 本插件 compact 方案 |
| --- | --- | --- |
| 70×20 | 131×82（1.60） | 113×53（2.14） |
| 140×20 | 201×126（1.60） | 215×58（3.73） |
| 280×40 | 373×233（1.60） | 470×118（4.00） |

Pele 比 mermaid 原生正方形好得多，但比我们调过的扁菱形更「胖」，长标签会明显变高。想保留现观感
就得在 SVG 字符串上再后处理 `polygon points`（Pele 菱形为 `<polygon points="0,-h/2 w/2,0 0,h/2 -w/2,0">`），
等于重写 `decision-shape.ts` 且要自己同步布局尺寸（布局已按原尺寸排好，改形状会与相邻节点错位）。

### 4.3 主题变量

Pele 暴露的着色入口（`theming` 文档 + 实测根元素内联变量）：

- 主变量：`--pele-bg` / `--pele-fg` / `--pele-muted` / `--pele-line` / `--pele-surface` /
  `--pele-surface-alt` / `--pele-border` / `--pele-accent` / `--pele-critical` / `--pele-error` /
  `--pele-radius`。
- 字体与字重：`--pele-font` / `--pele-font-mono` / `--pele-title-weight` / `--pele-heading-weight` /
  `--pele-bold-weight`。
- 图表色板：`--pele-series-1` … `--pele-series-8`。
- 另有 `RenderOptions.fontSize`（实测生效：14→192×61、16→200×64、20→216×70）。

实测扫描各图种输出 SVG 的 `var(--…)`：sequence / state / er / gantt 只用主变量 + 字体，
**没有专属配色位**；pie / gitGraph 等图表额外用 `--pele-series-1..8`。`actorBkg` / `signalColor` /
`noteBkgColor` / `labelBoxBkgColor` / `activationBkgColor` 等 20 余个 mermaid 专属键没有落点，
只能合并进 surface 系列。

现行主题映射（近似映射，含各变量取值来源与限制）以 `src/pele-theme.ts` 为准；设计口径见 ADR 0006。

## 5. 若重启整体替换：关键实现约束

以下是调研阶段实测确认、复用价值最高的部分。当前渲染层已抽成接口（`src/render-engine.ts` 契约、
`src/renderer.ts` 组合根、`src/svg-utils.ts` 通用处理），换引擎主要改实现文件，但仍需注意：

- **`responsive: false`、不传 `maxWidth`**：本插件自己算 `computeFit` 缩放；Pele 的响应式会按容器宽度
  重排布局（<640px 自动把 `LR` 转竖向），两套适配叠加会互相打架。
- **每张图传唯一 `idPrefix`**：默认前缀 `pele` 会让一页多图撞 ID（sankey 渐变、`accTitle` 的
  `aria-labelledby` 都依赖它）。
- **变量注入**：在根 `<svg>` 已有 `style` 属性最前面插入 `--pele-*:…;`。根样式自带
  `font-family:var(--pele-font,sans-serif)`，变量必须真的设上，否则字体回退。
- **字体「量的」与「画的」必须同源**：`render()` 用 `fontFamily` 选项测量，绘制读 `var(--pele-font)`；
  不一致会让标签溢出节点。带引号的字体名还会被 XML 转义（`"Segoe UI"` → `&quot;Segoe UI&quot;`），
  注入前需核对写法。
- **数学公式**：不传 `math` resolver 时 `$$…$$` 显示 TeX 源码；`katex` 的 `output: 'mathml'` 会走
  `foreignObject`（进 `<img>` 失效），只能走 SVG 输出，代价是 katex 重新进包（约 300 KB 级）。
- **版本锁定**：Pele 1.x 期间 API 可能变动，需锁定精确版本（如 `"pele": "1.9.0"`），不做 `^` 浮动。
- **连带影响**：`decision-shape.ts` 与 `mermaid-shapes.d.ts` 失去对象；`themes.ts` 与自定义主题格式
  需重做；`THIRD-PARTY-LICENSES.md` 简化为单包 MIT；`obsidian-internals.md` 的 mermaid 时代结论需标注；
  README 素材脚本（从 asar 取 mermaid 11.13.0 生成对比图）前提失效需重新设计。
- **测试口径**：主库语料批量回归（66 块）+ 主题 × 图种验证页目检；`classDiagram` 自身有非确定性，
  不能进基于 SVG 哈希的断言。

## 6. 决策与现状

整体替换搁置的原因与现行方案见 ADR 0006：宿主 1.15 起已自带 Pele；把 `pele` 作为可选布局委托宿主
内置，能以零包体增量拿到新渲染器的观感与速度，同时保留自带 mermaid 12 对 1.14.x 的兼容与 ELK / Dagre /
判断节点形状 / `$$` 公式等既有能力；主题在 Pele 下做近似映射（`themeVariables` → `--pele-*`）。
`pele` 必须在到达 mermaid 之前被分走，否则 mermaid 会静默回落到 Dagre。若未来重启整体替换，应先重测
本文第 3 节数据（Pele 版本、宿主内置版本、语法覆盖与安全输出），再按第 5 节约束立项。

## 附录 A：复核命令

体积：

```sh
gzip -c main.js | wc -c
# pele 全量 / 仅 flowchart（在装了 pele 的临时目录里）
npx esbuild entry-all.ts --bundle --format=cjs --minify --target=es2018 --platform=browser --outfile=pele-all.js
npx esbuild entry-core.ts --bundle --format=cjs --minify --target=es2018 --platform=browser --outfile=pele-fc.js
```

行为探针（Node 里直接跑，Pele 无 DOM 依赖）：

```js
import { render } from 'pele';
render('flowchart LR\n A-->B');                              // 基本
render('%%{init:{"themeVariables":{"primaryColor":"#f00"}}}%%\nflowchart LR\n A-->B');  // 主题变量不生效
render('%%{init:{"layout":"elk"}}%%\nflowchart LR\n A-->B');  // 与 dagre 逐字节相同
render('flowchart LR\n X{判断}', { fontSize: 20 });           // 菱形 1.6、fontSize 生效
```

语料回归：从 vault 抽出全部 ```` ```mermaid ```` 块，逐块 `render()` 并统计失败。

本机 asar 交叉验证：

```sh
node scripts/scan-asar.mjs "$APPDATA/obsidian/obsidian-1.14.5.asar" "pele.min.js" "mermaid.min.js"
```

官方 changelog（1.15 的 Pele 声明）：`https://obsidian.md/changelog/2026-10-22-desktop-v1.15.0/`

## 附录 B：本文未重复的既有结论

- mermaid 12 配置语义（`look` / `minNodeWidth` / `wrappingWidth` / `themeVariables` 白名单）、
  形状表逆向结论、`getBBox()` 约定：见 [obsidian-internals.md](obsidian-internals.md)。
- 接管时机（`docViewUpdate`）、信任门、官方输出隐藏策略、宿主内置 Pele 的入口与限制：
  见 [obsidian-internals.md](obsidian-internals.md)。
- 复审 / 发版流程与硬门禁：见 [AGENTS.md](../AGENTS.md) 与
  [.agents/skills/obsidian-plugin-release/SKILL.md](../.agents/skills/obsidian-plugin-release/SKILL.md)。
- `pele` 布局的取舍与后果：见 [adr/0006-pele-as-optional-layout.md](adr/0006-pele-as-optional-layout.md)。
