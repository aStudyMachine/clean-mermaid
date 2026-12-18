import type { CustomTheme, CleanMermaidSettings } from "./settings";

export const SYSTEM_FONT_STACK =
	'-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';

export interface ThemeDefinition {
	id: string;
	name: string;
	dark: boolean;
	builtin: boolean;
	variables: Record<string, unknown>;
}

/**
 * Clean Light — 对齐参考截图：白色画布、淡紫节点、灰色连线。
 * 连线标签底色为柔和的淡紫小块。
 */
const CLEAN_LIGHT: ThemeDefinition = {
	id: "clean-light",
	name: "Clean Light",
	dark: false,
	builtin: true,
	variables: {
		background: "#ffffff",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		// 节点
		primaryColor: "#f1effc",
		primaryBorderColor: "#c4b5fd",
		primaryTextColor: "#3f3f46",
		mainBkg: "#f1effc",
		nodeBorder: "#c4b5fd",
		nodeTextColor: "#3f3f46",
		// 次级 / 三级配色面
		secondaryColor: "#f4f2ff",
		secondaryBorderColor: "#d8d1f7",
		secondaryTextColor: "#3f3f46",
		tertiaryColor: "#fafaff",
		tertiaryBorderColor: "#e4e4e7",
		tertiaryTextColor: "#52525b",
		// 连线与标签
		lineColor: "#a1a1aa",
		textColor: "#3f3f46",
		titleColor: "#52525b",
		clusterBkg: "#fafafa",
		clusterBorder: "#e4e4e7",
		edgeLabelBackground: "#f4f2ff",
		// 状态图迁移标签：保留圆角描边，填充与状态节点明确拉开（见 docs/obsidian-internals.md）
		stateEdgeLabelBackground: "#ffffff",
		transitionLabelColor: "#52525b",
		// 时序图
		actorBkg: "#f1effc",
		actorBorder: "#c4b5fd",
		actorTextColor: "#3f3f46",
		actorLineColor: "#a1a1aa",
		signalColor: "#71717a",
		signalTextColor: "#52525b",
		labelBoxBkgColor: "#f4f2ff",
		labelBoxBorderColor: "#c4b5fd",
		labelTextColor: "#3f3f46",
		loopTextColor: "#52525b",
		noteBkgColor: "#fbfbfd",
		noteBorderColor: "#e4e4e7",
		noteTextColor: "#3f3f46",
		activationBkgColor: "#e9e4fb",
		activationBorderColor: "#c4b5fd",
		sequenceNumberColor: "#ffffff",
	},
};

/** Clean Dark —— Clean Light 的深色外观版本。 */
const CLEAN_DARK: ThemeDefinition = {
	id: "clean-dark",
	name: "Clean Dark",
	dark: true,
	builtin: true,
	variables: {
		background: "#1e1e24",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		primaryColor: "#2c2c38",
		primaryBorderColor: "#8b7de0",
		primaryTextColor: "#e4e4e7",
		mainBkg: "#2c2c38",
		nodeBorder: "#8b7de0",
		nodeTextColor: "#e4e4e7",
		secondaryColor: "#26262e",
		secondaryBorderColor: "#5b4fa8",
		secondaryTextColor: "#d4d4d8",
		tertiaryColor: "#232329",
		tertiaryBorderColor: "#3f3f46",
		tertiaryTextColor: "#a1a1aa",
		lineColor: "#71717a",
		textColor: "#d4d4d8",
		titleColor: "#a1a1aa",
		clusterBkg: "#26262e",
		clusterBorder: "#3f3f46",
		edgeLabelBackground: "#26262e",
		stateEdgeLabelBackground: "#1e1e24",
		transitionLabelColor: "#a1a1aa",
		actorBkg: "#2c2c38",
		actorBorder: "#8b7de0",
		actorTextColor: "#e4e4e7",
		actorLineColor: "#71717a",
		signalColor: "#a1a1aa",
		signalTextColor: "#d4d4d8",
		labelBoxBkgColor: "#26262e",
		labelBoxBorderColor: "#5b4fa8",
		labelTextColor: "#d4d4d8",
		loopTextColor: "#a1a1aa",
		noteBkgColor: "#26262e",
		noteBorderColor: "#3f3f46",
		noteTextColor: "#d4d4d8",
		activationBkgColor: "#3a3159",
		activationBorderColor: "#8b7de0",
		sequenceNumberColor: "#1e1e24",
	},
};

