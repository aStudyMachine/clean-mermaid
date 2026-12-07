/** `auto` 跟随 Obsidian 自身的界面语言。 */
export type LanguageSetting = "auto" | Language;
export type Language = "en" | "zh" | "ja" | "ko";
export type Translation = [english: string, chinese: string, japanese: string, korean: string];

/** 把 Obsidian 的界面语言标签（如 "zh-cn"、"en"）换算成本插件所用的语言。 */
export function detectObsidianLanguage(uiLanguage: string | null): Language {
	// 调用方给不出界面语言时回落到浏览器语言；单测跑在 node 下，没有 window 也要能执行。
	const fallback = typeof window === "undefined" ? "" : (window.navigator?.language ?? "");
	const base = (uiLanguage?.trim() || fallback)
		.toLowerCase()
		.split(/[-_]/, 1)[0];
	return base === "zh" || base === "ja" || base === "ko" ? base : "en";
}

export function resolveLanguage(setting: LanguageSetting, uiLanguage: string | null): Language {
	if (setting === "zh" || setting === "en" || setting === "ja" || setting === "ko") {
		return setting;
	}
	return detectObsidianLanguage(uiLanguage);
}

/** 取当前语言对应的文案。 */
export function pick(language: Language, ...[english, chinese, japanese, korean]: Translation): string {
	switch (language) {
		case "zh": return chinese;
		case "ja": return japanese;
		case "ko": return korean;
		default: return english;
	}
}
