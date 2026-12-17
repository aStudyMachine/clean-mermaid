# TODO

滚动删除：完成一项即删一行，不留历史。

1. [ ] **复审长期「不修」项**（0.3.0 复审 Completed、无 Error，Build verification、两项产物签名和
   依赖检查均通过；理由只记在这里，别写进 `CHANGELOG.md` 或 Release 说明）：
   - `styles.css` 仅剩 2 处 `!important`（`.cm-core-hidden` 与 live-guard 守卫规则）：对抗官方异步追加、
     可能带内联样式的输出，摘掉会官方图与卡片同显；
   - 剪贴板访问：就是「复制为 PNG / SVG」功能本身。
   - （原 `main.js` 5,549,794 字节超过 Obsidian Sync Standard 单文件上限一项，随 Mermaid 13 升级降到
     4,470,918 字节，已低于 5 MiB 上限，移除。）
2. [ ] `package-lock.json` 的 `resolved` 多数条目仍指向 `registry.npmmirror.com`（升级 Mermaid 13
   时 npm 按本机 registry 只用官方源拉了新条目），发布链路仍依赖这个第三方镜像的可用性。等某次装包
   自然重生成 lock 时统一换回官方源，不要为它单独刷一次大 diff。
3. [ ] 可选：issue 模板配 `config.yml`；设置面板增加更多语言（界面文案已全部走 `plugin.t`）。
4. [ ] **Pele**：按图可选的 `pele` 布局已实现（取舍见
   [docs/adr/0006-pele-as-optional-layout.md](docs/adr/0006-pele-as-optional-layout.md)）；整体替换路线搁置，
   调研数据留在 [docs/pele-migration.md](docs/pele-migration.md)。待办：
   - Obsidian 1.14.x 上「Pele 置灰、回落、一次性提示」这条路径没有真机可测，只有单测与验证页模拟覆盖；
   - 真有用户需要时，再评估 Pele 下排公式：宿主自带的 MathJax 只有 CHTML 输出、进不了 `<img>`
     （见 `docs/obsidian-internals.md`），可走的只有自带带 SVG 输出的 MathJax（实测压缩后约 +1.8 MB）。
5. [ ] **渲染层性能（审查结论，未实施）**：实时预览每帧全量 `querySelectorAll` 并逐个查信任、拖拽
   `pointermove` 里先写样式后读尺寸造成同步 reflow、同一 SVG 在卡片/查看器/导出处重复
   `encodeURIComponent`、同一源码的并发渲染未合并。改前先测量（DevTools Performance），不按猜测定稿；
   卡片与查看器两份缩放/平移实现也留到这一步一起收。