/** Neutral Light —— 近乎单色，适合打印。 */
const NEUTRAL: ThemeDefinition = {
	id: "neutral",
	name: "Neutral Light",
	dark: false,
	builtin: true,
	variables: {
		background: "#ffffff",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		primaryColor: "#fafafa",
		primaryBorderColor: "#d4d4d8",
		primaryTextColor: "#27272a",
		mainBkg: "#fafafa",
		nodeBorder: "#d4d4d8",
		nodeTextColor: "#27272a",
		secondaryColor: "#f4f4f5",
		tertiaryColor: "#fafafa",
		lineColor: "#a1a1aa",
		textColor: "#27272a",
		titleColor: "#52525b",
		clusterBkg: "#fafafa",
		clusterBorder: "#e4e4e7",
		edgeLabelBackground: "#f4f4f5",
		stateEdgeLabelBackground: "#e4e4e7",
		transitionLabelColor: "#52525b",
		actorBkg: "#fafafa",
		actorBorder: "#d4d4d8",
		actorTextColor: "#27272a",
		actorLineColor: "#a1a1aa",
		signalColor: "#71717a",
		signalTextColor: "#52525b",
		noteBkgColor: "#fafafa",
		noteBorderColor: "#e4e4e7",
		noteTextColor: "#27272a",
	},
};

/** Neutral Dark —— Neutral Light 的深色外观版本，保持近单色灰阶。 */
const NEUTRAL_DARK: ThemeDefinition = {
	id: "neutral-dark",
	name: "Neutral Dark",
	dark: true,
	builtin: true,
	variables: {
		background: "#18181b",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		primaryColor: "#27272a",
		primaryBorderColor: "#52525b",
		primaryTextColor: "#fafafa",
		mainBkg: "#27272a",
		nodeBorder: "#52525b",
		nodeTextColor: "#fafafa",
		secondaryColor: "#303034",
		tertiaryColor: "#27272a",
		lineColor: "#71717a",
		textColor: "#fafafa",
		titleColor: "#a1a1aa",
		clusterBkg: "#1f1f23",
		clusterBorder: "#3f3f46",
		edgeLabelBackground: "#1f1f23",
		stateEdgeLabelBackground: "#3f3f46",
		transitionLabelColor: "#d4d4d8",
		actorBkg: "#27272a",
		actorBorder: "#52525b",
		actorTextColor: "#fafafa",
		actorLineColor: "#71717a",
		signalColor: "#a1a1aa",
		signalTextColor: "#d4d4d8",
		noteBkgColor: "#1f1f23",
		noteBorderColor: "#3f3f46",
		noteTextColor: "#e4e4e7",
	},
};

/** GitHub Light —— 大家熟悉的 mermaid 默认配色。 */
const GITHUB_LIGHT: ThemeDefinition = {
	id: "github-light",
	name: "GitHub Light",
	dark: false,
	builtin: true,
	variables: {
		background: "#ffffff",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		primaryColor: "#ececff",
		primaryBorderColor: "#9370db",
		primaryTextColor: "#333333",
		mainBkg: "#ececff",
		nodeBorder: "#9370db",
		nodeTextColor: "#333333",
		secondaryColor: "#ffffde",
		tertiaryColor: "#ffffde",
		lineColor: "#333333",
		textColor: "#333333",
		titleColor: "#333333",
		clusterBkg: "#ffffde",
		clusterBorder: "#aaaa33",
		edgeLabelBackground: "#ffffff",
		stateEdgeLabelBackground: "#ffffff",
		transitionLabelColor: "#333333",
		actorBkg: "#ececff",
		actorBorder: "#9370db",
		actorTextColor: "#333333",
		actorLineColor: "#cccccc",
		signalColor: "#333333",
		signalTextColor: "#333333",
		noteBkgColor: "#fff5ad",
		noteBorderColor: "#aaaa33",
		noteTextColor: "#333333",
	},
};

