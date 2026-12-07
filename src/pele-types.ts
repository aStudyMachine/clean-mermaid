/**
 * 宿主 Pele 的最小契约 —— 只声明本插件实际用到的部分。
 *
 * Pele 随 Obsidian 1.15 起内置，`await loadMermaid()` 之后以全局 `pele` 暴露；它不在 `obsidian` 的
 * 类型声明里，所以在这里补 `Window.pele`。按 Obsidian 1.15.1 内置的 Pele 1.13.0 核对。
 */

export interface PeleRenderOptions {
	/** 每张图唯一。默认前缀在同一页多图时会撞 id。 */
	idPrefix: string;
	/** 本插件自己算缩放；Pele 的响应式重排（窄容器下改成竖向）会和它打架。 */
	responsive: boolean;
	autoDirection: boolean;
	/** 量的字体必须和画的字体一致，否则标签会溢出节点。 */
	fontFamily: string;
	fontFamilyMono: string;
	fontSize: number;
}

export interface PeleRuntime {
	/** 同步返回 SVG 字符串；解析失败抛 `PeleError`（带 `code` / `line` / `column`）。 */
	render(source: string, options: PeleRenderOptions): { svg: string; width: number; height: number };
	/** 清掉内部缓存的文字宽度。字体或外观变了必须调，否则标签仍按旧字体量尺寸。 */
	forgetTextWidths(): void;
}

declare global {
	interface Window {
		pele?: PeleRuntime;
	}
}
