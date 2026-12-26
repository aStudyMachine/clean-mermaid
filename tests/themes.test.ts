import { describe, expect, it } from "vitest";
import {
	BUILTIN_THEMES,
	BUILTIN_THEME_PAIRS,
	allThemes,
	clearThemeReferences,
	customToDefinition,
	findTheme,
	findThemePair,
	matchedThemePair,
	migrateThemeSettings,
	parseThemeVariables,
	repairThemeReferences,
	resolveActiveTheme,
	stringifyThemeVariables,
	themeCanvasColor,
	themeFamilyForSettings,
	themeIdentity,
	type ThemeDefinition,
} from "../src/themes";
import type { CleanMermaidSettings } from "../src/settings";

// 与 DEFAULT_SETTINGS 保持一致，写在这里是为了让测试永不导入 settings.ts（那个模块需要 Obsidian）。
const base: CleanMermaidSettings = {
	language: "auto",
	lightThemeId: "clean-light",
	darkThemeId: "clean-dark",
	followAppearance: true,
	layoutEngine: "elk",
	diagramLayouts: {},
	elkMergeEdges: "default",
	elkNodePlacement: "default",
	fitMode: "contain",
	maxUpscale: 120,
	maxHeightVh: 100,
	wheelZoom: true,
	dragPan: true,
	toolbarMode: "hover",
	doubleClickAction: "viewer",
	enableRendering: true,
	imageify: true,
	enableDirectives: true,
	decisionShape: "compact",
	pngScale: 2,
	pngBackground: "theme",
	customThemes: [],
};

const settings = (over: Partial<CleanMermaidSettings> = {}): CleanMermaidSettings => ({
	...base,
	...over,
});

const custom = (id: string, mainBkg: string, dark = false): ThemeDefinition => ({
	id,
	name: id,
	dark,
	builtin: false,
	variables: { mainBkg, background: "#ffffff" },
});

describe("themeIdentity", () => {
	it("has no theme collapse to the shared none marker", () => {
		expect(themeIdentity(null)).toBe("none");
	});

	it("separates same-id themes whose colours differ — the point of the whole function", () => {
		expect(themeIdentity(custom("t", "#111111"))).not.toBe(themeIdentity(custom("t", "#222222")));
	});

	it("is stable for equal content", () => {
		expect(themeIdentity(custom("t", "#111111"))).toBe(themeIdentity(custom("t", "#111111")));
	});

	it("counts the dark flag, which drives the background fallback", () => {
		expect(themeIdentity(custom("t", "#111111", false))).not.toBe(themeIdentity(custom("t", "#111111", true)));
	});

	it("carries the id, so different ids never share an identity", () => {
		expect(themeIdentity(custom("a", "#111111"))).not.toBe(themeIdentity(custom("b", "#111111")));
	});
});

describe("built-in themes", () => {
	it("keeps the six documented ids in paired light/dark order", () => {
		expect(BUILTIN_THEMES.map((theme) => theme.id)).toEqual([
			"clean-light",
			"clean-dark",
			"neutral",
			"neutral-dark",
			"github-light",
			"github-dark",
		]);
		expect(BUILTIN_THEMES.map((theme) => theme.name)).toEqual([
			"Clean Light",
			"Clean Dark",
			"Neutral Light",
			"Neutral Dark",
			"GitHub Light",
			"GitHub Dark",
		]);
		expect(BUILTIN_THEMES.map((theme) => theme.dark)).toEqual([false, true, false, true, false, true]);
		expect(BUILTIN_THEMES.every((theme) => theme.builtin)).toBe(true);
	});

	it("sets mainBkg, not just primaryColor, because node fill comes from mainBkg", () => {
		for (const theme of BUILTIN_THEMES) {
			expect(theme.variables.mainBkg).toBeTruthy();
			expect(theme.variables.mainBkg).toBe(theme.variables.primaryColor);
		}
	});

	it("paints flowchart nodes and their border with different colours", () => {
		for (const theme of BUILTIN_THEMES) {
			expect(theme.variables.nodeBorder).toBeTruthy();
			expect(theme.variables.nodeBorder).not.toBe(theme.variables.mainBkg);
		}
	});

	it("gives state transition labels a fill distinct from state nodes", () => {
		for (const theme of BUILTIN_THEMES) {
			expect(theme.variables.stateEdgeLabelBackground).not.toBe(theme.variables.mainBkg);
			expect(theme.variables.stateEdgeLabelBackground).not.toBe(theme.variables.primaryColor);
			expect(typeof theme.variables.transitionLabelColor).toBe("string");
		}
	});

	it("groups the six built-ins into three ordered light/dark pairs", () => {
		expect(BUILTIN_THEME_PAIRS.map((pair) => pair.name)).toEqual(["Clean", "Neutral", "GitHub"]);
		expect(BUILTIN_THEME_PAIRS.map((pair) => pair.id)).toEqual(["clean", "neutral", "github"]);
		for (const pair of BUILTIN_THEME_PAIRS) {
			expect(findThemePair(pair.id)).toBe(pair);
			const light = BUILTIN_THEMES.find((theme) => theme.id === pair.light);
			const dark = BUILTIN_THEMES.find((theme) => theme.id === pair.dark);
			expect(light?.dark).toBe(false);
			expect(dark?.dark).toBe(true);
		}
	});

	it("matches a theme pair only when both slots agree", () => {
		expect(matchedThemePair({ lightThemeId: "neutral", darkThemeId: "neutral-dark" })?.id).toBe("neutral");
		expect(matchedThemePair({ lightThemeId: "neutral-dark", darkThemeId: "neutral-dark" })).toBeUndefined();
		expect(matchedThemePair({ lightThemeId: "neutral", darkThemeId: "github-dark" })).toBeUndefined();
	});

	it("derives the nearest family from either slot and falls back to Clean", () => {
		expect(themeFamilyForSettings({ lightThemeId: "github-light", darkThemeId: "github-dark" }).id).toBe("github");
		expect(themeFamilyForSettings({ lightThemeId: "neutral-dark", darkThemeId: "custom" }).id).toBe("neutral");
		expect(themeFamilyForSettings({ lightThemeId: "custom", darkThemeId: "github-dark" }).id).toBe("github");
		expect(themeFamilyForSettings({ lightThemeId: "custom", darkThemeId: "other" }).id).toBe("clean");
	});
});