/** GitHub Dark —— GitHub Light 的深色外观版本（沿用紫 / 黄体系，非 Primer 官方色板）。 */
const GITHUB_DARK: ThemeDefinition = {
	id: "github-dark",
	name: "GitHub Dark",
	dark: true,
	builtin: true,
	variables: {
		background: "#1e1e1e",
		fontFamily: SYSTEM_FONT_STACK,
		fontSize: "14px",
		primaryColor: "#36334d",
		primaryBorderColor: "#a78bfa",
		primaryTextColor: "#e8e8e8",
		mainBkg: "#36334d",
		nodeBorder: "#a78bfa",
		nodeTextColor: "#e8e8e8",
		secondaryColor: "#3b3823",
		tertiaryColor: "#3b3823",
		lineColor: "#c4c4c4",
		textColor: "#e8e8e8",
		titleColor: "#d4d4d4",
		clusterBkg: "#3b3823",
		clusterBorder: "#8f8f3f",
		edgeLabelBackground: "#1e1e1e",
		stateEdgeLabelBackground: "#4b4763",
		transitionLabelColor: "#dedede",
		actorBkg: "#36334d",
		actorBorder: "#a78bfa",
		actorTextColor: "#e8e8e8",
		actorLineColor: "#8a8a8a",
		signalColor: "#d0d0d0",
		signalTextColor: "#e8e8e8",
		noteBkgColor: "#3f3c20",
		noteBorderColor: "#8f8f3f",
		noteTextColor: "#e8e8e8",
	},
};

export const BUILTIN_THEMES: ThemeDefinition[] = [
	CLEAN_LIGHT,
	CLEAN_DARK,
	NEUTRAL,
	NEUTRAL_DARK,
	GITHUB_LIGHT,
	GITHUB_DARK,
];

/** 内置主题按系列成对提供：选一个系列，浅色 / 深色外观分别用对应的两个内置主题。 */
export interface BuiltinThemePair {
	id: string;
	name: string;
	light: string;
	dark: string;
}

export const BUILTIN_THEME_PAIRS: BuiltinThemePair[] = [
	{ id: "clean", name: "Clean", light: CLEAN_LIGHT.id, dark: CLEAN_DARK.id },
	{ id: "neutral", name: "Neutral", light: NEUTRAL.id, dark: NEUTRAL_DARK.id },
	{ id: "github", name: "GitHub", light: GITHUB_LIGHT.id, dark: GITHUB_DARK.id },
];

export function findThemePair(familyId: string): BuiltinThemePair | undefined {
	return BUILTIN_THEME_PAIRS.find((pair) => pair.id === familyId);
}

/** 当前浅色 / 深色两个槽位是否正好组成某个内置系列的一对。 */
export function matchedThemePair(
	settings: Pick<CleanMermaidSettings, "lightThemeId" | "darkThemeId">,
): BuiltinThemePair | undefined {
	return BUILTIN_THEME_PAIRS.find(
		(pair) => pair.light === settings.lightThemeId && pair.dark === settings.darkThemeId,
	);
}

/**
 * 当前选择最贴近哪个内置主题系列：优先看正好成对的槽位，再看浅色槽、深色槽。
 * 自定义主题没有对应系列时落到 Clean。
 */
export function themeFamilyForSettings(
	settings: Pick<CleanMermaidSettings, "lightThemeId" | "darkThemeId">,
): BuiltinThemePair {
	const exact = matchedThemePair(settings);
	if (exact) {
		return exact;
	}
	const bySlot = (id: string): BuiltinThemePair | undefined =>
		BUILTIN_THEME_PAIRS.find((pair) => pair.light === id || pair.dark === id);
	return (
		bySlot(settings.lightThemeId) ??
		bySlot(settings.darkThemeId) ??
		BUILTIN_THEME_PAIRS[0]
	);
}

/** 内置主题改名为 Clean Light / Clean Dark 之前所使用的主题 id。 */
export const LEGACY_THEME_IDS: Record<string, string> = {
	"codex-light": "clean-light",
	"codex-dark": "clean-dark",
};

/**
 * 把旧版主题设置迁移到「系列自动配对 / 手动浅深槽位」两种模式。
 * 旧版关闭跟随时的固定主题迁移为两个槽位填同一个主题，外观不变。
 */
export function migrateThemeSettings(
	settings: Pick<CleanMermaidSettings, "lightThemeId" | "darkThemeId" | "followAppearance"> & {
		fixedThemeId?: string;
	},
): boolean {
	let changed = false;
	for (const key of ["lightThemeId", "darkThemeId"] as const) {
		const mapped = LEGACY_THEME_IDS[settings[key]];
		if (mapped) {
			settings[key] = mapped;
			changed = true;
		}
	}

	if (typeof settings.fixedThemeId === "string") {
		if (!settings.followAppearance) {
			const fixed = LEGACY_THEME_IDS[settings.fixedThemeId] ?? settings.fixedThemeId;
			settings.lightThemeId = fixed;
			settings.darkThemeId = fixed;
		}
		delete settings.fixedThemeId;
		changed = true;
	}

	if (settings.followAppearance && !matchedThemePair(settings)) {
		settings.followAppearance = false;
		changed = true;
	}
	return changed;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type ParseVariablesResult =
	| { ok: true; variables: Record<string, unknown> }
	| { ok: false; reason: "syntax" | "not-object"; detail?: string };

/** 校验用户手改的 themeVariables JSON 字符串；错误按类别返回，文案由界面层本地化。 */
export function parseThemeVariables(text: string): ParseVariablesResult {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		return {
			ok: false,
			reason: "syntax",
			detail: error instanceof Error ? error.message : String(error),
		};
	}
	if (!isPlainObject(parsed)) {
		return { ok: false, reason: "not-object" };
	}
	return { ok: true, variables: parsed };
}

