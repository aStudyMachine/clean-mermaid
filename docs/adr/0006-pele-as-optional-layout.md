# Pele 作为可选布局：用宿主内置，不整体换渲染器

Obsidian 1.15 起官方改用 Pele 渲染 Mermaid。Pele 不是排布算法，而是另一套解析、布局与绘制 —— 给它传
`layout: elk` / `dagre`，输出逐字节不变；`themeVariables`、判断节点几何、`$$` 公式也都不认。实验分支
`feature/261112-2224-Pele迁移` 验证过「整体替换」这条路：可行，但要重做主题体系、丢掉 ELK / Dagre，
并且从未在 Obsidian 桌面端验收。

现在把 `pele` 加成布局的第三个可选值：选它的图交给**宿主内置的 Pele**（`await loadMermaid()` 之后读全局
`pele`）排布和绘制，其余图继续走自带的 mermaid。`pele` 这个值会进设置存档和笔记里的 `%% cm:layout %%`，
是对外契约，所以按布局值来定，而不是做一个临时开关。Pele 只用它自带的排布：没有为了「Pele + ELK」
把 npm 版 Pele 打进包、在构建期改写它的内部文件 —— 那条路 Pele 一升级就失效。

没有选「另开一个渲染引擎维度」，因为单图菜单、默认布局、`cm:layout` 三处入口本来共用同一个值，拆成
两层会多出一组无意义的组合（宿主 Pele 并没有 ELK / Dagre）。没有选「自带 Pele」，因为那样同一张图在
本插件里会和 Obsidian 自己画的样子越走越远，而宿主那份零体积、随应用更新。`$$` 公式同理不在 Pele 下
支持：能进图片的只有纯 SVG，KaTeX 出不了；宿主自带的 MathJax 出的是 CHTML 加 `<foreignObject>`，
靠文档样式表排版，同样进不了图片。剩下的出路是再打包约 1.8 MB 带 SVG 输出的 MathJax，为一个少数
场景不值。

## Consequences

- 最低版本仍是 1.14.4。没有 Pele 的宿主上「Pele」置灰，已存的 `pele` 选择按默认布局画并提示一次。
- Pele 图随 Obsidian 升级而变：应用更新带来新的 Pele 时，同一插件版本画出的图会跟着变。
- 主题在 Pele 下是近似映射（`themeVariables` → `--pele-*`），不保证与 mermaid 下逐像素一致；
  「判断节点形状」对 Pele 图不生效，`<i>`、`<font color>` 会被 Pele 剥掉。
- **`pele` 这个值必须在到达 mermaid 之前被分走**：mermaid 12 对未注册的布局名只告警然后回落 dagre，
  而插件把日志级别压到了 `fatal`，漏过去就是「选了 Pele 却静默拿到 Dagre」。
- 整体替换路线搁置，调研与实测数据仍见 `docs/pele-migration.md`；实验分支保留不合并，只按需搬零件。
  这与那份调研第 0 节「建议不做双引擎」不矛盾：那次评估以减体积为目标，双引擎买不到收益；
  这里的目标是让用户按图选 Pele 而其余一切不动，体积本来就不是目标。