describe("custom themes", () => {
	it("appends custom themes after the built-ins and marks them as custom", () => {
		const list = allThemes(settings({ customThemes: [customToDefinition(custom("mine", "#abcdef"))] }));
		expect(list).toHaveLength(BUILTIN_THEMES.length + 1);
		expect(list[list.length - 1].builtin).toBe(false);
		expect(findTheme(settings({ customThemes: [customToDefinition(custom("mine", "#abcdef"))] }), "mine")?.id).toBe(
			"mine",
		);
	});

	it("returns undefined for an unknown id", () => {
		expect(findTheme(settings(), "nope")).toBeUndefined();
	});
});

describe("parseThemeVariables", () => {
	it("accepts a JSON object", () => {
		const parsed = parseThemeVariables('{ "mainBkg": "#abcdef" }');
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.variables.mainBkg).toBe("#abcdef");
		}
	});

	it("rejects malformed JSON with a syntax reason", () => {
		const parsed = parseThemeVariables("{ mainBkg: }");
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) {
			expect(parsed.reason).toBe("syntax");
			expect(parsed.detail?.length ?? 0).toBeGreaterThan(0);
		}
	});

	it("rejects anything that is not a plain object", () => {
		for (const text of ['[1,2]', '"string"', "null", "42", "true"]) {
			const parsed = parseThemeVariables(text);
			expect(parsed.ok).toBe(false);
			if (!parsed.ok) {
				expect(parsed.reason).toBe("not-object");
			}
		}
	});

	it("round-trips through stringify", () => {
		const variables = { mainBkg: "#abcdef", lineColor: "#123456", nested: { a: 1 } };
		const parsed = parseThemeVariables(stringifyThemeVariables(variables));
		expect(parsed.ok).toBe(true);
		if (parsed.ok) {
			expect(parsed.variables).toEqual(variables);
		}
	});
});

describe("migrateThemeSettings", () => {
	it("maps legacy codex ids and keeps a legacy pair auto-following", () => {
		const target = Object.assign(
			settings({
				lightThemeId: "codex-light",
				darkThemeId: "codex-dark",
				followAppearance: true,
			}),
			{ fixedThemeId: "clean-light" },
		);
		expect(migrateThemeSettings(target)).toBe(true);
		expect(target.lightThemeId).toBe("clean-light");
		expect(target.darkThemeId).toBe("clean-dark");
		expect(target.followAppearance).toBe(true);
		expect("fixedThemeId" in target).toBe(false);
	});

	it("migrates a legacy fixed theme into both slots so it stays pinned", () => {
		const target = Object.assign(
			settings({
				lightThemeId: "clean-light",
				darkThemeId: "clean-dark",
				followAppearance: false,
			}),
			{ fixedThemeId: "neutral" },
		);
		expect(migrateThemeSettings(target)).toBe(true);
		expect(target.lightThemeId).toBe("neutral");
		expect(target.darkThemeId).toBe("neutral");
		expect(target.followAppearance).toBe(false);
		expect("fixedThemeId" in target).toBe(false);
	});

	it("switches old mismatched or custom choices to manual mode and keeps the slots", () => {
		const target = Object.assign(
			settings({
				lightThemeId: "neutral-dark",
				darkThemeId: "neutral-dark",
				followAppearance: true,
			}),
			{ fixedThemeId: "clean-light" },
		);
		expect(migrateThemeSettings(target)).toBe(true);
		expect(target.lightThemeId).toBe("neutral-dark");
		expect(target.darkThemeId).toBe("neutral-dark");
		expect(target.followAppearance).toBe(false);
	});

	it("leaves already migrated settings alone", () => {
		const target = settings({ lightThemeId: "github-light", darkThemeId: "github-dark", followAppearance: true });
		expect(migrateThemeSettings(target)).toBe(false);
		const manual = settings({ lightThemeId: "neutral", darkThemeId: "neutral-dark", followAppearance: false });
		expect(migrateThemeSettings(manual)).toBe(false);
	});
});