export function stringifyThemeVariables(variables: Record<string, unknown>): string {
	return JSON.stringify(variables, null, 2);
}

export function customToDefinition(custom: CustomTheme): ThemeDefinition {
	return {
		id: custom.id,
		name: custom.name,
		dark: custom.dark,
		builtin: false,
		variables: custom.variables,
	};
}

export function allThemes(settings: CleanMermaidSettings): ThemeDefinition[] {
	return [...BUILTIN_THEMES, ...settings.customThemes.map(customToDefinition)];
}

export function findTheme(settings: CleanMermaidSettings, id: string): ThemeDefinition | undefined {
	return allThemes(settings).find((theme) => theme.id === id);
}

/**
 * 主题被删除后，把指向它的三个设置项换回内置默认；有改动时返回 true。
 * 笔记里 `%% cm:theme=<id> %%` 这类单图指令仍按 resolveActiveTheme 的既有回退处理。
 */
export function clearThemeReferences(
	settings: Pick<CleanMermaidSettings, "lightThemeId" | "darkThemeId">,
	themeId: string,
): boolean {
	let changed = false;
	if (settings.lightThemeId === themeId) {
		settings.lightThemeId = CLEAN_LIGHT.id;
		changed = true;
	}
	if (settings.darkThemeId === themeId) {
		settings.darkThemeId = CLEAN_DARK.id;
		changed = true;
	}
	return changed;
}

/**
 * 把指向不存在主题的设置项换回内置默认（例如主题在旧版本里被删除，设置仍留着它的 id）。
 * 有改动时返回 true。
 */
export function repairThemeReferences(settings: CleanMermaidSettings): boolean {
	let changed = false;
	if (settings.followAppearance) {
		// 跟随 Obsidian 明暗时两个槽位必须组成某个内置系列的一对；先按未损坏的槽位推断系列。
		const pair = themeFamilyForSettings(settings);
		if (settings.lightThemeId !== pair.light || settings.darkThemeId !== pair.dark) {
			settings.lightThemeId = pair.light;
			settings.darkThemeId = pair.dark;
			changed = true;
		}
		return changed;
	}
	if (!findTheme(settings, settings.lightThemeId)) {
		settings.lightThemeId = CLEAN_LIGHT.id;
		changed = true;
	}
	if (!findTheme(settings, settings.darkThemeId)) {
		settings.darkThemeId = CLEAN_DARK.id;
		changed = true;
	}
	return changed;
}

/** 用户没有设置单图覆盖时使用的主题。 */
export function resolveActiveTheme(
	settings: CleanMermaidSettings,
	isDark: boolean,
	overrideId?: string,
): ThemeDefinition {
	if (overrideId) {
		const override = findTheme(settings, overrideId);
		if (override) {
			return override;
		}
	}
	const configured = findTheme(settings, isDark ? settings.darkThemeId : settings.lightThemeId);
	return configured ?? (isDark ? CLEAN_DARK : CLEAN_LIGHT);
}

/**
 * 主题实际用来着色的内容标识，这样「编辑已有自定义主题」能和「切换主题」区分开。
 * `dark` 也算进标识，是因为主题没有 `background` 变量时，卡片和 PNG 背景会回退到它。
 */
export function themeIdentity(theme: ThemeDefinition | null): string {
	if (!theme) {
		return "none";
	}
	return `${theme.id}|${theme.dark ? "dark" : "light"}|${JSON.stringify(theme.variables)}`;
}

/** 图表卡片的背景色 —— 同时用作 PNG 导出的背景色。 */
export function themeCanvasColor(theme: ThemeDefinition | null): string {
	const background = theme?.variables["background"];
	if (typeof background === "string" && background.trim() !== "") {
		return background;
	}
	return theme?.dark ? "#1e1e24" : "#ffffff";
}