/**
 * 布局的唯一事实源：合法取值，以及「这张图最终按哪个布局画」的解析规则。
 *
 * 纯逻辑、无运行时依赖，单测直接导入；指令解析、设置、卡片都从这里取值。
 * `pele` 是 Obsidian 1.15 起内置的渲染器，作为第三个可选值 —— 取舍见
 * docs/adr/0006-pele-as-optional-layout.md。
 */

export const LAYOUTS = ["elk", "dagre", "pele"] as const;

export type LayoutEngine = (typeof LAYOUTS)[number];

/** 内置默认值：设置缺键时用它，`pele` 在当前宿主用不了时也回落到它。 */
export const DEFAULT_LAYOUT: LayoutEngine = "elk";

export function isLayoutEngine(value: unknown): value is LayoutEngine {
	return (LAYOUTS as readonly unknown[]).includes(value);
}

/**
 * 宿主 Pele 的可用性。
 *
 * - `pending`：还在等宿主加载 Pele 脚本。按「可用」解析，由渲染层等结果 —— 提前当成不可用会先让
 *   mermaid 白画一遍、Pele 就绪后再换图。
 * - `unavailable`：Obsidian 1.15 之前没有 Pele，或宿主没把它暴露成全局。
 */
export type PeleAvailability = "pending" | "available" | "unavailable";

export interface LayoutResolution {
	layout: LayoutEngine;
	/** 想用 Pele 但当前宿主用不了，已回落到 `layout`；用来给一次性提示。 */
	peleFallback: boolean;
}

export function resolveLayout(input: {
	plain: boolean;
	/** 单图选择、`cm:layout` 指令、默认布局三者里第一个有值的。 */
	wanted: LayoutEngine;
	/** 设置里的默认布局；`wanted` 是 `pele` 而宿主不支持时回落到它。 */
	defaultLayout: LayoutEngine;
	pele: PeleAvailability;
}): LayoutResolution {
	const peleUsable = input.wanted === "pele" && input.pele !== "unavailable";
	if (input.plain) {
		// plain 块的默认行为不变：mermaid 原生观感。只有解析结果是 Pele 时才按 Obsidian 的原生外观画。
		return { layout: peleUsable ? "pele" : "dagre", peleFallback: input.wanted === "pele" && !peleUsable };
	}
	if (input.wanted !== "pele") {
		return { layout: input.wanted, peleFallback: false };
	}
	if (peleUsable) {
		return { layout: "pele", peleFallback: false };
	}
	return {
		layout: input.defaultLayout === "pele" ? DEFAULT_LAYOUT : input.defaultLayout,
		peleFallback: true,
	};
}