describe("clearThemeReferences", () => {
	it("replaces every reference to the deleted theme with the built-in defaults", () => {
		const target = settings({
			lightThemeId: "mine",
			darkThemeId: "mine",
		});
		expect(clearThemeReferences(target, "mine")).toBe(true);
		expect(target.lightThemeId).toBe("clean-light");
		expect(target.darkThemeId).toBe("clean-dark");
	});

	it("leaves unrelated references alone", () => {
		const target = settings({ lightThemeId: "neutral", darkThemeId: "clean-dark" });
		expect(clearThemeReferences(target, "mine")).toBe(false);
		expect(target.lightThemeId).toBe("neutral");
		expect(target.darkThemeId).toBe("clean-dark");
	});

	it("only rewrites the slots that point at the deleted id", () => {
		const target = settings({ lightThemeId: "mine", darkThemeId: "neutral" });
		expect(clearThemeReferences(target, "mine")).toBe(true);
		expect(target.lightThemeId).toBe("clean-light");
		expect(target.darkThemeId).toBe("neutral");
	});
});

describe("repairThemeReferences", () => {
	it("rewrites dangling ids, including ones left by deleted custom themes", () => {
		const target = settings({ lightThemeId: "gone", darkThemeId: "gone-dark" });
		expect(repairThemeReferences(target)).toBe(true);
		expect(target.lightThemeId).toBe("clean-light");
		expect(target.darkThemeId).toBe("clean-dark");
	});

	it("keeps valid independent built-in and custom ids while not auto-pairing", () => {
		const target = settings({
			followAppearance: false,
			lightThemeId: "neutral",
			darkThemeId: "mine",
			customThemes: [customToDefinition(custom("mine", "#abcdef", true))],
		});
		expect(repairThemeReferences(target)).toBe(false);
		expect(target.lightThemeId).toBe("neutral");
		expect(target.darkThemeId).toBe("mine");
	});

	it("snaps a half-broken pair back to a whole built-in family while auto-pairing", () => {
		const target = settings({
			followAppearance: true,
			lightThemeId: "gone",
			darkThemeId: "neutral-dark",
		});
		expect(repairThemeReferences(target)).toBe(true);
		expect(target.lightThemeId).toBe("neutral");
		expect(target.darkThemeId).toBe("neutral-dark");
	});
});

describe("resolveActiveTheme", () => {
	it("follows the appearance with the paired built-in themes", () => {
		expect(resolveActiveTheme(settings(), true).id).toBe("clean-dark");
		expect(resolveActiveTheme(settings(), false).id).toBe("clean-light");
	});

	it("uses each appearance slot independently when auto pairing is off", () => {
		const manual = settings({
			followAppearance: false,
			lightThemeId: "neutral",
			darkThemeId: "github-dark",
		});
		expect(resolveActiveTheme(manual, true).id).toBe("github-dark");
		expect(resolveActiveTheme(manual, false).id).toBe("neutral");
	});

	it("uses the same slot for both appearances when both slots hold one theme", () => {
		const pinned = settings({
			followAppearance: false,
			lightThemeId: "neutral-dark",
			darkThemeId: "neutral-dark",
		});
		expect(resolveActiveTheme(pinned, true).id).toBe("neutral-dark");
		expect(resolveActiveTheme(pinned, false).id).toBe("neutral-dark");
	});

	it("lets a per-diagram override win over both", () => {
		expect(resolveActiveTheme(settings(), true, "neutral").id).toBe("neutral");
		expect(
			resolveActiveTheme(
				settings({ followAppearance: false, lightThemeId: "neutral-dark", darkThemeId: "neutral-dark" }),
				false,
				"github-light",
			).id,
		).toBe("github-light");
	});

	it("ignores an override id that does not exist", () => {
		expect(resolveActiveTheme(settings(), false, "ghost").id).toBe("clean-light");
	});

	it("falls back to the clean pair when the configured id is gone", () => {
		const dangling = settings({ lightThemeId: "deleted-theme", followAppearance: true });
		expect(resolveActiveTheme(dangling, false).id).toBe("clean-light");
		expect(resolveActiveTheme(dangling, true).id).toBe("clean-dark");
	});

	it("resolves a custom theme by id", () => {
		const withCustom = settings({ customThemes: [customToDefinition(custom("mine", "#abcdef", true))] });
		expect(resolveActiveTheme(withCustom, true, "mine").id).toBe("mine");
	});
});

describe("themeCanvasColor", () => {
	it("prefers the theme background variable", () => {
		expect(themeCanvasColor({ ...custom("t", "#111111"), variables: { background: "#123123" } })).toBe("#123123");
	});

	it("ignores a blank background and falls back by appearance", () => {
		const light = { ...custom("t", "#111111"), variables: { background: "   " } };
		expect(themeCanvasColor(light)).toBe("#ffffff");
		expect(themeCanvasColor({ ...light, dark: true })).toBe("#1e1e24");
	});

	it("treats plain mode (no theme) as a light canvas", () => {
		expect(themeCanvasColor(null)).toBe("#ffffff");
	});
});
