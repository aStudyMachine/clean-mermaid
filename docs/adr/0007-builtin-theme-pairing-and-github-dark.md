# 内置主题成对提供：GitHub Dark 沿用 GitHub Light 色系

Neutral 与 GitHub 两套内置主题原本只有浅色版。补上深色版时定了两条规则：

- **GitHub Dark 沿用 GitHub Light 的紫 / 黄配色体系**，而不是 GitHub 官方 Primer Dark 色板。
  内置主题按「同一观感的浅色 / 深色外观版本」成对提供，切换明暗时颜色关系保持可预期；
  换成官方色板会让两种外观的视觉语言完全脱节，也会和 Clean / Neutral 的成对命名规律不一致。
- **默认按系列自动配对，关闭跟随后才展开独立设置**。设置页默认只让用户选择一个内置主题系列
  （Clean / Neutral / GitHub），并默认开启「跟随 Obsidian 明暗」——浅色外观用该系列的浅色版，
  深色外观用对应的深色版。关闭开关后才展开浅色模式主题、深色模式主题两个下拉框，可任选内置
  或自定义主题分别指定；不再保留单独的「固定主题」项（需要固定外观时把两个槽位选成同一个主题）。

## Consequences

- GitHub Dark 的色值与 GitHub 官方深色界面无关，只是 GitHub Light 色系的深色化；新增主题配色时
  以成对的方式维护（Neutral Dark、GitHub Dark 均以对应浅色版为基准）。
- Neutral 显示名改为 Neutral Light，主题 id 仍为 `neutral`，已有设置和 `%% cm:theme=neutral %%`
  不受影响。
- 内置主题顺序按 Clean Light、Clean Dark、Neutral Light、Neutral Dark、GitHub Light、GitHub Dark
  排列；新增内置主题时保持相邻成对。
- 旧版关闭「跟随 Obsidian 明暗」时的 `fixedThemeId` 迁移为浅色、深色槽位都填同一个主题；
  旧版开启跟随但浅 / 深槽位并非某个内置系列的成对组合（含自定义主题）时，自动转为手动模式并
  保留原选择。
